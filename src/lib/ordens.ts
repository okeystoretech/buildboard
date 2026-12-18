// A Ordem de Producao e o lote andando pelo chao de fabrica. O quadro e so a
// forma de ver isso: coluna e etapa, card e lote.
//
// As colunas do quadro moram no banco (EtapaProducao), nao numa constante: a
// casa cria e renomeia coluna pela tela. O que continua no codigo e a cor,
// porque o Tailwind compila as classes no build.
//
// `atrasado` nunca foi coluna e continua nao sendo: atraso e entrega vencida,
// acontece em qualquer etapa, e como coluna esconderia onde o lote parou.
import type { CSSProperties } from "react";
import { z } from "zod";
import { limparConteudo, type Conteudo } from "@/lib/conteudo";
import { derivarCor, ehHex } from "@/lib/cor-livre";
import { SEM_VALOR } from "@/lib/format";

/** Um quadro, como o seletor o recebe. */
export type QuadroNaTela = {
  readonly id: string;
  readonly nome: string;
};

/** Nome em branco, so espaco ou igual ao de outro quadro nao e nome. */
export const NomeQuadroSchema = z.string().trim().min(1).max(40);

/**
 * Com o que um quadro novo nasce.
 *
 * Nao nasce vazio de proposito: o sistema inteiro assume que a ultima coluna
 * e a que encerra o lote, e que ha para onde mover — um quadro sem coluna
 * nao aceitaria uma OP, e um de coluna unica faria o fim do fluxo ser
 * tambem o comeco. Tres e o fluxo mais curto que ainda e um fluxo; o resto
 * se cria e se renomeia pela tela, como nas outras colunas.
 */
export const COLUNAS_DO_QUADRO_NOVO = [
  { rotulo: "A fazer", cor: "azul", encerra: false },
  { rotulo: "Em produção", cor: "ambar", encerra: false },
  // Nasce ja marcada: quadro sem quem encerre faria tudo que saiu da fabrica
  // voltar a poder atrasar, e ninguem veria por que.
  { rotulo: "Concluído", cor: "verde", encerra: true },
] as const;

