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
const quantidade = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 0 });
const percentual = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });

const numeroInvalido = (n: unknown): boolean => typeof n !== "number" || !Number.isFinite(n);

export function formatarData(d: Date | null | undefined): string {
  if (!(d instanceof Date) || Number.isNaN(d.getTime())) return SEM_VALOR;
  return data.format(d);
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
