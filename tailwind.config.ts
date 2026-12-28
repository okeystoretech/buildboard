import type { Config } from "tailwindcss";
import plugin from "tailwindcss/plugin";

// Os valores vivem em src/app/globals.css, declarados nos dois temas. Token
// novo aqui exige a variavel la nos DOIS blocos — senao a classe compila e sai
// sem cor. scripts/checks/tokens.ts reprova o build nesse caso.
const config: Config = {
  darkMode: ["class"],
  content: [
    "./src/app/**/*.{ts,tsx}",
    "./src/components/**/*.{ts,tsx}",
    "./src/lib/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        "primary": "hsl(var(--primary) / <alpha-value>)",
        "on-primary": "hsl(var(--on-primary) / <alpha-value>)",
        "primary-container": "hsl(var(--primary-container) / <alpha-value>)",
        "on-primary-container": "hsl(var(--on-primary-container) / <alpha-value>)",
        "secondary": "hsl(var(--secondary) / <alpha-value>)",
        "on-secondary": "hsl(var(--on-secondary) / <alpha-value>)",
        "secondary-container": "hsl(var(--secondary-container) / <alpha-value>)",
        "on-secondary-container": "hsl(var(--on-secondary-container) / <alpha-value>)",
        "tertiary": "hsl(var(--tertiary) / <alpha-value>)",
        "on-tertiary": "hsl(var(--on-tertiary) / <alpha-value>)",
        "tertiary-container": "hsl(var(--tertiary-container) / <alpha-value>)",
        "on-tertiary-container": "hsl(var(--on-tertiary-container) / <alpha-value>)",
        "catalogo": "hsl(var(--catalogo) / <alpha-value>)",
        "on-catalogo": "hsl(var(--on-catalogo) / <alpha-value>)",
        "catalogo-container": "hsl(var(--catalogo-container) / <alpha-value>)",
        "on-catalogo-container": "hsl(var(--on-catalogo-container) / <alpha-value>)",
        "error": "hsl(var(--error) / <alpha-value>)",
        "on-error": "hsl(var(--on-error) / <alpha-value>)",
        "error-container": "hsl(var(--error-container) / <alpha-value>)",
        "on-error-container": "hsl(var(--on-error-container) / <alpha-value>)",
        "surface": "hsl(var(--surface) / <alpha-value>)",
        "on-surface": "hsl(var(--on-surface) / <alpha-value>)",
        "on-surface-variant": "hsl(var(--on-surface-variant) / <alpha-value>)",
        "surface-dim": "hsl(var(--surface-dim) / <alpha-value>)",
        "surface-bright": "hsl(var(--surface-bright) / <alpha-value>)",
        "surface-container-lowest": "hsl(var(--surface-container-lowest) / <alpha-value>)",
        "surface-container-low": "hsl(var(--surface-container-low) / <alpha-value>)",
        "surface-container": "hsl(var(--surface-container) / <alpha-value>)",
        "surface-container-high": "hsl(var(--surface-container-high) / <alpha-value>)",
        "surface-container-highest": "hsl(var(--surface-container-highest) / <alpha-value>)",
        "outline": "hsl(var(--outline) / <alpha-value>)",
        "outline-variant": "hsl(var(--outline-variant) / <alpha-value>)",
        // Valor que a pessoa escreveu na ficha, em vermelho como na planilha de
        // origem: distingue o que foi preenchido do que a folha ja trazia.
        "preenchido": "hsl(var(--preenchido) / <alpha-value>)",
        "inverse-surface": "hsl(var(--inverse-surface) / <alpha-value>)",
        "inverse-on-surface": "hsl(var(--inverse-on-surface) / <alpha-value>)",
        // A barra lateral: marinho nos dois temas, e e nela que o dourado da
        // marca e do item ativo se le (6,6:1). Sobre superficie clara ele da 1,9:1.
        trilho: "hsl(var(--trilho) / <alpha-value>)",
        "on-trilho": "hsl(var(--on-trilho) / <alpha-value>)",
        "on-trilho-variant": "hsl(var(--on-trilho-variant) / <alpha-value>)",
        "trilho-container": "hsl(var(--trilho-container) / <alpha-value>)",
        marca: "hsl(var(--marca) / <alpha-value>)",
        "on-marca": "hsl(var(--on-marca) / <alpha-value>)",
        "marca-casa": "hsl(var(--marca-casa) / <alpha-value>)",
        modelagem: "hsl(var(--modelagem) / <alpha-value>)",
        "on-modelagem": "hsl(var(--on-modelagem) / <alpha-value>)",
        "modelagem-container": "hsl(var(--modelagem-container) / <alpha-value>)",
        "on-modelagem-container": "hsl(var(--on-modelagem-container) / <alpha-value>)",
        "em-corte": "hsl(var(--em-corte) / <alpha-value>)",
        "on-em-corte": "hsl(var(--on-em-corte) / <alpha-value>)",
        "em-corte-container": "hsl(var(--em-corte-container) / <alpha-value>)",
        "on-em-corte-container": "hsl(var(--on-em-corte-container) / <alpha-value>)",
        "em-costura": "hsl(var(--em-costura) / <alpha-value>)",
        "on-em-costura": "hsl(var(--on-em-costura) / <alpha-value>)",
        "em-costura-container": "hsl(var(--em-costura-container) / <alpha-value>)",
        "on-em-costura-container": "hsl(var(--on-em-costura-container) / <alpha-value>)",
        "acabamento": "hsl(var(--acabamento) / <alpha-value>)",
        "on-acabamento": "hsl(var(--on-acabamento) / <alpha-value>)",
        "acabamento-container": "hsl(var(--acabamento-container) / <alpha-value>)",
        "on-acabamento-container": "hsl(var(--on-acabamento-container) / <alpha-value>)",
        "concluido": "hsl(var(--concluido) / <alpha-value>)",
        "on-concluido": "hsl(var(--on-concluido) / <alpha-value>)",
        "concluido-container": "hsl(var(--concluido-container) / <alpha-value>)",
        "on-concluido-container": "hsl(var(--on-concluido-container) / <alpha-value>)",
        "atrasado": "hsl(var(--atrasado) / <alpha-value>)",
        "on-atrasado": "hsl(var(--on-atrasado) / <alpha-value>)",
        "atrasado-container": "hsl(var(--atrasado-container) / <alpha-value>)",
        "on-atrasado-container": "hsl(var(--on-atrasado-container) / <alpha-value>)",
        "coral": "hsl(var(--coral) / <alpha-value>)",
        "on-coral": "hsl(var(--on-coral) / <alpha-value>)",
        "coral-container": "hsl(var(--coral-container) / <alpha-value>)",
        "on-coral-container": "hsl(var(--on-coral-container) / <alpha-value>)",
        "laranja": "hsl(var(--laranja) / <alpha-value>)",
        "on-laranja": "hsl(var(--on-laranja) / <alpha-value>)",
        "laranja-container": "hsl(var(--laranja-container) / <alpha-value>)",
        "on-laranja-container": "hsl(var(--on-laranja-container) / <alpha-value>)",
        "marrom": "hsl(var(--marrom) / <alpha-value>)",
        "on-marrom": "hsl(var(--on-marrom) / <alpha-value>)",
        "marrom-container": "hsl(var(--marrom-container) / <alpha-value>)",
        "on-marrom-container": "hsl(var(--on-marrom-container) / <alpha-value>)",
        "ambar": "hsl(var(--ambar) / <alpha-value>)",
        "on-ambar": "hsl(var(--on-ambar) / <alpha-value>)",
        "ambar-container": "hsl(var(--ambar-container) / <alpha-value>)",
        "on-ambar-container": "hsl(var(--on-ambar-container) / <alpha-value>)",
        "limao": "hsl(var(--limao) / <alpha-value>)",
        "on-limao": "hsl(var(--on-limao) / <alpha-value>)",
        "limao-container": "hsl(var(--limao-container) / <alpha-value>)",
        "on-limao-container": "hsl(var(--on-limao-container) / <alpha-value>)",
        "verde": "hsl(var(--verde) / <alpha-value>)",
        "on-verde": "hsl(var(--on-verde) / <alpha-value>)",
        "verde-container": "hsl(var(--verde-container) / <alpha-value>)",
        "on-verde-container": "hsl(var(--on-verde-container) / <alpha-value>)",
        "turquesa": "hsl(var(--turquesa) / <alpha-value>)",
        "on-turquesa": "hsl(var(--on-turquesa) / <alpha-value>)",
        "turquesa-container": "hsl(var(--turquesa-container) / <alpha-value>)",
        "on-turquesa-container": "hsl(var(--on-turquesa-container) / <alpha-value>)",
        "azul": "hsl(var(--azul) / <alpha-value>)",
        "on-azul": "hsl(var(--on-azul) / <alpha-value>)",
        "azul-container": "hsl(var(--azul-container) / <alpha-value>)",
        "on-azul-container": "hsl(var(--on-azul-container) / <alpha-value>)",
        "indigo": "hsl(var(--indigo) / <alpha-value>)",
        "on-indigo": "hsl(var(--on-indigo) / <alpha-value>)",
        "indigo-container": "hsl(var(--indigo-container) / <alpha-value>)",
        "on-indigo-container": "hsl(var(--on-indigo-container) / <alpha-value>)",
        "roxo": "hsl(var(--roxo) / <alpha-value>)",
        "on-roxo": "hsl(var(--on-roxo) / <alpha-value>)",
        "roxo-container": "hsl(var(--roxo-container) / <alpha-value>)",
        "on-roxo-container": "hsl(var(--on-roxo-container) / <alpha-value>)",
        "rosa": "hsl(var(--rosa) / <alpha-value>)",
        "on-rosa": "hsl(var(--on-rosa) / <alpha-value>)",
        "rosa-container": "hsl(var(--rosa-container) / <alpha-value>)",
        "on-rosa-container": "hsl(var(--on-rosa-container) / <alpha-value>)",
      },
      // Papel cortado, nao plastico moldado: o raio marca presenca sem virar
      // forma. `full` fica reservado ao que e circulo de verdade — pingo de
      // etapa, avatar, amostra de cor —, nunca a uma etiqueta de texto.
      borderRadius: {
        sm: "6px",
        DEFAULT: "8px",
        md: "10px",
        lg: "14px",
        xl: "20px",
        full: "9999px",
      },
      spacing: {
        "gutter-xs": "4px",
        "gutter-sm": "8px",
        "gutter-md": "16px",
        "gutter-lg": "24px",
        "gutter-xl": "32px",
        section: "24px",
        "page-margin": "24px",
        sidebar: "248px",
      },
      fontFamily: {
        // Fallback dentro do var(): sem ele, --font-* indefinida invalida a
        // declaracao inteira e o texto herda a fonte do ancestral.
        // Outfit em todo papel de texto (fonts.ts); so `mono` e a JetBrains Mono,
        // para identificador (CPF, NF, pedido, login). Os nomes ficam porque
        // dizem o PAPEL do texto, e o papel muda tamanho e peso pela escala.
        display: ["var(--font-body, ui-sans-serif)", "system-ui", "sans-serif"],
        // O nome da marca no cabecalho da ficha. A Bauhaus 93 nao e empacotada:
        // e fonte proprietaria (vem com o Office) e a licenca nao permite
        // embutir num site. Quem tem a fonte instalada ve a marca nela; quem
        // nao tem cai na display, e por isso a queda nao pode faltar.
        marca: ['"Bauhaus 93"', "var(--font-body, ui-sans-serif)", "system-ui", "sans-serif"],
        headline: ["var(--font-body, ui-sans-serif)", "system-ui", "sans-serif"],
        title: ["var(--font-body, ui-sans-serif)", "system-ui", "sans-serif"],
        body: ["var(--font-body, ui-sans-serif)", "system-ui", "sans-serif"],
        label: ["var(--font-body, ui-sans-serif)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono, ui-monospace)", "ui-monospace", "monospace"],
      },
      fontSize: {
        // Escala fixa de proposito: clamp() em interface de produto piora a
        // leitura em painel estreito. A responsividade aqui e estrutural.
        "display-lg": ["36px", { lineHeight: "44px", letterSpacing: "-0.5px", fontWeight: "700" }],
        "display-lg-mobile": ["28px", { lineHeight: "34px", letterSpacing: "-0.25px", fontWeight: "700" }],
        "headline-lg": ["24px", { lineHeight: "32px", letterSpacing: "-0.3px", fontWeight: "600" }],
        "headline-md": ["20px", { lineHeight: "28px", letterSpacing: "-0.15px", fontWeight: "600" }],
        "title-md": ["16px", { lineHeight: "24px", letterSpacing: "0px", fontWeight: "600" }],
        "body-md": ["14px", { lineHeight: "20px", letterSpacing: "0px", fontWeight: "400" }],
        "body-sm": ["13px", { lineHeight: "18px", letterSpacing: "0px", fontWeight: "400" }],
        // 500, nao 600: com 600 a barra, os botoes, as abas e o cabecalho das
        // tabelas saiam todos em negrito, e o item ativo nao tinha como saltar.
        "label-lg": ["14px", { lineHeight: "20px", letterSpacing: "0.1px", fontWeight: "500" }],
        "label-sm": ["12px", { lineHeight: "16px", letterSpacing: "0.25px", fontWeight: "500" }],
        // mono-md tem as medidas de body-md (14/20): assim uma linha de mono
        // — credencial, referencia, numero de serie — assenta na mesma pauta
        // do texto ao lado dela, em vez de abrir um degrau so dela. O peso 500
        // vem de mono-sm: mono fina some, e 600 em mono ja parece grito.
        "mono-md": ["14px", { lineHeight: "20px", letterSpacing: "0px", fontWeight: "500" }],
        "mono-sm": ["12px", { lineHeight: "16px", letterSpacing: "0px", fontWeight: "500" }],
      },
      transitionDuration: {
        "state-change": "120ms",
        "surface-enter": "220ms",
        "surface-exit": "150ms",
      },
      transitionTimingFunction: {
        "state-change": "ease-out",
        "surface-enter": "cubic-bezier(0.2, 0, 0, 1)",
        "surface-exit": "cubic-bezier(0.3, 0, 1, 1)",
      },
      minHeight: {
        // Alvo de toque em tablet de escritorio (PRODUCT.md -> Accessibility).
        touch: "44px",
      },
    },
  },
  plugins: [
    // `recolhido:` vale enquanto a barra lateral do desktop esta recolhida
    // pelo botao de alternancia (`data-recolhido="true"`). O estado inicial e
    // expandido (`data-recolhido="false"`). Usado sempre como `lg:recolhido:`
    // — abaixo de lg a barra e gaveta.
    plugin(({ addVariant }) =>
      addVariant("recolhido", '.trilho-recolhivel[data-recolhido="true"] &'),
    ),
    // A ficha na tela grande e um formulario, nao uma folha (23/12/2026): do
    // papel ela leva so o arranjo das colunas, e o A4 vale so na impressao.
    // `papel:` e esse arranjo, que vale nos dois; `tela:` e so o conteiner da
    // tela, que na impressao nao pode valer. `screen and` e de proposito: a
    // pagina A4 mede 1077px, e um `min-width` sozinho valeria tambem no papel.
    // Abaixo de lg a ficha continua corrida, em uma coluna.
    plugin(({ addVariant }) => {
      addVariant("papel", "@media print, screen and (min-width: 1024px)");
      addVariant("tela", "@media screen and (min-width: 1024px)");
    }),
  ],
};

export default config;
