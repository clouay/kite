---
sidebar_position: 4
---

# Security & Image Fetching

Remote URLs in Image and Repeater layers are fetched through `newSafeHTTPClient` with SSRF and resource protections.

## Protections

- **Scheme Allowlist**: Only `http://`, `https://`, `data:image/`, and bundled local asset paths are accepted.
- **IP Filtering**: Resolves host IPs before dialing and blocks loopback (`127.0.0.0/8`, `::1`), RFC 1918 private networks (`10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`), link-local / metadata (`169.254.0.0/16`), CGNAT (`100.64.0.0/10`), and unspecified addresses unless `KITE_ALLOW_LOCAL_IMAGE_FETCH=1` is explicitly set for local development.
- **Decode Guard**: Reads at most `maxImageDownloadBytes + 1` (`8 MB`) and checks decoded image header bounds (`<= 4096 × 4096`) before allocating full pixel buffers.
- **Per-Render Memoization**: Each URL is fetched at most once per render, including failed URLs.
