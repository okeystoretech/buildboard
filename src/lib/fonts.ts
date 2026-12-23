import localFont from "next/font/local";

// Auto-hospedadas de proposito: next/font/google e @import de CSS fazem a
// pagina depender de um servidor de terceiro para renderizar texto, e o
// next/font/google ja derrubou deploy na casa (o build busca a fonte na rede).
//
// Tipografia do Build.Connect desde 22/12/2026, a pedido da casa: Outfit em
// toda a interface e JetBrains Mono so nos identificadores. Os dois arquivos
// sao o subset latin do Google Fonts (Outfit v15, JetBrains Mono v24): cobrem o
// portugues inteiro; um caractere fora dele (l, r, o com sinal do leste europeu)
// sai na fonte de reserva, glifo a glifo, sem quebrar a palavra.

// A hierarquia vem do peso (400, 500, 600, 700), nunca de trocar de familia.
export const fonteCorpo = localFont({
  src: "../../public/fonts/outfit-latin-variable.woff2",
  weight: "100 900",
  style: "normal",
  display: "swap",
  variable: "--font-body",
  fallback: ["system-ui", "sans-serif"],
});

// A faixa fica em 400-500 embora o arquivo va ate 800: reproduz o Build.Connect,
// que sempre recebeu do Google so esses dois pesos. font-mono font-bold sai
// engrossado pelo navegador, e essa e a aparencia original.
export const fonteMono = localFont({
  src: "../../public/fonts/jetbrains-mono-latin-variable.woff2",
  weight: "400 500",
  style: "normal",
  display: "swap",
  variable: "--font-mono",
  fallback: ["ui-monospace", "monospace"],
});

export const classesDeFonte = `${fonteCorpo.variable} ${fonteMono.variable}`;
