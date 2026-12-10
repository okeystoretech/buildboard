// Lista fixa ate existir a pagina de cadastro de marcas. Uma marca fora dela
// nao abre ficha: marca errada no cabecalho e ficha errada na faccao.
// O slug existe porque a marca e segmento de rota — "Lov Club" na URL viraria
// "Lov%20Club", e searchParams bloquearia o prerender (cacheComponents).
export type Marca = { readonly nome: string; readonly slug: string };

export const MARCAS = [
  { nome: "OKEY", slug: "okey" },
  { nome: "Lov Club", slug: "lov-club" },
] as const satisfies readonly Marca[];

export function marcaPorSlug(slug: string | null | undefined): Marca | null {
  if (typeof slug !== "string") return null;
  const alvo = slug.trim().toLowerCase();
  return MARCAS.find((m) => m.slug === alvo) ?? null;
}
