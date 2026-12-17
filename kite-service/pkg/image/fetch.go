package image

import (
	"bytes"
	"context"
	"encoding/base64"
	"errors"
	"fmt"
	"image"
	_ "image/gif"
	_ "image/jpeg"
	_ "image/png"
	"io"
	"net"
	"net/http"
	"os"
	"strings"
	"sync"
	"time"

	_ "golang.org/x/image/webp"
)

const (
	maxImageDownloadBytes = 8 * 1024 * 1024 // 8 MB max remote image size
	maxDecodedDimension   = 4096            // Max 4096x4096 decoded image
	maxRenderDecodedBytes = 128 * 1024 * 1024
	maxImageCacheEntries  = 40
	imageCacheTTL         = 5 * time.Minute
	maxImageRedirects     = 3
	// maxFetchesPerRender bounds the images (HTTP and data: URIs) one render loads.
	maxFetchesPerRender = 40
	maxParallelFetches  = 6
	renderFetchTimeout  = 10 * time.Second
)

type cachedImage struct {
	img       image.Image
	expiresAt time.Time
	lastUsed  time.Time
}

var (
	safeHTTPTransport = newSafeHTTPTransport()
	httpClient        = newSafeHTTPClient()

	imgCacheLock sync.Mutex
	imgCache     = make(map[string]cachedImage)

	reservedIPv6Nets = parseCIDRs([]string{
		"100::/64",      // Discard-only
		"2001::/32",     // Teredo
		"2001:2::/48",   // Benchmarking
		"2001:db8::/32", // Documentation
		"2002::/16",     // 6to4
		"64:ff9b::/96",  // NAT64 well-known prefix
		"64:ff9b:1::/48",
	})
)

func parseCIDRs(cidrs []string) []*net.IPNet {
	nets := make([]*net.IPNet, 0, len(cidrs))
	for _, cidr := range cidrs {
		if _, n, err := net.ParseCIDR(cidr); err == nil {
			nets = append(nets, n)
		}
	}
	return nets
}

func isPrivateOrReservedIP(ip net.IP) bool {
	if ip == nil {
		return true
	}
	if ip.IsLoopback() ||
		ip.IsLinkLocalUnicast() ||
		ip.IsLinkLocalMulticast() ||
		ip.IsMulticast() ||
		ip.IsInterfaceLocalMulticast() ||
		ip.IsPrivate() ||
		ip.IsUnspecified() {
		return true
	}
	if ip4 := ip.To4(); ip4 != nil {
		switch {
		case ip4[0] == 0, ip4[0] == 10, ip4[0] == 127:
			return true
		case ip4[0] == 100 && ip4[1] >= 64 && ip4[1] <= 127: // CGNAT 100.64.0.0/10
			return true
		case ip4[0] == 169 && ip4[1] == 254: // Link-local / cloud metadata 169.254.0.0/16
			return true
		case ip4[0] == 172 && ip4[1] >= 16 && ip4[1] <= 31:
			return true
		case ip4[0] == 192 && ip4[1] == 0 && (ip4[2] == 0 || ip4[2] == 2): // IETF protocol / TEST-NET-1
			return true
		case ip4[0] == 192 && ip4[1] == 168:
			return true
		case ip4[0] == 198 && (ip4[1] == 18 || ip4[1] == 19): // Benchmarking 198.18.0.0/15
			return true
		case ip4[0] == 198 && ip4[1] == 51 && ip4[2] == 100: // TEST-NET-2
			return true
		case ip4[0] == 203 && ip4[1] == 0 && ip4[2] == 113: // TEST-NET-3
			return true
		case ip4[0] >= 240: // Reserved / limited broadcast 240.0.0.0/4
			return true
		}
		return false
	}

	for _, n := range reservedIPv6Nets {
		if n.Contains(ip) {
			return true
		}
	}
	// 6to4 embeds IPv4 in bytes 2..6
	if len(ip) == net.IPv6len && ip[0] == 0x20 && ip[1] == 0x02 {
		if isPrivateOrReservedIP(net.IPv4(ip[2], ip[3], ip[4], ip[5])) {
			return true
		}
	}
	// NAT64 well-known prefix embeds IPv4 in bytes 12..16
	if len(ip) == net.IPv6len && ip[0] == 0x00 && ip[1] == 0x64 && ip[2] == 0xff && ip[3] == 0x9b {
		if isPrivateOrReservedIP(net.IPv4(ip[12], ip[13], ip[14], ip[15])) {
			return true
		}
	}
	return false
}

