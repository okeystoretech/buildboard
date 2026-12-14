import localFont from "next/font/local";

// Auto-hospedadas de proposito: next/font/google e @import de CSS fazem a
// pagina depender de um servidor de terceiro para renderizar texto.
// Cada familia tem duas fatias: a "latin" aqui e a "latin-ext" declarada no
// globals.css, com este mesmo nome de familia e um unicode-range. Nao da para
// declarar a segunda aqui: o next/font poe o local(Arial) de metrica ajustada
// na frente de tudo que vai no `fallback`, e ele desenharia o caractere antes
// de a fatia ser consultada. O globals.css explica por extenso.
//
// O nome destas constantes vira o font-family no CSS gerado (fonteCorpo ->
// font-family: fonteCorpo). Renomear uma delas sem renomear o @font-face de
// la desliga a fatia latin-ext: scripts/checks/fontes.ts guarda esse par.

export const fonteDisplay = localFont({
  src: "../../public/fonts/mulish-latin-var.woff2",
  weight: "600 700",
  style: "normal",
  display: "swap",
  variable: "--font-display",
  fallback: ["system-ui", "sans-serif"],
});

export const fonteCorpo = localFont({
  src: "../../public/fonts/instrument-sans-latin-var.woff2",
  weight: "400 600",
  style: "normal",
  display: "swap",
  variable: "--font-body",
  fallback: ["system-ui", "sans-serif"],
});

export const fonteMono = localFont({
  src: "../../public/fonts/source-code-pro-500-latin.woff2",
  weight: "500",
  style: "normal",
  display: "swap",
  variable: "--font-mono",
  fallback: ["ui-monospace", "monospace"],
});

export const classesDeFonte = `${fonteDisplay.variable} ${fonteCorpo.variable} ${fonteMono.variable}`;