/** Uma coluna do quadro, como a tela a recebe. */
export type EtapaOrdem = {
  readonly id: string;
  readonly rotulo: string;
  readonly cor: string;
  readonly posicao: number;
  /** A coluna onde a ficha nova abre o lote. Uma so em todo o sistema. */
  readonly recebeFicha: boolean;
  /** A coluna que encerra o lote: nela nada atrasa. Uma por quadro. */
  readonly encerra: boolean;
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

/**
 * Uma cor pronta para desenhar, venha da paleta ou de um hex digitado.
 *
 * `style` so vem no hex: a paleta compila as classes no build e nao precisa
 * de nada inline. Quem desenha aplica os tres sem perguntar de onde a cor
 * veio — esse "de onde" e o detalhe que este arquivo guarda.
 *
 * As variaveis pousam no elemento que veste `pilula`, e o pingo le dali por
 * heranca: em toda a tela ele e filho da pilula. Um pingo solto, fora dela,
 * sairia sem cor — se um dia houver um, as variaveis tem de ir nele tambem.
 */
export type CorNaTela = {
  readonly id: string;
  readonly nome: string;
  readonly pilula: string;
  readonly ponto: string;
  readonly style?: CSSProperties;
};

/** A cor da coluna, ou a primeira da paleta se o banco trouxer uma que sumiu. */
export function corDaEtapa(cor: string): CorNaTela {
  const daPaleta = CORES_ETAPA.find((c) => c.id === cor);
  if (daPaleta !== undefined) return daPaleta;
  if (!ehHex(cor)) return CORES_ETAPA[0];
  const d = derivarCor(cor);
  return {
    id: cor,
    // Hex nao tem nome, e o proprio codigo e o que mais perto chega: quem usa
    // leitor de tela ouve "#2E7D32", que ao menos identifica a coluna. Cor
    // nunca carrega o significado sozinha — o rotulo em texto vem sempre ao
    // lado, aqui como em toda a tela.
    nome: cor.toUpperCase(),
    pilula: "cor-livre",
    ponto: "cor-livre-ponto",
    style: {
      "--cl-fundo": d.claro.fundo,
      "--cl-texto": d.claro.texto,
      "--cl-ponto": d.claro.ponto,
      "--cl-fundo-escuro": d.escuro.fundo,
      "--cl-texto-escuro": d.escuro.texto,
      "--cl-ponto-escuro": d.escuro.ponto,
    } as CSSProperties,
  };
}

/**
 * A cor vale se esta na paleta OU se e um hex de seis digitos.
 *
 * A paleta continua sendo o caminho normal: cada tom dela ja esta afinado a
 * mao e conferido pelo portao de contraste. O hex e a saida para quando a
 * casa quer a cor da marca, e so passa porque `derivarCor` refaz o par de
 * temas e confere 4.5:1 antes de desenhar.
 */
export function ehCorValida(valor: unknown): valor is string {
  return ehCorDeEtapa(valor) || ehHex(valor);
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
 * Quem encerra o lote e a coluna marcada, e nao a ultima do quadro.
 *
 * Era a ultima posicao, e tinha de ser enquanto a ordem das colunas era fixa.
 * Desde que a casa reordena coluna, derivar o fim da posicao significava que
 * arrastar uma coluna para o fim mudava em silencio o que conta como
 * entregue — e nada na tela dizia isso.
 *
 * O fluxo de revisao de tecido (src/lib/estoque.ts) continua com o fim na
 * ultima posicao, e tem a sua propria funcao: la as colunas nao se
 * reordenam, e "a ultima encerra" ainda e verdade. Sao duas regras porque
 * sao dois modelos, nao por copia.
 */
export function encerraOLote(etapas: readonly EtapaOrdem[], id: string): boolean {
  return etapas.some((e) => e.id === id && e.encerra);
}

/** Nome em branco, so espaco ou igual ao de outra coluna nao e nome. */
export const RotuloEtapaSchema = z.string().trim().min(1).max(40);

export const EtapaSchema = z.object({
  rotulo: RotuloEtapaSchema,
  cor: z.string().refine(ehCorValida, "Escolha uma cor da paleta ou digite um hex como #2E7D32."),
  // Ausente quer dizer "nao recebe": a tela que so muda nome e cor manda os
  // dois campos de sempre, e a coluna nao vira porta de entrada sem querer.
  recebeFicha: z.boolean().default(false),
  // Mesmo motivo do recebeFicha: ausente quer dizer "nao encerra", para que
  // quem so mexe no nome nao promova a coluna a fim do fluxo sem querer.
  encerra: z.boolean().default(false),
});

/**
 * Escala fechada, nao tag livre: todo lote tem uma dificuldade e so uma, e e
 * por ela que o quadro ordena. Em texto livre "dificil" e "DIFÍCIL" seriam
 * duas, e nenhuma ordenaria.
 */
// A rampa vem da paleta das colunas e nao dos tons de etapa: "Média" vestia
// `atrasado`, o mesmo par da pilula "Atrasado" que o card desenha ao lado —
// duas pilulas de cor identica dizendo coisas diferentes no mesmo cartao.
// Alta fica no `error` de proposito: e o unico tom da casa que ja quer dizer
// "olhe para isto", e nao disputa com cor de coluna nem de tag.
export const DIFICULDADES = [
  { id: "indefinida", nome: "Indefinida", pilula: "bg-surface-container-high text-on-surface-variant" },
  { id: "baixa", nome: "Baixa", pilula: "bg-verde-container text-on-verde-container" },
  { id: "media", nome: "Média", pilula: "bg-ambar-container text-on-ambar-container" },
  { id: "alta", nome: "Alta", pilula: "bg-error-container text-on-error-container" },
] as const;

export type Dificuldade = (typeof DIFICULDADES)[number]["id"];

export function dificuldadeDe(valor: string): (typeof DIFICULDADES)[number] {
  return DIFICULDADES.find((d) => d.id === valor) ?? DIFICULDADES[0];
}

/**
 * A tag e o rotulo livre que a casa cola no lote. Nao e a dificuldade: aquela
 * e escala fechada, uma por lote, e e por ela que o quadro ordena. Tag e o
 * contrario — nenhuma ou varias, e quem inventa o nome e quem usa.
 */
export type TagNaTela = {
  readonly id: string;
  readonly nome: string;
  readonly cor: string;
};

/** Nome em branco, so espaco ou igual ao de outra tag nao e nome. */
export const NomeTagSchema = z.string().trim().min(1).max(24);

// A cor sai da mesma paleta das colunas, de proposito: cada tom ja tem par
// claro/noturno e ja passou em AA no portao de contraste. Uma segunda paleta
// so para as tags seria um segundo lugar para errar isso.
export const TagSchema = z.object({
  nome: NomeTagSchema,
  cor: z.string().refine(ehCorValida, "Escolha uma cor da paleta ou digite um hex como #2E7D32."),
});

/**
 * Quantas tags cabem num lote. Nao e capricho: as etiquetas desenham no
 * rodape do card, e vinte pilulas num cartao de 18rem viram parede de cor
 * onde nao se le nenhuma.
 */
export const MAXIMO_TAGS_NA_ORDEM = 8;

/**
 * O recado que a casa deixa no lote.
 *
 * Teto de 600 caracteres: recado e uma frase, nao relatorio. O que precisar de
 * mais espaco e a descricao do lote, que comporta 20 000 e aceita imagem. Sem
 * teto, a lista do dialogo viraria uma segunda descricao sem formatacao
 * nenhuma, e cada card abriria carregando o que ninguem le.
 *
 * `trim().min(1)`: espaco em branco nao e recado, e um comentario vazio na
 * lista parece erro do sistema.
 */
export const MAXIMO_COMENTARIO = 600;
export const ComentarioSchema = z.string().trim().min(1, "O recado está em branco.").max(
  MAXIMO_COMENTARIO,
  `O recado comporta ${MAXIMO_COMENTARIO} caracteres.`,
);

/** Um recado como a tela o le: quem escreveu, quando e o que disse. */
/**
 * Quantas imagens cabem num lote. Nao e capricho: a lista do card e uma grade
 * de miniaturas, e passando de algumas dezenas ela deixa de ser "o que veio
 * junto deste lote" e vira album, que e outra tela — e cada uma e um arquivo
 * de verdade no volume de upload.
 */
export const MAXIMO_ANEXOS = 20;

export type AnexoNaTela = {
  readonly id: string;
  readonly url: string;
  readonly quando: Date;
  readonly quem: string | null;
};

export type ComentarioNaTela = {
  readonly id: string;
  readonly texto: string;
  readonly quando: Date;
  // Nulo quando quem escreveu saiu da casa: o recado fica, o nome some.
  readonly quem: string | null;
};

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
  // Nao e validacao, e limpeza: o documento chega de fora e sai daqui
  // reconstruido a partir da lista fechada de conteudo.ts. Recusar em vez de
  // limpar faria quem colou de um e-mail perder o que escreveu por causa de
  // um no que o editor nao conhece.
  conteudo: z.unknown().transform((v): Conteudo => limparConteudo(v)),
  entregaEm: z.date().nullable(),
});

