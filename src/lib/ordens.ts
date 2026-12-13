// A Ordem de Producao e o lote andando pelo chao de fabrica. O quadro e so a
// forma de ver isso: coluna e etapa, card e lote.
//
// As colunas do quadro moram no banco (EtapaProducao), nao numa constante: a
// casa cria e renomeia coluna pela tela. O que continua no codigo e a cor,
// porque o Tailwind compila as classes no build.
//
// `atrasado` nunca foi coluna e continua nao sendo: atraso e entrega vencida,
// acontece em qualquer etapa, e como coluna esconderia onde o lote parou.
import { z } from "zod";

/** Uma coluna do quadro, como a tela a recebe. */
export type EtapaOrdem = {
  readonly id: string;
  readonly rotulo: string;
  readonly cor: string;
  readonly posicao: number;
};

/**
 * A paleta fechada das colunas, com as classes escritas por extenso.
 *
 * Por extenso porque o Tailwind le o codigo no build: `bg-${cor}-container`
 * compila, passa no portao e sai sem cor nenhuma na tela. Fechada porque cor
 * de coluna tem de ter par claro/noturno e passar em AA, e isso se confere de
 * antemao, nao no clique de quem cria a coluna.
 *
 * Os cinco primeiros ids sao historicos — nasceram como nome de etapa, quando
 * etapa era constante. Hoje sao so nomes de slot de cor: a coluna "Corte"
 * pode vestir `concluido` sem que nada no sistema se confunda, porque o que a
 * OP guarda e o id da etapa, nunca a cor.
 */
export const CORES_ETAPA = [
  { id: "coral", nome: "Coral", pilula: "bg-coral-container text-on-coral-container", ponto: "bg-coral" },
  { id: "laranja", nome: "Laranja", pilula: "bg-laranja-container text-on-laranja-container", ponto: "bg-laranja" },
  { id: "ambar", nome: "Âmbar", pilula: "bg-ambar-container text-on-ambar-container", ponto: "bg-ambar" },
  { id: "limao", nome: "Limão", pilula: "bg-limao-container text-on-limao-container", ponto: "bg-limao" },
  { id: "verde", nome: "Verde", pilula: "bg-verde-container text-on-verde-container", ponto: "bg-verde" },
  { id: "turquesa", nome: "Turquesa", pilula: "bg-turquesa-container text-on-turquesa-container", ponto: "bg-turquesa" },
  { id: "azul", nome: "Azul", pilula: "bg-azul-container text-on-azul-container", ponto: "bg-azul" },
  { id: "indigo", nome: "Índigo", pilula: "bg-indigo-container text-on-indigo-container", ponto: "bg-indigo" },
  { id: "roxo", nome: "Roxo", pilula: "bg-roxo-container text-on-roxo-container", ponto: "bg-roxo" },
  { id: "rosa", nome: "Rosa", pilula: "bg-rosa-container text-on-rosa-container", ponto: "bg-rosa" },
] as const;

export type CorEtapa = (typeof CORES_ETAPA)[number]["id"];

// `pilula` veste duas coisas com o mesmo par de tokens: a pilula no dialogo
// de colunas e o fundo da propria coluna no quadro. `ponto` e o pingo
// saturado do cabecalho — o unico lugar onde a cor aparece em cheio.

/** A cor da coluna, ou a primeira da paleta se o banco trouxer uma que sumiu. */
export function corDaEtapa(cor: string): (typeof CORES_ETAPA)[number] {
  return CORES_ETAPA.find((c) => c.id === cor) ?? CORES_ETAPA[0];
}

export function ehCorDeEtapa(valor: unknown): valor is CorEtapa {
  return typeof valor === "string" && CORES_ETAPA.some((c) => c.id === valor);
}

/** O rotulo que a coluna tem hoje. Usado para escrever o historico. */
export function nomeDaEtapa(etapas: readonly EtapaOrdem[], id: string): string {
  // Coluna apagada depois do evento: o historico ja guardou o rotulo do dia,
  // e aqui so se chega com id vivo. O id cru e melhor que string vazia.
  return etapas.find((e) => e.id === id)?.rotulo ?? id;
}

export function ehEtapa(etapas: readonly EtapaOrdem[], valor: unknown): valor is string {
  return typeof valor === "string" && etapas.some((e) => e.id === valor);
}

/**
 * Quem encerra o lote e a ultima coluna do quadro, e nao uma chave fixa:
 * "Concluido" pode ser renomeado. Coluna nova entra sempre antes da ultima,
 * entao o fim do fluxo continua sendo o fim do fluxo.
 */