func newSafeHTTPTransport() *http.Transport {
	dialer := &net.Dialer{
		Timeout:   3 * time.Second,
		KeepAlive: 15 * time.Second,
	}
	return &http.Transport{
		MaxIdleConns:        32,
		IdleConnTimeout:     30 * time.Second,
		TLSHandshakeTimeout: 3 * time.Second,
		DialContext: func(ctx context.Context, network, addr string) (net.Conn, error) {
			host, port, err := net.SplitHostPort(addr)
			if err != nil {
				return nil, err
			}
			ips, err := net.DefaultResolver.LookupIPAddr(ctx, host)
			if err != nil || len(ips) == 0 {
				return nil, fmt.Errorf("failed to resolve host %s", host)
			}
			allowLocal := os.Getenv("KITE_ALLOW_LOCAL_IMAGE_FETCH") == "1"
			if !allowLocal {
				for _, ipAddr := range ips {
					if isPrivateOrReservedIP(ipAddr.IP) {
						return nil, fmt.Errorf("blocked private or reserved IP address for host %s", host)
					}
				}
			}
			var lastErr error
			for _, ipAddr := range ips {
				conn, err := dialer.DialContext(ctx, network, net.JoinHostPort(ipAddr.IP.String(), port))
				if err == nil {
					return conn, nil
				}
				lastErr = err
			}
			if lastErr == nil {
				lastErr = fmt.Errorf("failed to dial host %s", host)
			}
			return nil, lastErr
		},
	}
}

func safeCheckRedirect(prev func(*http.Request, []*http.Request) error) func(*http.Request, []*http.Request) error {
	return func(req *http.Request, via []*http.Request) error {
		if len(via) >= maxImageRedirects {
			return errors.New("stopped after too many redirects")
		}
		if req.URL == nil || (req.URL.Scheme != "http" && req.URL.Scheme != "https") {
			return errors.New("blocked redirect to unsupported URL scheme")
		}
		if prev != nil {
			return prev(req, via)
		}
		return nil
	}
}

func newSafeHTTPClient() *http.Client {
	return &http.Client{
		Timeout:       4 * time.Second,
		Transport:     safeHTTPTransport,
		CheckRedirect: safeCheckRedirect(nil),
	}
}

func resolveHTTPClient(custom *http.Client) *http.Client {
	if custom == nil {
		return httpClient
	}
	clone := *custom
	if clone.Timeout <= 0 {
		clone.Timeout = 4 * time.Second
	}
	if clone.Transport == nil {
		clone.Transport = safeHTTPTransport
	}
	clone.CheckRedirect = safeCheckRedirect(custom.CheckRedirect)
	return &clone
}

func decodeSafeImage(data []byte) image.Image {
	if len(data) == 0 || len(data) > maxImageDownloadBytes {
		return nil
	}
	cfg, _, err := image.DecodeConfig(bytes.NewReader(data))
	if err != nil {
		return nil
	}
	if cfg.Width <= 0 || cfg.Height <= 0 || cfg.Width > maxDecodedDimension || cfg.Height > maxDecodedDimension {
		return nil
	}
	img, _, err := image.Decode(bytes.NewReader(data))
	if err != nil {
		return nil
	}
	return img
}

func isAllowedImageContentType(ct string) bool {
	ct = strings.ToLower(strings.TrimSpace(ct))
	if ct == "" {
		return true
	}
	if idx := strings.IndexByte(ct, ';'); idx != -1 {
		ct = strings.TrimSpace(ct[:idx])
	}
	if ct == "" || ct == "application/octet-stream" || ct == "binary/octet-stream" {
		return true
	}
	if ct == "image/svg+xml" {
		return false
	}
	return strings.HasPrefix(ct, "image/")
}

func getCachedImage(uri string) (image.Image, bool) {
	now := time.Now()
	imgCacheLock.Lock()
	defer imgCacheLock.Unlock()
	entry, ok := imgCache[uri]
	if !ok {
		return nil, false
	}
	if now.After(entry.expiresAt) {
		delete(imgCache, uri)
		return nil, false
	}
	entry.lastUsed = now
	imgCache[uri] = entry
	return entry.img, true
}

func putCachedImage(uri string, img image.Image) {
	b := img.Bounds()
	if b.Dx() > 1024 || b.Dy() > 1024 {
		return
	}
	now := time.Now()
	imgCacheLock.Lock()
	defer imgCacheLock.Unlock()

	for k, v := range imgCache {
		if now.After(v.expiresAt) {
			delete(imgCache, k)
		}
	}
	for len(imgCache) >= maxImageCacheEntries {
		var oldestKey string
		var oldestTime time.Time
		for k, v := range imgCache {
			if oldestKey == "" || v.lastUsed.Before(oldestTime) {
				oldestKey = k
				oldestTime = v.lastUsed
			}
		}
		if oldestKey == "" {
			break
		}
		delete(imgCache, oldestKey)
	}
	imgCache[uri] = cachedImage{
		img:       img,
		expiresAt: now.Add(imageCacheTTL),
		lastUsed:  now,
	}
}

