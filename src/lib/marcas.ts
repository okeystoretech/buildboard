// Lista fixa ate existir a pagina de cadastro de marcas. Uma marca fora dela
// nao abre ficha: marca errada no cabecalho e ficha errada na faccao.
// O slug existe porque a marca e segmento de rota — "Lov Club" na URL viraria
// "Lov%20Club", e searchParams bloquearia o prerender (cacheComponents).
// faixa/tinta: a cor dos blocos da ficha e da marca, nao do tema — a mesma
// ficha sai no tom da marca no claro, no noturno e no papel. Por isso a tinta
// vem no par: on-surface clareia no noturno e sumiria sobre um tom pastel.
export type Marca = {
  readonly nome: string;
  readonly slug: string;
  readonly faixa: string;
  readonly tinta: string;
};

export const MARCAS = [
  { nome: "Okey", slug: "okey", faixa: "#F0E6A8", tinta: "#1F1C10" },
  { nome: "Lov Club", slug: "lov-club", faixa: "#F8B4C4", tinta: "#2A1118" },
] as const satisfies readonly Marca[];

// A ficha guarda o nome da marca, nao o slug: e por ele que a folha acha a cor.
export function marcaPorNome(nome: string | null | undefined): Marca | null {
  if (typeof nome !== "string") return null;
  const alvo = nome.trim().toLowerCase();
  return MARCAS.find((m) => m.nome.toLowerCase() === alvo) ?? null;
}

export function marcaPorSlug(slug: string | null | undefined): Marca | null {
  if (typeof slug !== "string") return null;
  const alvo = slug.trim().toLowerCase();
  return MARCAS.find((m) => m.slug === alvo) ?? null;
}
