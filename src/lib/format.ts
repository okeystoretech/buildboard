// Formatacao pt-BR. O fuso e fixo de proposito: o container roda em UTC, e
// data de entrega formatada no fuso do processo erra o dia por tres horas.
const FUSO = "America/Sao_Paulo";
export const SEM_VALOR = "—";

const data = new Intl.DateTimeFormat("pt-BR", {
  timeZone: FUSO,
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});
const momento = new Intl.DateTimeFormat("pt-BR", {
  timeZone: FUSO,
  day: "2-digit",
  month: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
});
const quantidade = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 0 });
const percentual = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });
// Largura de rolo e consumo sempre com duas casas: "0,3m" na planilha e "0,30 m"
// aqui, porque meio centimetro por peca vira metro no lote.
const metros = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
// Peso como a balanca mostra: ate tres casas (grama), sem zero inventado.
const quilos = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 3 });
// Ate tres casas, nao duas: no pre-custo ha linha de R$ 0,009 (30 cm de
// elastex a 3 centavos) e o total da planilha e 93,273. Arredondar para
// centavo mudaria o numero que o usuario confere contra a planilha dele.
const reais = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
  minimumFractionDigits: 2,
  maximumFractionDigits: 3,
});

// Centimetro com ate duas casas e nenhuma obrigatoria: a medida da peca vem
// com meio centimetro ("4,5") e a do molde com um decimo ("18,2"), e o inteiro
// sai inteiro.
const centimetros = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 });
const diferenca = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2, signDisplay: "exceptZero" });

const numeroInvalido = (n: unknown): boolean => typeof n !== "number" || !Number.isFinite(n);

export function formatarData(d: Date | null | undefined): string {
  if (!(d instanceof Date) || Number.isNaN(d.getTime())) return SEM_VALOR;
  return data.format(d);
}

/**
 * Dia e hora, para carimbo de historico: "13/12, 14:32".
 *
 * Aqui o fuso de Sao Paulo e o certo, e nao UTC como na entrega da OP: isto e
 * um instante em que alguem clicou, nao um dia de calendario.
 */
export function formatarMomento(d: Date | null | undefined): string {
  if (!(d instanceof Date) || Number.isNaN(d.getTime())) return SEM_VALOR;
  return momento.format(d);
}

export function formatarQuantidade(n: number | null | undefined): string {
  if (numeroInvalido(n)) return SEM_VALOR;
  return `${quantidade.format(n as number)} pçs`;
}

export function formatarPercentual(n: number | null | undefined): string {
  if (numeroInvalido(n)) return SEM_VALOR;
  return `${percentual.format(n as number)}%`;
}

export function formatarCodigoOP(n: number | string | null | undefined): string {
  if (typeof n === "number") {
    if (!Number.isFinite(n)) return SEM_VALOR;
    return `OP-${n}`;
  }
  if (typeof n !== "string") return SEM_VALOR;
  const digitos = n.trim().replace(/^op[-\s]?/i, "");
  if (digitos === "") return SEM_VALOR;
  return `OP-${digitos.toUpperCase()}`;
}

export function formatarMetros(n: number | null | undefined): string {
  if (numeroInvalido(n)) return SEM_VALOR;
  return `${metros.format(n as number)} m`;
}

export function formatarQuilos(n: number | null | undefined): string {
  if (numeroInvalido(n)) return SEM_VALOR;
  return `${quilos.format(n as number)} kg`;
}

export function formatarReais(n: number | null | undefined): string {
  if (numeroInvalido(n)) return SEM_VALOR;
  return reais.format(n as number);
}

// Medida de peca em centimetros. Sem casa minima: a planilha escreve "17 CM"
// e "4,5 CM", e "17,0 cm" sugere uma precisao que a fita metrica nao tem.
export function formatarCm(n: number | null | undefined): string {
  if (numeroInvalido(n)) return SEM_VALOR;
  return `${centimetros.format(n as number)} cm`;
}

// A diferenca entre molde e piloto leva sinal sempre, menos no zero: "0,7" e
// "-0,7" sao erros opostos de modelagem, e sem o sinal os dois se leem igual.
// O contrario do que o blur escreve: tira a unidade que a casa poe no campo
// ("R$ 8,00" -> "8,00", "18 cm" -> "18"), para quem volta ao campo digitar
// sobre o numero e nao sobre o "R$". Tira so os dois rotulos que escrevemos, e
// nao tudo que nao e digito: o campo e texto livre, e limpar o resto apagaria
// o que a pessoa tivesse escrito ali.
//
// O "cm" so sai colado num numero. So o \b no fim nao basta: ele fecha a
// palavra mas nao a abre, e "5 dcm" perderia o "cm" de dentro de "dcm".
export function semUnidade(texto: string): string {
  return texto
    .replace(/R\$\s*/g, "")
    .replace(/(\d)\s*cm\b/gi, "$1")
    .trim();
}

export function formatarDiferencaCm(n: number | null | undefined): string {
  if (numeroInvalido(n)) return SEM_VALOR;
  return `${diferenca.format(n as number)} cm`;
}

export function formatarGrade(tamanhos: readonly string[] | null | undefined): string {
  if (!Array.isArray(tamanhos) || tamanhos.length === 0) return SEM_VALOR;
  return tamanhos.join("/");
}

export function textoOuTraco(t: string | null | undefined): string {
  if (typeof t !== "string") return SEM_VALOR;
  return t.trim() === "" ? SEM_VALOR : t.trim();
}

// <input type="date"> fala sempre "AAAA-MM-DD". A conversao fixa o meio-dia em
// UTC: a meia-noite cairia no dia anterior em Sao Paulo e a data de prova
// andaria um dia para tras a cada ida e volta pelo formulario.
export function paraInputData(d: Date | null | undefined): string {
  if (!(d instanceof Date) || Number.isNaN(d.getTime())) return "";
  const partes = new Intl.DateTimeFormat("en-CA", {
    timeZone: FUSO,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
  return partes;
}

export function deInputData(valor: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(valor)) return null;
  const d = new Date(`${valor}T12:00:00Z`);
  return Number.isNaN(d.getTime()) ? null : d;
}