// imageFetcher loads the images of one render. It remembers every image it
// loaded, failed ones too, so a URI is fetched at most once per render, and it
// enforces fetch count, decoded pixel memory, and external-fetch policy.
type imageFetcher struct {
	ctx                   context.Context
	client                *http.Client
	disallowExternalFetch bool
	mu                    sync.Mutex
	loaded                map[string]image.Image
	remaining             int
	decodedBytes          int64
}

func newImageFetcher(ctx context.Context) *imageFetcher {
	return newImageFetcherWithOptions(ctx, RenderOptions{})
}

func newImageFetcherWithOptions(ctx context.Context, opts RenderOptions) *imageFetcher {
	if ctx == nil {
		ctx = context.Background()
	}
	return &imageFetcher{
		ctx:                   ctx,
		client:                resolveHTTPClient(opts.HTTPClient),
		disallowExternalFetch: opts.DisallowExternalFetch,
		loaded:                make(map[string]image.Image),
		remaining:             maxFetchesPerRender,
	}
}

// fetchOrDecodeImage loads one image outside of a render.
func fetchOrDecodeImage(uri string) image.Image {
	return newImageFetcher(context.Background()).get(uri)
}

func (f *imageFetcher) consumeFetchSlot() bool {
	f.mu.Lock()
	defer f.mu.Unlock()
	if f.remaining <= 0 {
		return false
	}
	f.remaining--
	return true
}

func (f *imageFetcher) reserveDecodedMemory(img image.Image) bool {
	if img == nil {
		return false
	}
	b := img.Bounds()
	cost := int64(b.Dx()) * int64(b.Dy()) * 4
	if cost <= 0 {
		return false
	}
	f.mu.Lock()
	defer f.mu.Unlock()
	if f.decodedBytes+cost > maxRenderDecodedBytes {
		return false
	}
	f.decodedBytes += cost
	return true
}

// prefetch loads images concurrently so slow URLs overlap instead of running sequentially.
func (f *imageFetcher) prefetch(uris []string) {
	sem := make(chan struct{}, maxParallelFetches)
	var wg sync.WaitGroup
	seen := make(map[string]bool, len(uris))
	for _, uri := range uris {
		uri = strings.TrimSpace(uri)
		if uri == "" || seen[uri] {
			continue
		}
		seen[uri] = true
		wg.Add(1)
		sem <- struct{}{}
		go func() {
			defer wg.Done()
			defer func() { <-sem }()
			f.get(uri)
		}()
	}
	wg.Wait()
}

func (f *imageFetcher) get(uri string) image.Image {
	uri = strings.TrimSpace(uri)
	if uri == "" {
		return nil
	}

	f.mu.Lock()
	if img, ok := f.loaded[uri]; ok {
		f.mu.Unlock()
		return img
	}
	f.mu.Unlock()

	img := f.load(uri)
	if img != nil && !f.reserveDecodedMemory(img) {
		img = nil
	}

	f.mu.Lock()
	if existing, ok := f.loaded[uri]; ok {
		f.mu.Unlock()
		return existing
	}
	f.loaded[uri] = img
	f.mu.Unlock()
	return img
}

func (f *imageFetcher) load(uri string) image.Image {
	if img := loadBundledAsset(uri); img != nil {
		return img
	}

	if strings.HasPrefix(uri, "data:image/") {
		if !f.consumeFetchSlot() {
			return nil
		}
		commaIdx := strings.Index(uri, ",")
		if commaIdx == -1 || commaIdx+1+base64.StdEncoding.EncodedLen(maxImageDownloadBytes) < len(uri) {
			return nil
		}
		raw, err := base64.StdEncoding.DecodeString(uri[commaIdx+1:])
		if err != nil {
			return nil
		}
		return decodeSafeImage(raw)
	}

	if !strings.HasPrefix(uri, "http://") && !strings.HasPrefix(uri, "https://") {
		return nil
	}
	if f.disallowExternalFetch || f.ctx.Err() != nil {
		return nil
	}

	if cached, ok := getCachedImage(uri); ok {
		return cached
	}
	if !f.consumeFetchSlot() {
		return nil
	}

	req, err := http.NewRequestWithContext(f.ctx, http.MethodGet, uri, nil)
	if err != nil {
		return nil
	}
	req.Header.Set("User-Agent", "KiteImageRenderer/1.0")
	req.Header.Set("Accept", "image/webp,image/png,image/jpeg,image/gif,image/*;q=0.8")

	resp, err := f.client.Do(req)
	if err != nil {
		return nil
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return nil
	}
	if resp.ContentLength > maxImageDownloadBytes {
		return nil
	}
	if !isAllowedImageContentType(resp.Header.Get("Content-Type")) {
		return nil
	}

	bodyBytes, err := io.ReadAll(io.LimitReader(resp.Body, maxImageDownloadBytes+1))
	if err != nil || len(bodyBytes) > maxImageDownloadBytes {
		return nil
	}
	img := decodeSafeImage(bodyBytes)
	if img == nil {
		return nil
	}

	putCachedImage(uri, img)
	return img
}