export type DadosOrdem = z.infer<typeof OrdemSchema>;

/**
 * O que o card deixa editar depois de criado.
 *
 * `etapa` fica de fora de proposito: coluna se muda arrastando ou pelo menu
 * "Mover", e as duas gravam `entrouNaEtapaEm` e o evento juntos. Um select de
 * etapa aqui seria um segundo caminho de mover, sem o relogio da coluna.
 * `referencia` tambem: a peca e a identidade do lote, e troca-la depois faria
 * o historico contar a vida de duas pecas diferentes.
 */
export const EdicaoOrdemSchema = OrdemSchema.omit({ referencia: true, etapa: true }).extend({
  // Os ids das tags do lote. Opcional e nao `.default([])`: omitido quer
  // dizer "nao mexe nas etiquetas", e nao "tira todas". Quem chamar a acao
  // sem o campo — um portao, um script — nao pode descolar em silencio o que
  // alguem etiquetou na tela.
  tags: z.array(z.string().trim().min(1)).max(MAXIMO_TAGS_NA_ORDEM).optional(),
});

export type DadosEdicaoOrdem = z.infer<typeof EdicaoOrdemSchema>;

/**
 * O dia da entrega, sem hora e sem fuso.
 *
 * A entrega da OP e um dia de calendario gravado a meia-noite UTC, e e lida de
 * volta em UTC: "18/12" na fabrica nao muda com o relogio de quem abre a tela.
 * Nao use `formatarData`/`paraInputData` daqui — elas trabalham em
 * America/Sao_Paulo, que e a convencao da ficha, e sobre meia-noite UTC
 * devolvem o dia anterior.
 */
const diaUTC = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", timeZone: "UTC" });

export function diaDaEntrega(d: Date | null): string {
  return d === null ? "" : diaUTC.format(d);
}

/** O que o <input type="date"> mostra, na mesma convencao em que foi gravado. */
export function paraInputEntrega(d: Date | null): string {
  return d === null ? "" : d.toISOString().slice(0, 10);
}

export function deInputEntrega(valor: string): Date | null {
  return valor === "" ? null : new Date(`${valor}T00:00:00Z`);
}

/**
 * O evento em uma linha de portugues.
 *
 * O historico guarda rotulo e nao id — o do dia em que o fato aconteceu —,
 * entao esta funcao so costura o que ja esta gravado. Renomear a coluna hoje
 * nao reescreve o que ela se chamava ontem.
 */
export function descreverEvento(e: { tipo: string; campo: string; de: string; para: string }): string {
  if (e.tipo === "criou") return e.para === "" ? "Ordem criada" : `Ordem criada em ${e.para}`;
  if (e.tipo === "moveu") return `Movida de ${e.de} para ${e.para}`;
  // A tag nao muda de valor: ela entra ou sai. "Tags: — -> urgente" obrigaria
  // quem le a traduzir o travessao de volta para "nao tinha".
  if (e.tipo === "tagueou") return e.para === "" ? `Tag tirada: ${e.de}` : `Tag aplicada: ${e.para}`;
  // editou, e qualquer tipo que venha a existir: campo, de onde, para onde.
  const de = e.de === "" ? SEM_VALOR : e.de;
  const para = e.para === "" ? SEM_VALOR : e.para;
  return `${e.campo}: ${de} → ${para}`;
}