export function ehEtapaFinal(etapas: readonly EtapaOrdem[], id: string): boolean {
  return etapas.length > 0 && etapas[etapas.length - 1].id === id;
}

/** Nome em branco, so espaco ou igual ao de outra coluna nao e nome. */
export const RotuloEtapaSchema = z.string().trim().min(1).max(40);

export const EtapaSchema = z.object({
  rotulo: RotuloEtapaSchema,
  cor: z.string().refine(ehCorDeEtapa, "Esta cor não está na paleta."),
});

/**
 * Escala fechada, nao tag livre: todo lote tem uma dificuldade e so uma, e e
 * por ela que o quadro ordena. Em texto livre "dificil" e "DIFÍCIL" seriam
 * duas, e nenhuma ordenaria.
 */
export const DIFICULDADES = [
  { id: "indefinida", nome: "Indefinida", pilula: "bg-surface-container-high text-on-surface-variant" },
  { id: "baixa", nome: "Baixa", pilula: "bg-concluido-container text-on-concluido-container" },
  { id: "media", nome: "Média", pilula: "bg-atrasado-container text-on-atrasado-container" },
  { id: "alta", nome: "Alta", pilula: "bg-error-container text-on-error-container" },
] as const;

export type Dificuldade = (typeof DIFICULDADES)[number]["id"];

export function dificuldadeDe(valor: string): (typeof DIFICULDADES)[number] {
  return DIFICULDADES.find((d) => d.id === valor) ?? DIFICULDADES[0];
}

// A casa ja numerou ate a OP-2054 no papel. O sistema continua de onde o
// caderno parou: numero repetido entre o papel e a tela seria dois lotes com
// a mesma identidade no chao de fabrica.
export const PRIMEIRA_SEQUENCIA_OP = 2055;
export const SEQUENCIA_MAXIMA_OP = 9999;

/** "OP-0053": o prefixo da casa mais quatro digitos. */
export function formatarNumero(sequencia: number): string {
  return `OP-${String(sequencia).padStart(4, "0")}`;
}

export function sequenciaDoNumero(numero: string): number {
  return Number(numero.slice(3));
}

/**
 * A menor livre a partir de PRIMEIRA_SEQUENCIA_OP, nao o maximo mais um: OP
 * cancelada devolve o numero ao pool em vez de deixar um buraco permanente.
 * Mesma regra da referencia da ficha.
 */
export function proximaSequencia(usados: readonly string[]): number {
  const tomadas = new Set(usados.map(sequenciaDoNumero));
  for (let n = PRIMEIRA_SEQUENCIA_OP; n <= SEQUENCIA_MAXIMA_OP; n += 1) if (!tomadas.has(n)) return n;
  return 0;
}

/**
 * Dias inteiros desde que o lote entrou na etapa. Derivado, nunca gravado: o
 * numero muda sozinho a cada dia que passa, e guardado ele envelheceria em
 * silencio no banco.
 */
export function diasNaEtapa(entrouEm: Date, agora: Date): number {
  const dias = Math.floor((agora.getTime() - entrouEm.getTime()) / 86_400_000);
  return dias < 0 ? 0 : dias;
}

/**
 * Atrasada e entrega vencida com o lote ainda em producao. A coluna que
 * encerra o lote nunca atrasa: ja saiu, e marcar de vermelho o que foi
 * entregue e ruido.
 *
 * Recebe `ehFinal` e nao a etapa: a chave "concluido" deixou de ser garantia
 * de fim quando a casa passou a renomear coluna.
 */
export function atrasada(entregaEm: Date | null, ehFinal: boolean, agora: Date): boolean {
  if (entregaEm === null || ehFinal) return false;
  return entregaEm.getTime() < agora.getTime();
}

export const OrdemSchema = z.object({
  referencia: z.string().trim().min(1).nullable(),
  // So a forma: que o id existe mesmo e o banco que diz, em ordens-db. Zod
  // nao alcanca o banco, e uma lista fixa aqui voltaria a ser a segunda lista
  // de etapas que este arquivo existe para nao ter.
  etapa: z.string().trim().min(1),
  dificuldade: z.enum(DIFICULDADES.map((d) => d.id) as [Dificuldade, ...Dificuldade[]]),
  // Lote de zero peca nao e lote. O teto e alto de proposito: quem decide o
  // tamanho do lote e a casa, nao este arquivo.
  pecas: z.number().int().min(1).max(100_000),
  oficina: z.string().trim().max(120),
  descricao: z.string().trim().max(2000),
  entregaEm: z.date().nullable(),
});

export type DadosOrdem = z.infer<typeof OrdemSchema>;
