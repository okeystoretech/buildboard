// A cor que a casa digita em hex, virando um par claro/noturno legivel.
//
// Os 10 tons de CORES_ETAPA sao afinados a mao e conferidos pelo portao de
// contraste: cada um tem fundo e texto proprios nos dois temas. Um hex e UM
// valor para DOIS temas, e sem contraste garantido — "#001133" com o texto
// escuro da casa nao se le, e o mesmo tom forte que funciona no claro some no
// noturno.
//
// Entao o hex nao e usado como veio: ele entra como semente. Daqui saem as
// seis cores que a paleta fixa ja tem (fundo, texto e pingo, vezes dois
// temas), com a MESMA estrutura de claridade dos tons afinados a mao — e cada
// par e conferido contra 4.5:1 aqui, nao no olho de quem escolheu a cor.
//
// Este arquivo nao importa de ordens.ts de proposito: e ordens.ts que importa
// daqui, e um ciclo entre os dois deixaria a paleta meio carregada conforme
// quem entrasse primeiro.

/**
 * So `#` e seis digitos hexadecimais.
 *
 * Estrito de proposito, e nao uma limpeza: este valor termina dentro de uma
 * `style` inline, e e digitado por quem usa o sistema. Qualquer coisa fora
 * desta forma nao chega ao CSS.
 */
export function ehHex(valor: unknown): valor is string {
  return typeof valor === "string" && /^#[0-9a-fA-F]{6}$/.test(valor);
}

/** O contraste de um par, pela formula da WCAG. */
export function luminancia(hex: string): number {
  const canais = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * canais[0] + 0.7152 * canais[1] + 0.0722 * canais[2];
}

export function razao(a: string, b: string): number {
  const [l1, l2] = [luminancia(a), luminancia(b)];
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

/** Texto normal na WCAG AA. O mesmo numero do portao de contraste. */
export const MINIMO_TEXTO = 4.5;

type Hsl = { readonly h: number; readonly s: number; readonly l: number };

function paraHsl(hex: string): Hsl {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l: l * 100 };
  const d = max - min;
  const s = d / (l > 0.5 ? 2 - max - min : max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: h * 60, s: s * 100, l: l * 100 };
}

function paraHex({ h, s, l }: Hsl): string {
  const sn = Math.min(Math.max(s, 0), 100) / 100;
  const ln = Math.min(Math.max(l, 0), 100) / 100;
  const c = (1 - Math.abs(2 * ln - 1)) * sn;
  const hh = (((h % 360) + 360) % 360) / 60;
  const xx = c * (1 - Math.abs((hh % 2) - 1));
  const m = ln - c / 2;
  const [r, g, b] =
    hh < 1 ? [c, xx, 0] : hh < 2 ? [xx, c, 0] : hh < 3 ? [0, c, xx] : hh < 4 ? [0, xx, c] : hh < 5 ? [xx, 0, c] : [c, 0, xx];
  return (
    "#" +
    [r, g, b]
      .map((v) => Math.round((v + m) * 255))
      .map((v) => Math.min(Math.max(v, 0), 255).toString(16).padStart(2, "0"))
      .join("")
  );
}

/**
 * Empurra a claridade do texto ate o par passar em AA.
 *
 * `passo` diz para onde: -2 escurece o texto (tema claro, fundo palido), +2
 * clareia (tema noturno, fundo escuro). Para no preto ou no branco, que e
 * onde o contraste e maximo — se nem ali passar, nenhuma claridade passaria,
 * e ai o par devolvido ja e o melhor possivel.
 */
function atePassar(fundo: string, texto: Hsl, passo: number): string {
  let atual = texto;
  for (let i = 0; i < 50; i++) {
    const hex = paraHex(atual);
    if (razao(fundo, hex) >= MINIMO_TEXTO) return hex;
    const l = atual.l + passo;
    if (l < 0 || l > 100) return paraHex({ ...atual, l: passo < 0 ? 0 : 100 });
    atual = { ...atual, l };
  }
  return paraHex(atual);
}

export type ParDeTema = {
  readonly fundo: string;
  readonly texto: string;
  readonly ponto: string;
};

export type CorDerivada = {
  readonly claro: ParDeTema;
  readonly escuro: ParDeTema;
};

// As claridades vem dos tons afinados a mao: no tema claro o `-container` de
// CORES_ETAPA fica perto de 93%, o `on-` perto de 20% e o tom cheio perto de
// 68%; no noturno, 26%, 90% e 72%. Copiar essa estrutura e o que faz uma cor
// digitada parecer da casa em vez de colada por cima dela.
const CLARO = { fundo: 93, texto: 20, ponto: 62 } as const;
const ESCURO = { fundo: 26, texto: 90, ponto: 72 } as const;
// Fundo palido com saturacao cheia vira neon e briga com o card branco por
// cima. O teto so aperta: cor ja fraca continua fraca.
const SATURACAO_DO_FUNDO = 0.62;

/**
 * As seis cores de um hex, prontas para o CSS.
 *
 * O matiz e a saturacao sao os da cor escolhida — e por isso que a coluna
 * "fica daquela cor". O que o sistema decide e so a claridade, que e o que
 * torna a mesma cor legivel em dois fundos opostos.
 */
export function derivarCor(hex: string): CorDerivada {
  const base = paraHsl(hex);
  const fundoClaro = paraHex({ h: base.h, s: base.s * SATURACAO_DO_FUNDO, l: CLARO.fundo });
  const fundoEscuro = paraHex({ h: base.h, s: base.s * SATURACAO_DO_FUNDO, l: ESCURO.fundo });
  return {
    claro: {
      fundo: fundoClaro,
      texto: atePassar(fundoClaro, { h: base.h, s: base.s, l: CLARO.texto }, -2),
      ponto: paraHex({ h: base.h, s: base.s, l: CLARO.ponto }),
    },
    escuro: {
      fundo: fundoEscuro,
      texto: atePassar(fundoEscuro, { h: base.h, s: base.s, l: ESCURO.texto }, 2),
      ponto: paraHex({ h: base.h, s: base.s, l: ESCURO.ponto }),
    },
  };
}
