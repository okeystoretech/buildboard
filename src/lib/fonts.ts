import localFont from "next/font/local";

// Auto-hospedadas de proposito: next/font/google e @import de CSS fazem a
// pagina depender de um servidor de terceiro para renderizar texto.
// shortcut: so a fatia "latin" (U+0000-00FF), que cobre todo acento do pt-BR.
// Se algum dia um nome precisar de caractere fora dela (polones, turco), baixe
// tambem a fatia latin-ext e declare-a com @font-face + unicode-range, porque
// next/font/local nao expoe unicode-range.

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
