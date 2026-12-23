// Lista fixa ate existir a pagina de cadastro de marcas. Uma marca fora dela
// nao abre ficha: marca errada no cabecalho e ficha errada na faccao.
// O slug existe porque a marca e segmento de rota — "LOV CLUB" na URL viraria
// "Lov%20Club", e searchParams bloquearia o prerender (cacheComponents).
// faixa/tinta: a cor dos blocos da ficha e da marca, nao do tema — a mesma
// ficha sai no tom da marca no claro, no noturno e no papel. Por isso a tinta
// vem no par: on-surface clareia no noturno e sumiria sobre um tom pastel.
export type Marca = {
  readonly nome: string;
  readonly slug: string;
  readonly faixa: string;
  readonly tinta: string;
  // Os fatores com que a casa tira o preco de venda do custo da peca. Moram
  // aqui, junto da cor, porque sao a mesma natureza: propriedade da marca, e
  // nao dado de uma ficha. Numero e nao texto — o catalogo guarda preco como
  // texto de proposito (a planilha escreve "0.056", "2,71" e "X" na mesma
  // coluna), mas isto aqui multiplica, e texto que multiplica mente.
  readonly atacado: number;
  readonly varejo: number;
};

export const MARCAS = [
  { nome: "OKEY", slug: "okey", faixa: "#F0E6A8", tinta: "#1F1C10", atacado: 3.3, varejo: 7.2 },
  { nome: "LOV CLUB", slug: "lov-club", faixa: "#F8B4C4", tinta: "#2A1118", atacado: 2.84, varejo: 5.5 },
] as const satisfies readonly Marca[];

/**
 * O preco sugerido da peca: o custo vezes o fator da marca.
 *
 * Sugerido e derivado, nunca gravado — nem na ficha nem no banco. Guardado,
 * seria um terceiro numero livre para discordar do custo e do fator, e
 * envelheceria em silencio na primeira materia-prima que mudasse de preco.
 * Marca desconhecida nao tem fator, e ai nao ha sugestao a dar.
 */
export function precoSugerido(custo: number, marca: Marca | null): { atacado: number; varejo: number } | null {
  if (marca === null || custo <= 0) return null;
  return { atacado: custo * marca.atacado, varejo: custo * marca.varejo };
}

/**
 * A cor da marca na tela: a variavel que o layout escreve com a cor que a
 * ultima pasta escolheu (CoresDasMarcas), caindo na de fabrica sem ela. Os
 * hex de MARCAS ficam como reserva e como o par que o portao de contraste mede.
 */
export function corDaMarca(m: Marca): { faixa: string; tinta: string } {
  return { faixa: `var(--marca-${m.slug}-faixa, ${m.faixa})`, tinta: `var(--marca-${m.slug}-tinta, ${m.tinta})` };
}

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
