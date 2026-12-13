// A Ordem de Producao e o lote andando pelo chao de fabrica. O quadro e so a
// forma de ver isso: coluna e etapa, card e lote.
//
// As etapas sao as mesmas de ETAPAS (status-pill), e nao uma lista propria:
// duas listas de etapa divergem no primeiro nome novo, e a cor da pilula
// deixaria de ser a cor da coluna.
import { z } from "zod";
import { ETAPAS, type Etapa } from "@/components/ui/status-pill";

/**
 * As colunas, na ordem do fluxo. `atrasado` fica de fora de proposito: atraso
 * e data de entrega vencida, e acontece em qualquer etapa — como coluna ele
 * esconderia em que ponto da producao o lote parou.
 */
export const ETAPAS_ORDEM = ["modelagem", "em-corte", "em-costura", "acabamento", "concluido"] as const;

export type EtapaOrdem = (typeof ETAPAS_ORDEM)[number];

export function nomeDaEtapa(etapa: EtapaOrdem): string {
  return ETAPAS[etapa as Etapa].rotulo;
}

export function ehEtapa(valor: unknown): valor is EtapaOrdem {
  return typeof valor === "string" && (ETAPAS_ORDEM as readonly string[]).includes(valor);
}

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
 * Atrasada e entrega vencida com o lote ainda em producao. Concluido nunca
 * atrasa: ja saiu, e marcar de vermelho o que foi entregue e ruido.
 */
export function atrasada(entregaEm: Date | null, etapa: EtapaOrdem, agora: Date): boolean {
  if (entregaEm === null || etapa === "concluido") return false;
  return entregaEm.getTime() < agora.getTime();
}

export const OrdemSchema = z.object({
  referencia: z.string().trim().min(1).nullable(),
  etapa: z.enum(ETAPAS_ORDEM),
  dificuldade: z.enum(DIFICULDADES.map((d) => d.id) as [Dificuldade, ...Dificuldade[]]),
  // Lote de zero peca nao e lote. O teto e alto de proposito: quem decide o
  // tamanho do lote e a casa, nao este arquivo.
  pecas: z.number().int().min(1).max(100_000),
  oficina: z.string().trim().max(120),
  descricao: z.string().trim().max(2000),
  entregaEm: z.date().nullable(),
});

export type DadosOrdem = z.infer<typeof OrdemSchema>;
