import {
  Bebas_Neue,
  Comic_Neue,
  Fira_Code,
  Inter,
  JetBrains_Mono,
  Merriweather,
  Montserrat,
  Orbitron,
  Oswald,
  Playfair_Display,
  Poppins,
  Press_Start_2P,
  Roboto,
} from "next/font/google";

// Editor text fonts are loaded via next/font/google with preload: false so they
// are self-hosted and only fetched when the image editor renders them.
const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-editor-inter",
  preload: false,
});
const roboto = Roboto({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-editor-roboto",
  preload: false,
});
const poppins = Poppins({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-editor-poppins",
  preload: false,
});
const montserrat = Montserrat({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-editor-montserrat",
  preload: false,
});
const oswald = Oswald({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-editor-oswald",
  preload: false,
});
const bebasNeue = Bebas_Neue({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-editor-bebas-neue",
  preload: false,
});
const firaCode = Fira_Code({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-editor-fira-code",
  preload: false,
});
const jetBrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-editor-jetbrains-mono",
  preload: false,
});
const merriweather = Merriweather({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-editor-merriweather",
  preload: false,
});
const playfairDisplay = Playfair_Display({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-editor-playfair-display",
  preload: false,
});
const comicNeue = Comic_Neue({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-editor-comic-neue",
  preload: false,
});
const orbitron = Orbitron({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-editor-orbitron",
  preload: false,
});
const pressStart2p = Press_Start_2P({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-editor-press-start-2p",
  preload: false,
});

export const EDITOR_FONT_VARIABLE_CLASSES = [
  inter.variable,
  roboto.variable,
  poppins.variable,
  montserrat.variable,
  oswald.variable,
  bebasNeue.variable,
  firaCode.variable,
  jetBrainsMono.variable,
  merriweather.variable,
  playfairDisplay.variable,
  comicNeue.variable,
  orbitron.variable,
  pressStart2p.variable,
].join(" ");
