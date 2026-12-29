import { z } from "zod";
import { CONTEUDO_VAZIO, limparConteudo, primeiraLinhaDoConteudo, textoDoConteudo, type Conteudo } from "@/lib/conteudo";
import { CAMINHO_CROQUI } from "@/lib/croqui-caminho";
import { formatarData } from "@/lib/format";
import type { Marca } from "@/lib/marcas";

// Os campos da ficha, na ordem da planilha que o usuario usava. Um registro so
// cobre todas as abas: elas sao secoes da mesma peca, nao fichas separadas, e
// repetem referencia e descricao no cabecalho de cada folha.
// "A ficha e contrato" (PRODUCT.md): campo vazio e defeito, entao o schema
// recusa string em branco em vez de aceitar e deixar a faccao adivinhar.
const texto = z.string().trim().min(1, "Campo obrigatorio da ficha");

// Marcacao sobre o croqui. As coordenadas sao porcentagem da caixa do croqui,
// nao pixel: a anotacao acompanha a imagem em qualquer largura de tela e no A4.
const pct = z.number().min(0).max(100);


/**
 * Quantos caracteres a Combinacao comporta.
 *
 * A caixa dela tem a proporcao do quadro do croqui ao lado (209/135): na
 * largura que a folha lhe da, 331px de altura, 313 uteis. Medido nessa
 * largura, 450 caracteres cabem em qualquer formatacao que o editor oferece —
 * 200px em texto corrido ou em lista, 280px se tudo virar titulo. Com 550 o
 * caso dos titulos ja passa dos 313.
 *
 * O numero vem do pior caso de proposito: titulo, lista e linha em branco
 * gastam altura sem gastar caractere, e o que nao couber na caixa nao sai no
 * papel — some sem avisar ninguem.
 */
export const MAXIMO_COMBINACAO = 450;

// Croqui e desenho do molde guardam a mesma coisa — um arquivo do cofre mais o
// texto alternativo — e correm o mesmo risco, porque os dois vao para o src de
// uma <img>. Um schema so para os dois mantem a regra num lugar unico.
const imagem = z.object({
  url: z
    .string()
    .regex(
      CAMINHO_CROQUI,
      "A imagem precisa ser um arquivo enviado ao sistema",
    ),
  alt: texto,
});
export type Imagem = z.infer<typeof imagem>;

// Ponto na caixa, em %. Serve a ponta da seta do quadrado e a chamada do
// molde: a unidade e a mesma para a anotacao cair no mesmo lugar na tela e no
// A4, qualquer que seja a largura.
const ponto = z.object({ x: pct, y: pct });

// Teto de pontos de um rabisco, e a distancia minima entre dois deles (em % da
// caixa). Sao os dois lados da mesma conta: a amostragem por distancia e o que
// impede um traco lento de virar um ponto por quadro, e o teto e a rede por
// baixo dela. Sem os dois, o rascunho no localStorage e a ficha no banco
// engordam com precisao que o olho nao distingue — 0,4% da caixa e meio
// milimetro no papel.
export const TETO_PONTOS_RABISCO = 400;
export const DISTANCIA_MINIMA_RABISCO = 0.4;

export const CORES_MARCACAO = [
  "vermelho",
  "azul",
  "verde",
  "preto",
  "branco",
  // O amarelo entrou com as linhas da aba Imagens: e a cor com que a casa ja
  // marcava as fotos de medida a mao. Escurecido de proposito — amarelo puro
  // (#FFD700) sobre tecido claro desaparece, e a foto de referencia e quase
  // sempre peca branca em fundo claro.
  "amarelo",
] as const;
export const TAMANHOS_MARCACAO = ["p", "m", "g"] as const;
export type CorMarcacao = (typeof CORES_MARCACAO)[number];
export type TamanhoMarcacao = (typeof TAMANHOS_MARCACAO)[number];

// Hex cru, nao token do tema: a marcacao fica sobre uma foto e nao pode trocar
// de cor junto com o modo noturno — a anotacao impressa tem que bater com a da
// tela, e o fundo dela e a imagem, nao a superficie do sistema.
export const HEX_MARCACAO: Record<CorMarcacao, string> = {
  vermelho: "#D92B2B",
  azul: "#1D6FD0",
  verde: "#1E8A4C",
  preto: "#111111",
  branco: "#FFFFFF",
  amarelo: "#E8B500",
};

// Um unico "tamanho" move traco e texto juntos: dois controles separados para
// a mesma ideia e so mais coisa para a pessoa decidir.
//
// Os numeros sao % da largura do quadro do croqui (unidade cqw), e nao px: a
// marcacao e gravada em % do quadro, entao o tamanho dela tambem tem de ser.
// Em px a letra ficava do mesmo tamanho num quadro de 1030px na tela e num de
// ~530px no papel, ou seja, o dobro no papel — rotulo em cima de rotulo. Os
// valores sao os px de antes divididos por mil, a largura redonda do quadro
// na tela: quem ja anotou uma ficha continua vendo o que anotou.
export const ESCALA_MARCACAO: Record<
  TamanhoMarcacao,
  { traco: number; fonte: number }
> = {
  p: { traco: 0.2, fonte: 1.1 },
  m: { traco: 0.3, fonte: 1.4 },
  g: { traco: 0.4, fonte: 1.9 },
};

// Quanto o traco engrossa quando a marcacao esta na mao. Era "+1" / "+2" em
// px; em % do quadro um inteiro seria tres vezes o traco inteiro.
export const DESTAQUE_TRACO = 1.35;

const formatacao = {
  texto: z.string(),
  cor: z.enum(CORES_MARCACAO),
  tamanho: z.enum(TAMANHOS_MARCACAO),
};

export const MarcacaoSchema = z.discriminatedUnion("tipo", [
  // A seta do quadrado e presa a ele: so a ponta e guardada, porque a saida se
  // calcula da borda. default(null) e nao nullable() puro: marcacao gravada
  // antes desta seta existir falharia a validacao, e daBase descarta a lista
  // inteira quando ela nao valida — perder-se-iam todas as anotacoes da ficha.
  z.object({
    tipo: z.literal("quadrado"),
    x: pct,
    y: pct,
    w: pct,
    h: pct,
    seta: ponto.nullable().default(null),
    ...formatacao,
  }),
  // A seta e dois pontos, nao ponto mais angulo: girar vira arrastar a ponta.
  z.object({
    tipo: z.literal("seta"),
    x: pct,
    y: pct,
    x2: pct,
    y2: pct,
    ...formatacao,
  }),
  // A linha reta e a seta sem a ponta, e guarda exatamente os mesmos campos:
  // nasce, move, redimensiona e degenera pelas mesmas contas, que ja tratam
  // qualquer marcacao de dois pontos. Tipo proprio e nao um `ponta: boolean`
  // na seta porque e assim que ela aparece no menu — e porque um booleano
  // deixaria o nome da ferramenta e o dado discordarem.
  z.object({
    tipo: z.literal("linha"),
    x: pct,
    y: pct,
    x2: pct,
    y2: pct,
    ...formatacao,
  }),
  // O rabisco e o traco livre: a lista dos pontos por onde o ponteiro passou.
  // Dois pontos no minimo, senao nao ha traco. O teto existe porque o rascunho
  // inteiro vai para o localStorage e a ficha para o banco: sem ele, um traco
  // longo numa tela grande vira milhares de pares e engorda os dois.
  z.object({
    tipo: z.literal("rabisco"),
    pontos: z.array(ponto).min(2).max(TETO_PONTOS_RABISCO),
    ...formatacao,
  }),
]);

// Uma parte do molde. O numero nao e a ordem na lista: e a chamada desenhada
// sobre a peca no desenho tecnico, e e por ele que a costureira liga a legenda
// ao recorte. Mudar o numero muda o que o desenho diz.
export const ParteMoldeSchema = z
  .object({
    numero: z.number().int().positive("A chamada do molde comeca em 1"),
    nome: texto,
    // Nulo enquanto ninguem posicionou: a legenda vale sem o circulo, e as
    // partes que ja existiam nao nascem todas empilhadas num canto.
    circulo: ponto.nullable(),
    // Ponta da seta; a cauda e o proprio circulo. Separada do circulo porque
    // nem toda chamada precisa apontar: peca grande o circulo em cima resolve.
    seta: ponto.nullable(),
  })
  .refine((p) => p.seta === null || p.circulo !== null, {
    message: "A seta precisa de um círculo de onde sair",
    path: ["seta"],
  });

// Uma linha do pre-custo. O total nao e campo: e quantidade vezes valor, e
// guardar o produto deixaria tres numeros que podem discordar entre si.
// Zero e aceito nos dois numeros de proposito: a lista nasce com os materiais
// e os precos chegam depois, conforme as cotacoes. Quem diz que falta preco e
// a cor da aba, nao um erro que travaria a ficha inteira — o nome, esse sim,
// e obrigatorio: linha sem nome nao diz do que e o custo.
export const MateriaPrimaSchema = z.object({
  nome: texto,
  quantidade: z.number().min(0, "Quantidade nao pode ser negativa"),
  valor: z.number().min(0, "Valor nao pode ser negativo"),
});

// As quatro tabelas da aba de Medidas. A planilha poe as quatro na mesma
// folha e elas tem a mesma forma: uma parte, uma tolerancia e um valor por
// tamanho da grade. Quatro modelos seriam quatro vezes o mesmo codigo, entao
// o grupo e um campo e a tabela e a mesma renderizada quatro vezes.
export const GRUPOS_MEDIDA = [
  "pronta",
  "cortada",
  "aviamento",
  "franzido",
] as const;
export type GrupoMedida = (typeof GRUPOS_MEDIDA)[number];

// Record e nao lista de objetos: grupo novo em GRUPOS_MEDIDA para de compilar
// aqui ate alguem dizer como a tabela dele se chama e que colunas tem — a
// mesma razao do switch em completudeDaAba.
export const TABELAS_MEDIDA: Record<
  GrupoMedida,
  { titulo: string; codigo: boolean; tolerancia: boolean }
> = {
  // Só a peça pronta tem código: é ele que liga a medida à mesma parte na aba
  // do molde, e as outras três tabelas da planilha vêm sem essa coluna.
  pronta: { titulo: "Medidas da peça pronta", codigo: true, tolerancia: true },
  cortada: { titulo: "Medidas cortadas", codigo: false, tolerancia: true },
  aviamento: {
    titulo: "Medidas para cortar aviamentos",
    codigo: false,
    tolerancia: false,
  },
  franzido: { titulo: "Franzido", codigo: false, tolerancia: false },
};

// Uma linha medida. O valor e por tamanho, e o mapa e indexado pelo nome do
// tamanho e nao pela posicao na grade: alinhado por indice, inserir "34" no
// comeco da grade faria toda medida da peca escorregar um tamanho em silencio.
// Tamanho que saiu da grade fica guardado de proposito — devolve-lo a grade
// traz as medidas de volta, e editar a grade deixa de ser destrutivo.
export const MedidaPecaSchema = z.object({
  grupo: z.enum(GRUPOS_MEDIDA),
  // Codigo da planilha ("8", "95"): texto porque e identificador, nao numero
  // — nada o soma e "8.0" e "8" sao o mesmo codigo. Vazio e valido: tres das
  // quatro tabelas nao tem essa coluna.
  codigo: z.string().trim(),
  // Obrigatorio: linha sem nome nao diz o que foi medido.
  nome: texto,
  // Nulo e o "X" da planilha, que quer dizer medida sem tolerancia — nao
  // tolerancia zero, que exigiria o valor exato.
  toleranciaCm: z.number().finite().min(0).nullable(),
  valores: z.record(z.string(), z.number().finite().min(0)),
  // A medida da mesma parte tirada no molde, da aba Imagens e Medidas do Molde. Mora
  // aqui e nao numa lista propria porque e a mesma parte: a planilha repete as
  // onze linhas em duas folhas porque uma folha nao enxerga a outra.
  moldeCm: z.number().finite().min(0).nullable(),
});

// Uma imagem auxiliar, a aba 8 da planilha ("Imagens auxiliares de medidas").
// A planilha poe ali a foto do aviamento ou da textura com uma caixa de texto
// e uma seta apontando o detalhe — que e exatamente a marcacao do croqui.
export const ImagemAuxiliarSchema = z.object({
  // O que a foto mostra ("Aviamento / Textura", na planilha). Fora da tela e
  // do papel desde 28/12/2026 (pedido da casa); fica no dado para nao perder
  // o que ja foi escrito. Opcional: sem campo para escrever, obrigatorio
  // travaria o Salvar de toda ficha com imagem nova.
  titulo: z.string(),
  imagem: imagem.nullable(),
  marcacoes: z.array(MarcacaoSchema),
});

// Um passo da sequencia operacional, a aba 7. A ordem e a posicao na lista e
// nao um campo: numerada, a renumeracao depois de mover um passo teria de
// percorrer a lista inteira de qualquer jeito, e dois passos poderiam alegar
// ser o 5. O numero que aparece na folha e o indice + 1.
export const PassoOperacionalSchema = z.object({
  // Obrigatorio: passo sem operacao nao diz o que fazer.
  operacao: texto,
  // Livre, nao lista fechada: a faccao troca de maquina (reta, overloque,
  // galoneira, travete) e "MANUAL" tambem e resposta valida na planilha.
  maquina: z.string().trim(),
  // Vazio e comum: 8 dos 27 passos da planilha nao trazem instrucao.
  informacao: z.string(),
});

// Aba 3, "Ficha Tecnica": o que a faccao precisa ter em maos para montar a
// peca. Tudo texto de proposito — "x" quer dizer "nao se aplica" na planilha,
// e tamanho e "36", "35 CM" ou "40x60" conforme o aviamento.
export const AviamentoSchema = z.object({
  nome: texto,
  tamanho: z.string(),
  // Codigo do fornecedor. Chega como numero na planilha e nunca e somado:
  // numero aqui so perderia o zero da frente de um codigo como "0574".
  codigo: z.string(),
  quantidade: z.string(),
  // Texto livre: a casa classifica o aviamento do jeito dela ("metal",
  // "fechamento", "etiqueta"), e lista fechada aqui travaria a primeira
  // classe nova.
  classificacao: z.string(),
  // Foto da peca do aviamento, no mesmo cofre do croqui.
  foto: imagem.nullable(),
});

// Tiras/Rolote e Vies tem a mesma ficha de cinco campos na planilha. Um
// schema para os dois, porque sao o mesmo tipo de aviamento feito em casa.
export const TiraSchema = z.object({
  comprimentoLargura: z.string(),
  sentido: z.string(),
  tecido: z.string(),
  aparelho: z.string(),
  quantidade: z.string(),
});

export const tiraVazia = (): Tira => ({
  comprimentoLargura: "",
  sentido: "",
  tecido: "",
  aparelho: "",
  quantidade: "",
});

// Tira sem um campo sequer preenchido: no papel ela e so a faixa do titulo
// sobre cinco rotulos em branco, e some. Os cinco campos sao texto, entao
// "vazia" aqui e literal — nao ha numero nem lista com um vazio proprio.
export function tiraEscrita(t: Tira): boolean {
  return Object.values(t).some((v) => v.trim() !== "");
}

// A agulha por maquina. Nao e derivada das maquinas da aba Operacional de
// proposito: na planilha da peca a lista traz OVERLOQUE, que nenhum passo da
// sequencia usa. Sao duas perguntas diferentes — que maquinas preparar e em
// que maquina cada passo e feito — e uma lista derivada apagaria a primeira.
export const AgulhaSchema = z.object({
  maquina: texto,
  agulha: z.string(),
});

// Linha, fio e ziper por cor. Lista e nao tres campos: a peca da planilha sai
// com duas cores de linha e duas de ziper, uma por cor do tecido.
export const TIPOS_ACABAMENTO = ["linha", "fio", "ziper"] as const;
export const NOME_ACABAMENTO: Record<
  (typeof TIPOS_ACABAMENTO)[number],
  string
> = {
  linha: "Linha",
  fio: "Fio",
  ziper: "Zíper",
};
export const AcabamentoSchema = z.object({
  tipo: z.enum(TIPOS_ACABAMENTO),
  cor: texto,
  fornecedor: z.string(),
  codigoCor: z.string(),
});

/**
 * Marca ou desmarca um nome da lista fixa. Os fixos ficam na ordem da lista,
 * que e a ordem em que a folha se le, e os acrescentados pelo "+" vem depois,
 * na ordem em que entraram.
 */
export function marcarNaLista(fixos: readonly string[], marcados: readonly string[], nome: string, marcado: boolean): string[] {
  return [...fixos.filter((c) => (c === nome ? marcado : marcados.includes(c))), ...marcados.filter((c) => !fixos.includes(c))];
}

// Calcador e gabarito sao o equipamento da fabrica, nao dado da peca: a lista
// e fixa e a ficha guarda so o que esta marcado. Texto livre aqui deixaria a
// mesma sapatilha escrita de tres jeitos em tres fichas.
export const CALCADORES = [
  "Normal",
  "Franzir",
  "Silicone",
  "Zíper",
  "Reb. Largo",
  "Reb. Fino",
  "Viés",
] as const;
export const GABARITOS = [
  "Caseado",
  "Botões",
  "Aselhas",
  "Colchetes",
  "Textura",
  "Pences",
  "Pregas",
] as const;

export const TecidoSchema = z.object({
  nome: texto,
  composicao: texto,
  larguraM: z.number().positive("Largura precisa ser maior que zero"),
  consumoM: z.number().positive("Consumo precisa ser maior que zero"),
});

export const FichaTecnicaSchema = z
  .object({
    marca: texto,
    referencia: texto,
    descricao: texto,
    colecao: texto,
    estilista: texto,
    pilotista: texto,
    time: texto,
    categoria: texto,
    ticketProducao: texto,
    grade: z.array(texto).min(1, "A grade precisa de pelo menos um tamanho"),
    tamanhoPiloto: texto,
    dataPilotagem: z.date().nullable(),
    dataProva: z.date().nullable(),
    // Aba 3. A unica identificacao que se preenche na Ficha Tecnica: as outras
    // nove do cabecalho dela sao da Protótipo, e a Tecnica so mostra.
    dataLiberacao: z.date().nullable(),
    // Quantas vezes a peca voltou para prova e para a pilotista. Contagem, entao
    // inteiro e nunca negativo; zero e "ainda nao voltou". Os tres campos de
    // liberacao tem historico proprio (EventoFicha).
    quantidadeProvas: z.number().int("A quantidade de provas é um número inteiro").min(0, "A quantidade de provas não pode ser negativa"),
    quantidadeRepilotagens: z
      .number()
      .int("A quantidade de repilotagens é um número inteiro")
      .min(0, "A quantidade de repilotagens não pode ser negativa"),
    // A Frente. As Costas tem campo proprio desde 23/12/2026, com a mesma
    // ferramenta de anotar e as marcacoes dela.
    croqui: imagem.nullable(),
    marcacoes: z.array(MarcacaoSchema),
    croquiCostas: imagem.nullable(),
    marcacoesCostas: z.array(MarcacaoSchema),
    // Aba 2. Vazio e valido aqui de proposito: cada aba fecha por conta
    // propria, senao a Protótipo deixaria de poder ser salva ate alguem
    // digitar o molde. Quem decide se a aba 2 esta pronta e completudeDaAba.
    partesMolde: z.array(ParteMoldeSchema),
    molde: imagem.nullable(),
    // Aba 3. Mesma regra: vazio e valido, cada aba fecha sozinha.
    materiasPrimas: z.array(MateriaPrimaSchema),
    // Abas 5 e 6 numa lista so. As duas folhas da planilha medem as mesmas
    // partes — uma na peca costurada, outra no molde — e a coluna "Piloto" da
    // segunda e, linha por linha, a coluna do tamanho piloto da primeira.
    // Duas listas deixariam o nome e o codigo da mesma parte livres para
    // discordar entre as abas.
    medidas: z.array(MedidaPecaSchema),
    // Aba 7. Os dois textos sao da folha inteira, nao do passo: a planilha os
    // poe no cabecalho porque valem para toda a sequencia.
    margemCostura: z.string(),
    observacaoCostura: z.string(),
    passos: z.array(PassoOperacionalSchema),
    // Aba 8. Lista e nao dois campos como croqui e molde: a planilha poe
    // quantas fotos a peca precisar, e nada aqui sabe de antemao quantas sao.
    imagens: z.array(ImagemAuxiliarSchema),
    // Aba 3. Vazio e valido, como nas outras: cada aba fecha sozinha.
    aviamentos: z.array(AviamentoSchema),
    // A lista fixa e o que a tela oferece para marcar; nome fora dela e o
    // calcador ou gabarito que a casa acrescentou pelo "+".
    calcadores: z.array(texto),
    gabaritos: z.array(texto),
    // Lista desde 28/12/2026: uma peca pode levar mais de uma tira ou vies.
    tiras: z.array(TiraSchema),
    vies: z.array(TiraSchema),
    agulhas: z.array(AgulhaSchema),
    acabamentos: z.array(AcabamentoSchema),
    informacoesPeca: z.string(),
    // As cores e tecidos em que a peca sai, ao lado do croqui na planilha.
    // Era foto do cofre; virou documento rico, o mesmo do lote. Nao e
    // validacao, e limpeza, pela mesma razao que la: o documento chega de fora
    // e sai daqui reconstruido a partir da lista fechada de conteudo.ts.
    //
    // O teto de caracteres, esse sim, recusa. A caixa da Combinacao tem
    // tamanho fixo ao lado do croqui, e o que nao couber nela nao sai no
    // papel: cortar calado entregaria a faccao uma ficha sem a metade da
    // combinacao, e e o oposto de "a ficha e contrato".
    combinacao: z
      .unknown()
      .transform((v): Conteudo => limparConteudo(v))
      .refine((c) => textoDoConteudo(c).length <= MAXIMO_COMBINACAO, {
        message: `A combinação comporta ${MAXIMO_COMBINACAO} caracteres — o que passa disso não cabe no quadro ao lado do croqui`,
      }),
    tecidos: z
      .array(TecidoSchema)
      .min(1, "A ficha precisa de pelo menos um tecido"),
    // Pautas em branco, preenchidas a mao na prova. O texto existe no modelo
    // para o dia em que a anotacao virar digital.
    alteracoes: z.array(z.object({ texto: z.string() })),
  })
  // A peca piloto e costurada num tamanho da grade; fora dela a ficha mente.
  .refine((f) => f.grade.includes(f.tamanhoPiloto), {
    message: "O tamanho piloto precisa estar na grade",
    path: ["tamanhoPiloto"],
  })
  // (ficha, numero) e a chave da parte no banco. Sem esta conferencia um
  // numero repetido chegaria la e voltaria como P2002, que nao diz nada a
  // quem digitou — e a Server Action aceita qualquer corpo, nao so a tela.
  .refine(
    (f) =>
      new Set(f.partesMolde.map((p) => p.numero)).size === f.partesMolde.length,
    {
      message: "Cada parte do molde precisa de um número diferente",
      path: ["partesMolde"],
    },
  );

export type Marcacao = z.infer<typeof MarcacaoSchema>;

// Que ferramentas cada folha oferece. O croqui aponta detalhe da peca, entao
// tem seta; a aba Imagens marca o caminho de uma medida sobre a foto, onde a
// ponta nao diz nada e o traco e tudo — e a seta sai do lugar da linha. As
// duas listas vivem aqui e nao no componente porque e o schema que define os
// tipos possiveis, e porque o portao as confere contra ele.
export const FERRAMENTAS_CROQUI = ["quadrado", "seta"] as const satisfies readonly Marcacao["tipo"][];
export const FERRAMENTAS_IMAGENS = ["quadrado", "linha", "rabisco"] as const satisfies readonly Marcacao["tipo"][];
export type Tecido = z.infer<typeof TecidoSchema>;
export type ParteMolde = z.infer<typeof ParteMoldeSchema>;
export type MateriaPrima = z.infer<typeof MateriaPrimaSchema>;
export type MedidaPeca = z.infer<typeof MedidaPecaSchema>;
export type PassoOperacional = z.infer<typeof PassoOperacionalSchema>;
export type ImagemAuxiliar = z.infer<typeof ImagemAuxiliarSchema>;
export type Aviamento = z.infer<typeof AviamentoSchema>;
export type Tira = z.infer<typeof TiraSchema>;
export type Agulha = z.infer<typeof AgulhaSchema>;
export type Acabamento = z.infer<typeof AcabamentoSchema>;
export type FichaTecnica = z.infer<typeof FichaTecnicaSchema>;

// Mover um passo e a operacao central desta aba: a sequencia nasce fora de
// ordem e so faz sentido depois de arrumada. Fora do componente porque e
// logica pura, e so assim o portao a ve.
export function moverPasso(
  passos: readonly PassoOperacional[],
  de: number,
  para: number,
): PassoOperacional[] {
  // Fora da lista nao mexe em nada: e o que acontece ao subir o primeiro ou
  // descer o ultimo, e devolver a lista intacta poupa o botao de saber disso.
  if (
    de === para ||
    de < 0 ||
    para < 0 ||
    de >= passos.length ||
    para >= passos.length
  ) {
    return [...passos];
  }
  const r = [...passos];
  const [passo] = r.splice(de, 1);
  r.splice(para, 0, passo);
  return r;
}

export function tituloAlteracao(indice: number): string {
  return `${indice + 1}ª Alteração`;
}

// Monta uma linha medida nos tres tamanhos da grade do exemplo. So para o
// dado de exemplo abaixo: quinze literais completos seriam quarenta linhas
// dizendo a mesma coisa.
const medidaExemplo = (
  grupo: GrupoMedida,
  codigo: string,
  nome: string,
  toleranciaCm: number | null,
  [t36, t38, t40]: [number, number, number],
  moldeCm: number | null = null,
): MedidaPeca => ({
  grupo,
  codigo,
  nome,
  toleranciaCm,
  valores: { "36": t36, "38": t38, "40": t40 },
  moldeCm,
});

// Dado de exemplo: a propria planilha do usuario. Sai quando houver banco.
export const FICHA_EXEMPLO: FichaTecnica = {
  marca: "OKEY",
  referencia: "2922026",
  descricao: "Vestido Flacon",
  colecao: "1º Dezembro",
  estilista: "Deliane Trajano",
  pilotista: "Adriana",
  time: "Desenvolvimento",
  categoria: "P3",
  ticketProducao: "N2 - 22",
  grade: ["36", "38", "40"],
  tamanhoPiloto: "38",
  dataPilotagem: new Date("2026-07-02T12:00:00Z"),
  dataProva: new Date("2026-07-23T12:00:00Z"),
  dataLiberacao: new Date("2026-08-11T12:00:00Z"),
  quantidadeProvas: 0,
  quantidadeRepilotagens: 0,
  croqui: null,
  marcacoes: [],
  croquiCostas: null,
  marcacoesCostas: [],
  tecidos: [
    {
      nome: "Alfaiataria Fendi",
      composicao: "92% Poliéster 8% Elastano",
      larguraM: 1.44,
      consumoM: 1.68,
    },
    {
      nome: "Tule Delicado",
      composicao: "95% Poliamida 5% Elastano",
      larguraM: 1.54,
      consumoM: 0.3,
    },
  ],
  alteracoes: [{ texto: "" }, { texto: "" }, { texto: "" }],
  // As 25 chamadas do desenho de molde da planilha, na ordem em que o CAD as
  // numerou. A planilha reserva ate 30 linhas; as 5 em branco nao viram dado.
  partesMolde: [
    "BUSTO CENTRAL 4X",
    "BUSTO LATERAL 4X",
    "BUSTO EXTERNO 2X",
    "ALÇA 2X",
    "FRENTE CENTRAL 2X",
    "FRENTE LATERAL 4X",
    "COSTAS LATERAL 4X",
    "COSTAS CENTRAL 4X",
    "TAPETA 1X",
    "PERLON BUSTO CENTRAL 4X",
    "PERLON BUSTO LATERAL 4X",
    "PERLON FRENTE CENTRAL 2X",
    "PERLON FRENTE LATERAL 4X",
    "PERLON COSTAS LATERAL 4X",
    "PERLON COSTAS CENTRAL 4X",
    "PERLON TAPETA 1X",
    "PICK DE ENCAIXE BUSTO FT",
    "PICK DE INDICAÇÃO FRENTE",
    "PICK DE ENCAIXE BUSTO",
    "PICK DO FRANZIDO",
    "PICK DE TRANSPASSE ALÇA",
    "PICK DO MEIO DA ALÇA",
    "PICK DE ENCAIXE COSTAS",
    "PICK DA TAPETA",
    "PICK DO ZIPER",
  ].map((nome, i) => ({ numero: i + 1, nome, circulo: null, seta: null })),
  molde: null,
  // As dez linhas do pre-custo da planilha. FENDI e TULE DELICATO sao os dois
  // tecidos da aba 1, mas com quantidade maior que o consumo (1,83 contra
  // 1,68): o pre-custo ja conta a perda do encaixe. Por isso uma aba nao
  // deriva da outra, e digitar as duas e o certo, nao duplicacao.
  materiasPrimas: [
    { nome: "FENDI", quantidade: 1.83, valor: 24 },
    { nome: "TULE DELICATO", quantidade: 0.45, valor: 12 },
    { nome: "PERLON", quantidade: 1.74, valor: 8 },
    { nome: "ZÍPER COMUM", quantidade: 1, valor: 3 },
    { nome: "ETIQ. + SACO", quantidade: 1, valor: 1.25 },
    { nome: "LINHA", quantidade: 1, valor: 1.5 },
    { nome: "COSTURA", quantidade: 1, valor: 22 },
    { nome: "ATRIBUTOS", quantidade: 1, valor: 1 },
    { nome: "ELASTEX", quantidade: 0.3, valor: 0.03 },
    { nome: "FITILHO", quantidade: 0.7, valor: 1.82 },
  ],
  // As quatro tabelas de medida da planilha, com os numeros do usuario. A
  // coluna "Piloto" da folha Medidas do Molde nao esta aqui de proposito: ela
  // e a coluna TAM 38 desta tabela, linha por linha — foi conferido nas onze
  // linhas — e o portao refaz essa conferencia contra a diferenca da planilha.
  // A tabela de aviamentos vem vazia porque na planilha ela esta vazia: tem
  // cabecalho e nenhuma linha.
  medidas: [
    medidaExemplo(
      "pronta",
      "8",
      "DECOTE DO BUSTO (medir por dentro)",
      0.5,
      [17, 18, 19],
      18.2,
    ),
    medidaExemplo("pronta", "10", "DECOTE COSTAS", 0.5, [20, 21, 22], 21.7),
    medidaExemplo(
      "pronta",
      "95",
      "RECORTE LATERAL DO BUSTO",
      0.5,
      [4.5, 4.5, 4.5],
      4.5,
    ),
    medidaExemplo(
      "pronta",
      "16",
      "LARGURA DO ENTREMEIO",
      null,
      [3.5, 3.5, 3.5],
      4,
    ),
    medidaExemplo("pronta", "37", "LATERAL", 1, [59.5, 59.5, 61], 59.5),
    medidaExemplo(
      "pronta",
      "86",
      "COMPRIMENTO DA ALÇA 1/2",
      0.5,
      [14.5, 15.5, 16.5],
      15.5,
    ),
    medidaExemplo(
      "pronta",
      "62",
      "COMPRIMENTO DO CENTRO COSTAS",
      1,
      [57, 57, 58.5],
      57.4,
    ),
    medidaExemplo("pronta", "80", "ALTURA DO ZÍPER", null, [35, 35, 35], 35),
    medidaExemplo(
      "pronta",
      "107",
      "COMPRIMENTO DA TAPETA",
      null,
      [34, 34, 34],
      34,
    ),
    medidaExemplo(
      "pronta",
      "67",
      "BARRA FRENTE 1/2",
      0.5,
      [24.5, 25.5, 26.5],
      25.3,
    ),
    medidaExemplo(
      "pronta",
      "68",
      "BARRA COSTAS 1/2",
      0.5,
      [23.5, 24.5, 25.5],
      23.8,
    ),
    medidaExemplo("cortada", "", "FITILHO 2 X", null, [35, 35, 35]),
    medidaExemplo("franzido", "", "ALÇA", null, [3, 3, 3]),
    medidaExemplo("franzido", "", "CENTRO DO BUSTO", null, [9.5, 10, 10.5]),
    medidaExemplo("franzido", "", "LATERAL DO BUSTO", null, [12, 12.5, 13]),
  ],
  margemCostura:
    "1 cm (com exceção dos recortes do busto, recortes FT/CT e arco do busto com margem de 0,8 cm. Decote FT/CT com margem de 0,7 cm.)",
  observacaoCostura:
    "O pick superior no busto e tule indicam o encaixe para o entremeio.",
  // Os 27 passos da aba Ficha Operacional da planilha, na ordem em que a
  // peça é costurada. A máquina é "RETA" em 26 deles e "MANUAL" no de medir
  // e cortar os fitilhos.
  passos: [
    ...[
      [
        "Franzir tule do busto",
        "Franzir com elastex entre os picks que indica o franzido. Ver tabela de medidas para os franzidos.",
      ],
      [
        "Franzir alça de tule",
        "Franzir com elastex. Antes de franzir dobrar na indicação. No franzido ajustar o tamanho do elastex puxando, deixar alça com largura de 3 cm pronta.",
      ],
      [
        "Unir recorte do busto, interno e externo",
        "Margem de 0,8 cm. Seguir picks de encaixe",
      ],
      ["Pespontar recortes do busto", "Pesponto de 0,5 cm"],
      [
        "Alinhavar tule franzido no busto externo",
        "Alinhavar todo o contorno do busto. Atenção: o pick superior no busto e tule indicam o encaixe para o entremeio.",
      ],
      ["Unir recortes FT, interno e externo", "Margem de 0,8 cm"],
      ["Unir recortes CT, interno e externo", "Margem de 0,8 cm"],
      ["Pespontar recortes FT/CT", "Pesponto de 0,5 cm"],
      [
        "Alinhavar alça no arco lateral",
        "Alinhavar encaixando no picks do arco lateral, livrando 1 cm da margem de costura do decote.",
      ],
    ].map(([operacao, informacao]) => ({
      operacao,
      maquina: "RETA",
      informacao,
    })),
    {
      operacao: "Medir e cortar fitilhos",
      maquina: "MANUAL",
      informacao: "Medir e cortar com 35 cm",
    },
    ...[
      ["Fixar fitilho", ""],
      [
        "Fechar laterais, interna e externa",
        "No interno, deixar abertura de embutimento no lado direito e etiqueta de composição no lado esquerdo",
      ],
      ["Unir busto no arco do vestido, interno e externo", "Margem de 0,8 cm"],
      [
        "Passar reta de trava no decote FT/CT, interno e externo",
        "Em ambas as partes. Margem de 0,6 cm",
      ],
      ["Unir decote FT/CT", "Margem de 0,7 cm"],
      ["Pespontar decote FT/CT", "Pesponto de 0,5 cm"],
      ["Alinhavar margem de costura do arco do busto, interno e externo", ""],
      [
        "Fixar laterais do decote",
        "Fixar com a altura de 3 cm a partir da lateral",
      ],
      ["Pregar etiqueta", ""],
      [
        "Unir centro CT, interno e externo",
        "Fechar até o pick de altura do zíper",
      ],
      ["Unir barras FT/CT", ""],
      ["Pespontar barras FT/CT", "Pesponto de 0,5 cm"],
      ["Fechar pontas da tapeta", "Margem de 0,5 cm."],
      ["Alinhavar tapeta", ""],
      [
        "Alinhavar tapeta no centro CT",
        "Alinhavar iniciando nos picks de indicação. A tapeta deve ficar pronta com largura de 0,5 cm",
      ],
      ["Pregar zíper", ""],
      ["Fechar abertura de embutimento lateral", ""],
    ].map(([operacao, informacao]) => ({
      operacao,
      maquina: "RETA",
      informacao,
    })),
  ],
  // A planilha traz uma foto auxiliar com legenda. O arquivo nao vem no
  // exemplo, como o croqui e o desenho do molde tambem nao vem: imagem e
  // upload, nao dado de semente.
  imagens: [{ titulo: "Aviamento / Textura", imagem: null, marcacoes: [] }],
  aviamentos: [
    ["Zíper Comum", "36", "574", "1 und"],
    ["Perlon", "x", "177", "2.30cm"],
    ["Fitilho", "35 CM", "628", "2 und"],
    ["Elastex", "X", "1751", "30 cm"],
    ["Etiqueta", "X", "1140", "1 und"],
    ["Etq. Comp.", "X", "204", "1 und"],
    ["Tag", "X", "212", "1 und"],
    ["Saco Plástico", "40x60", "242", "1 und"],
    ["linha", "x", "606", "x"],
  ].map(([nome, tamanho, codigo, quantidade]) => ({
    nome,
    tamanho,
    codigo,
    quantidade,
    classificacao: "",
    foto: null,
  })),
  calcadores: ["Normal", "Zíper", "Reb. Largo"],
  gabaritos: [],
  // A peca da planilha nao leva tira nem vies: as listas ficam vazias.
  tiras: [],
  vies: [],
  agulhas: [
    { maquina: "RETA", agulha: "11 Ponta Bola" },
    { maquina: "OVERLOQUE", agulha: "" },
  ],
  acabamentos: [
    { tipo: "linha", cor: "OFF CETIM", fornecedor: "10", codigoCor: "996" },
    { tipo: "fio", cor: "BEGE", fornecedor: "2540", codigoCor: "121" },
  ],
  informacoesPeca:
    "Engomar busto somente pelo avesso na passa bojo. Antes quebrar decotes e laterais.",
  combinacao: CONTEUDO_VAZIO,
};

// Ficha nova e rascunho: nao passa no schema de proposito, porque rascunho
// incompleto nao pode virar contrato para a faccao.
export const RASCUNHO_VAZIO: FichaTecnica = {
  marca: FICHA_EXEMPLO.marca,
  referencia: "",
  descricao: "",
  colecao: "",
  estilista: "",
  pilotista: "",
  time: "",
  categoria: "",
  ticketProducao: "",
  grade: [],
  tamanhoPiloto: "",
  dataPilotagem: null,
  dataProva: null,
  dataLiberacao: null,
  quantidadeProvas: 0,
  quantidadeRepilotagens: 0,
  croqui: null,
  marcacoes: [],
  croquiCostas: null,
  marcacoesCostas: [],
  tecidos: [],
  alteracoes: [{ texto: "" }, { texto: "" }, { texto: "" }],
  partesMolde: [],
  molde: null,
  materiasPrimas: [],
  medidas: [],
  margemCostura: "",
  observacaoCostura: "",
  passos: [],
  imagens: [],
  aviamentos: [],
  calcadores: [],
  gabaritos: [],
  tiras: [],
  vies: [],
  agulhas: [],
  acabamentos: [],
  informacoesPeca: "",
  combinacao: CONTEUDO_VAZIO,
};

// Rotulo por campo, para a lista de pendencias falar a lingua da ficha em vez
// de devolver o nome da propriedade.
export const ROTULOS: Record<string, string> = {
  marca: "Marca",
  referencia: "Referência",
  descricao: "Descrição",
  colecao: "Coleção",
  estilista: "Estilista",
  pilotista: "Pilotista",
  time: "Time",
  categoria: "Categoria",
  ticketProducao: "Ticket de produção",
  grade: "Grade",
  tamanhoPiloto: "Tam. piloto",
  // As outras duas datas nunca falham, entao nao tem rotulo. Esta tem porque
  // rascunho gravado antes de ela existir chega sem o campo, e a mensagem
  // mostraria a chave crua para quem abre a ficha.
  dataLiberacao: "Data de liberação",
  quantidadeProvas: "Quantidade de provas",
  quantidadeRepilotagens: "Quantidade de repilotagens",
  tecidos: "Tecidos",
  partesMolde: "Partes do molde",
  molde: "Desenho do molde",
  materiasPrimas: "Matérias-primas",
  medidas: "Medidas",
  passos: "Sequência operacional",
  imagens: "Imagens auxiliares",
  aviamentos: "Aviamentos",
  calcadores: "Calçadores",
  gabaritos: "Gabaritos",
  tiras: "Tiras/Rolotê",
  vies: "Viés",
  agulhas: "Agulha por máquina",
  acabamentos: "Linha, fio e zíper",
  informacoesPeca: "Cuidados com a peça",
  combinacao: "Combinação",
};

// "36/38/40", "36 / 38 / 40" e "36,38,40" dao a mesma grade: quem digita vem
// da planilha e cada um separa de um jeito.
export function interpretarGrade(texto: string): string[] {
  return texto
    .split(/[/,;]/)
    .map((t) => t.trim())
    .filter((t) => t !== "");
}

// Numero em pt-BR entra com virgula — metragem, quantidade, preco. Sem isto,
// "1,44" vira NaN e o consumo do lote sai zerado.
export function interpretarDecimal(texto: string): number {
  // Le de volta o que a propria folha escreveu no campo: ao sair do campo o
  // valor volta com unidade ("R$ 8,00", "17,5 cm"), e sem tirar a unidade a
  // proxima leitura zeraria o que ja estava certo.
  const limpo = texto.replace(/[^\d,.-]/g, "");
  // Com virgula, o ponto e separador de milhar: "1.079,90" e mil e setenta e
  // nove reais e noventa. Sem virgula, o ponto e a propria casa decimal.
  const normal = limpo.includes(",") ? limpo.replace(/\./g, "").replace(",", ".") : limpo;
  const n = Number(normal);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

export const tecidoVazio = (): Tecido => ({
  nome: "",
  composicao: "",
  larguraM: 0,
  consumoM: 0,
});

export type AlvoChamada = "circulo" | "seta";
export type SelecaoChamada = { numero: number; alvo: AlvoChamada } | null;

export type EstadoChamadas = {
  partes: readonly ParteMolde[];
  selecao: SelecaoChamada;
  colocando: boolean;
};

// O que um clique no espaco vazio do desenho faz, dado o estado atual. Pura e
// fora do componente porque sao quatro regras que se contradizem com
// facilidade, e o portao precisa exercita-las sem navegador.
export function cliqueNoDesenho(
  estado: EstadoChamadas,
  ponto: { x: number; y: number },
): EstadoChamadas {
  if (estado.colocando) {
    const numero = Math.max(0, ...estado.partes.map((p) => p.numero)) + 1;
    return {
      partes: [
        ...estado.partes,
        { numero, nome: "", circulo: ponto, seta: null },
      ],
      // Nasce selecionado e sem seta: o proximo clique no vazio ja e a ponta
      // dela, sem botao nenhum no meio.
      selecao: { numero, alvo: "circulo" },
      colocando: false,
    };
  }
  // Circulo selecionado e ainda sem seta — tanto o que acabou de nascer
  // quanto um antigo que teve a seta apagada e foi clicado de novo.
  const aguardando =
    estado.selecao?.alvo === "circulo"
      ? estado.partes.find((p) => p.numero === estado.selecao!.numero)
      : undefined;
  if (aguardando?.circulo != null && aguardando.seta === null) {
    return {
      partes: estado.partes.map((p) =>
        p.numero === aguardando.numero ? { ...p, seta: ponto } : p,
      ),
      selecao: null,
      colocando: false,
    };
  }
  // Parte que ja tem seta nao a move sozinha: clique no vazio perto dela seria
  // arrastar a seta sem querer. Para mudar, apaga e refaz.
  return { partes: estado.partes, selecao: null, colocando: false };
}

// Itens vazios das outras listas. Servem de molde para completar rascunho
// gravado por uma versao anterior: a mescla de topo nao alcanca dentro de um
// array, e item sem os campos novos derruba a tela do mesmo jeito.
export const PARTE_MOLDE_VAZIA: ParteMolde = {
  numero: 0,
  nome: "",
  circulo: null,
  seta: null,
};
export const MATERIA_PRIMA_VAZIA: MateriaPrima = {
  nome: "",
  quantidade: 0,
  valor: 0,
};
export const PASSO_VAZIO: PassoOperacional = {
  operacao: "",
  maquina: "",
  informacao: "",
};
export const AVIAMENTO_VAZIO: Aviamento = {
  nome: "",
  tamanho: "",
  codigo: "",
  quantidade: "",
  classificacao: "",
  foto: null,
};
export const AGULHA_VAZIA: Agulha = { maquina: "", agulha: "" };
export const acabamentoVazio = (tipo: Acabamento["tipo"]): Acabamento => ({
  tipo,
  cor: "",
  fornecedor: "",
  codigoCor: "",
});

// Funcao e nao constante, pela mesma razao de medidaVazia: marcacoes e lista,
// e uma constante compartilhada daria a mesma lista a toda imagem nova —
// anotar uma escreveria na outra.
export const imagemAuxiliarVazia = (): ImagemAuxiliar => ({
  titulo: "",
  imagem: null,
  marcacoes: [],
});

// Funcao e nao constante, ao contrario das duas de cima: `valores` e objeto, e
// uma constante compartilhada daria o mesmo mapa a toda linha nova — digitar a
// medida de uma escreveria na outra. O grupo padrao serve ao reviver, que
// completa linha gravada antes do campo existir.
export const medidaVazia = (): MedidaPeca => ({
  grupo: "pronta",
  codigo: "",
  nome: "",
  toleranciaCm: null,
  valores: {},
  moldeCm: null,
});

// Linha que ninguem tocou. `tipo` e `grupo` dizem em que tabela a linha mora,
// nao o que se escreveu nela: a linha pronta ja nasce com eles.
export function emBranco(v: unknown): boolean {
  if (v === null || v === undefined || v === 0 || v === false) return true;
  if (typeof v === "string") return v.trim() === "";
  if (Array.isArray(v)) return v.every(emBranco);
  if (typeof v === "object") {
    return Object.entries(v).every(([k, x]) => k === "tipo" || k === "grupo" || emBranco(x));
  }
  return false;
}

/**
 * A tela mostra sempre uma linha pronta para preencher em cada lista com
 * "+ Adicionar". A lista gravada continua vazia: a linha existe so no
 * rascunho, e `semLinhasVazias` a tira antes de validar, gravar ou contar.
 */
export function comLinhasProntas(f: FichaTecnica): FichaTecnica {
  const pronta = <T,>(lista: T[], vazia: () => T) => (lista.length === 0 ? [vazia()] : lista);
  const faltaGrupo = GRUPOS_MEDIDA.filter((g) => !f.medidas.some((m) => m.grupo === g));
  const faltaTipo = TIPOS_ACABAMENTO.filter((t) => !f.acabamentos.some((a) => a.tipo === t));
  return {
    ...f,
    tecidos: pronta(f.tecidos, tecidoVazio),
    materiasPrimas: pronta(f.materiasPrimas, () => ({ ...MATERIA_PRIMA_VAZIA })),
    passos: pronta(f.passos, () => ({ ...PASSO_VAZIO })),
    imagens: pronta(f.imagens, imagemAuxiliarVazia),
    aviamentos: pronta(f.aviamentos, () => ({ ...AVIAMENTO_VAZIO })),
    agulhas: pronta(f.agulhas, () => ({ ...AGULHA_VAZIA })),
    acabamentos: [...f.acabamentos, ...faltaTipo.map(acabamentoVazio)],
    medidas: [...f.medidas, ...faltaGrupo.map((grupo) => ({ ...medidaVazia(), grupo }))],
    tiras: pronta(f.tiras, tiraVazia),
    vies: pronta(f.vies, tiraVazia),
  };
}

/** Os campos de liberacao que tem historico, na ordem em que o cabecalho os mostra. */
export const CAMPOS_COM_HISTORICO = ["dataLiberacao", "quantidadeProvas", "quantidadeRepilotagens"] as const;

/**
 * O que mudou nos campos de liberacao entre a ficha gravada e a que chega, ja
 * escrito como a tela mostra. Ficha nova compara com a vazia: a data e as
 * contagens com que ela nasce tambem entram no historico.
 */
export function mudancasDeLiberacao(antes: FichaTecnica | null, depois: FichaTecnica): { campo: string; de: string; para: string }[] {
  const texto = (f: FichaTecnica | null, campo: (typeof CAMPOS_COM_HISTORICO)[number]) => {
    if (f === null) return campo === "dataLiberacao" ? "" : "0";
    const v = f[campo];
    // Sem data e texto vazio, e nao o traco da tela: ficha nova sem data nao muda nada.
    return v === null ? "" : v instanceof Date ? formatarData(v) : String(v);
  };
  return CAMPOS_COM_HISTORICO.map((campo) => ({ campo, de: texto(antes, campo), para: texto(depois, campo) })).filter(
    (m) => m.de !== m.para,
  );
}

/** O avesso de comLinhasProntas: linha inteira em branco nao e dado da ficha. */
export function semLinhasVazias(f: FichaTecnica): FichaTecnica {
  // O servidor passa aqui o corpo cru da Server Action, antes do schema: o que
  // nao tem forma de ficha segue intacto para ele recusar.
  if (typeof f !== "object" || f === null) return f;
  const cheias = <T,>(lista: T[]) => (Array.isArray(lista) ? lista.filter((x) => !emBranco(x)) : lista);
  return {
    ...f,
    tecidos: cheias(f.tecidos),
    materiasPrimas: cheias(f.materiasPrimas),
    passos: cheias(f.passos),
    imagens: cheias(f.imagens),
    aviamentos: cheias(f.aviamentos),
    agulhas: cheias(f.agulhas),
    acabamentos: cheias(f.acabamentos),
    medidas: cheias(f.medidas),
    tiras: cheias(f.tiras),
    vies: cheias(f.vies),
    // O nome acrescentado pelo "+" e ainda nao escrito.
    calcadores: cheias(f.calcadores),
    gabaritos: cheias(f.gabaritos),
  };
}

// Dois tecidos por folha, e os que sobram vao para a proxima. Espremer um
// terceiro na mesma folha encolhia o croqui e as alteracoes para todo mundo,
// inclusive para a ficha de dois tecidos, que e a maioria.
export const TECIDOS_POR_FOLHA = 2;

// Quatorze aviamentos por folha, medidos: com quinze a Ficha Tecnica passa de
// 19,8cm e vaza para uma segunda pagina sem cabecalho — pagina que a faccao
// recebe sem saber de que peca e. Do decimo quinto em diante eles vao para uma
// continuacao propria, identificada, como a Base faz com o terceiro tecido.
export const AVIAMENTOS_POR_FOLHA = 14;

// Corta uma lista em folhas. Serve tecido e aviamento: a conta e a mesma, o
// que muda e quantos cabem.
export function emFolhas<T>(
  itens: readonly T[],
  porFolha = TECIDOS_POR_FOLHA,
): readonly (readonly T[])[] {
  // Ficha sem tecido ainda precisa de uma folha, senao a secao Base some.
  if (itens.length === 0) return [[]];
  const folhas: T[][] = [];
  for (let i = 0; i < itens.length; i += porFolha)
    folhas.push(itens.slice(i, i + porFolha));
  return folhas;
}

// Abre com um tecido so: a maioria das pecas usa um, e o "+" na Base cuida do
// resto. Dois campos em branco por padrao viram duas pendencias falsas.
// Marca e referencia vem da pasta: a marca e dela, e a referencia e a proxima
// livre do pool do ano. Os dois continuam editaveis na folha — corrigir a
// referencia de uma ficha nova e trocar de numero, nao criar uma segunda.
export function rascunhoDaPasta(
  marca: Marca,
  referencia: string,
): FichaTecnica {
  return {
    ...RASCUNHO_VAZIO,
    marca: marca.nome,
    referencia,
    tecidos: [tecidoVazio()],
  };
}

export type ModoArraste = "mover" | "tamanho" | "p1" | "p2" | "desenhar";

const limita = (v: number, min: number, max: number) =>
  Math.min(max, Math.max(min, v));

// Arrastar com o mouse e mover pelo teclado usam esta mesma conta, e ela
// prende a marcacao dentro da caixa do croqui: solta, a anotacao sai do papel.
export function moverMarcacao(
  m: Marcacao,
  modo: ModoArraste,
  dx: number,
  dy: number,
): Marcacao {
  if (m.tipo === "quadrado") {
    // Desenhando: dx/dy podem ser negativos e o retangulo nasce do canto
    // oposto, como no PowerPoint, em vez de so crescer para a direita.
    if (modo === "desenhar") {
      const x1 = limita(m.x + Math.min(0, dx), 0, 100);
      const x2 = limita(m.x + Math.max(0, dx), 0, 100);
      const y1 = limita(m.y + Math.min(0, dy), 0, 100);
      const y2 = limita(m.y + Math.max(0, dy), 0, 100);
      return { ...m, x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
    }
    if (modo === "tamanho")
      return {
        ...m,
        w: limita(m.w + dx, 3, 100 - m.x),
        h: limita(m.h + dy, 3, 100 - m.y),
      };
    return {
      ...m,
      x: limita(m.x + dx, 0, 100 - m.w),
      y: limita(m.y + dy, 0, 100 - m.h),
    };
  }
  // O rabisco so anda inteiro: nao tem canto para redimensionar nem ponta para
  // puxar, e desenha-lo e acrescentar ponto (pontoNoRabisco), nao arrastar. O
  // limite e o ponto que chega na borda primeiro, como na seta.
  if (m.tipo === "rabisco") {
    const xs = m.pontos.map((p) => p.x);
    const ys = m.pontos.map((p) => p.y);
    const lx = limita(dx, -Math.min(...xs), 100 - Math.max(...xs));
    const ly = limita(dy, -Math.min(...ys), 100 - Math.max(...ys));
    return { ...m, pontos: m.pontos.map((p) => ({ x: p.x + lx, y: p.y + ly })) };
  }
  if (modo === "p1")
    return { ...m, x: limita(m.x + dx, 0, 100), y: limita(m.y + dy, 0, 100) };
  // Desenhar uma seta e arrastar a ponta dela a partir do ponto de origem.
  if (modo === "p2" || modo === "desenhar") {
    return {
      ...m,
      x2: limita(m.x2 + dx, 0, 100),
      y2: limita(m.y2 + dy, 0, 100),
    };
  }
  // A seta inteira anda junto: o limite e o ponto que chega na borda primeiro.
  const lx = limita(dx, -Math.min(m.x, m.x2), 100 - Math.max(m.x, m.x2));
  const ly = limita(dy, -Math.min(m.y, m.y2), 100 - Math.max(m.y, m.y2));
  return { ...m, x: m.x + lx, y: m.y + ly, x2: m.x2 + lx, y2: m.y2 + ly };
}

// seta: null entra aqui tambem para o rascunho antigo reviver com o campo. Na
// marcacao do tipo seta ele sobra, e o zod o descarta na validacao.
export const MARCACAO_PADRAO = {
  texto: "",
  cor: "vermelho",
  tamanho: "m",
  seta: null,
} as const;

// A caixa do croqui reserva um retangulo fixo na folha (.croqui-caixa, no
// globals.css) e a moldura do desenho encolhe dentro dele ate ficar na
// proporcao da imagem. O portao impressao confere que este numero e o mesmo do
// CSS: a marcacao e gravada em % da moldura, e as duas medidas discordando
// poriam a anotacao fora do lugar no papel.
export const PROPORCAO_CAIXA = 209 / 135;
// A caixa em pe da Frente e das Costas (23/12/2026): metade do quadro deitado,
// para as duas, lado a lado, ocuparem no papel exatamente o quadro de antes.
export const PROPORCAO_RETRATO = PROPORCAO_CAIXA / 2;

// O encaixe que o object-contain da imagem ja fazia, agora em numero, para a
// borda e a camada de marcacao acompanharem o desenho em vez da caixa: quanto
// da caixa a moldura ocupa, em %. Croqui quase quadrado encolhe na largura,
// croqui deitado na altura, e nenhum dos dois passa de 100% — crescer alem da
// caixa esticaria a secao e empurraria a Base para a segunda folha.
export function molduraDoDesenho(
  proporcao: number,
  caixa: number = PROPORCAO_CAIXA,
): { largura: number; altura: number } {
  if (!Number.isFinite(proporcao) || proporcao <= 0) return { largura: 100, altura: 100 };
  return proporcao < caixa
    ? { largura: (proporcao / caixa) * 100, altura: 100 }
    : { largura: 100, altura: (caixa / proporcao) * 100 };
}

// Nasce sem tamanho no ponto onde a pessoa comecou a arrastar: quem escolhe
// onde e quao grande e ela, nao o sistema.
export function marcacaoEm(
  tipo: Marcacao["tipo"],
  x: number,
  y: number,
): Marcacao {
  if (tipo === "quadrado") return { tipo, ...MARCACAO_PADRAO, x, y, w: 0, h: 0 };
  // Nasce com o mesmo ponto duas vezes: o traco de um ponto so nao existe, e o
  // schema pede dois. O segundo e substituido assim que o ponteiro anda.
  if (tipo === "rabisco") return { tipo, ...MARCACAO_PADRAO, pontos: [{ x, y }, { x, y }] };
  return { tipo, ...MARCACAO_PADRAO, x, y, x2: x, y2: y };
}

/**
 * O caminho que o rabisco desenha, com uma leve correcao do traco (28/12/2026):
 * cada ponto do meio vira a media dele com os vizinhos (1-2-1), o que tira o
 * tremido da mao sem desviar o desenho, e as quinas entre pontos viram curvas
 * (quadraticas pelos pontos medios). As pontas ficam exatas: a do fim segue o
 * ponteiro enquanto se desenha. So o desenho e corrigido; o dado gravado e o
 * caminho andado, entao o traco antigo tambem sai liso, na tela e no papel.
 */
export function caminhoSuave(pontos: readonly { x: number; y: number }[]): string {
  const n = pontos.length;
  const p = pontos.map((q, i) =>
    i === 0 || i === n - 1
      ? q
      : { x: (pontos[i - 1].x + 2 * q.x + pontos[i + 1].x) / 4, y: (pontos[i - 1].y + 2 * q.y + pontos[i + 1].y) / 4 },
  );
  const f = (v: number) => Number(v.toFixed(2));
  let d = `M${f(p[0].x)} ${f(p[0].y)}`;
  for (let i = 1; i < n - 1; i++) {
    d += ` Q${f(p[i].x)} ${f(p[i].y)} ${f((p[i].x + p[i + 1].x) / 2)} ${f((p[i].y + p[i + 1].y) / 2)}`;
  }
  return `${d} L${f(p[n - 1].x)} ${f(p[n - 1].y)}`;
}

/**
 * Acrescenta um ponto ao rabisco, se ele estiver longe o bastante do ultimo.
 *
 * O traco livre e o unico que nao se recalcula a partir do inicio mais um
 * deslocamento: ele e a lista do caminho, e cada quadro so acrescenta. Por
 * isso ele nao passa por `moverMarcacao` enquanto esta sendo desenhado.
 */
export function pontoNoRabisco(m: Marcacao, x: number, y: number): Marcacao {
  if (m.tipo !== "rabisco") return m;
  const px = limita(x, 0, 100);
  const py = limita(y, 0, 100);
  const ultimo = m.pontos[m.pontos.length - 1];
  // O segundo ponto do nascimento e uma copia do primeiro: ele e trocado, e
  // nao somado, senao todo rabisco carregaria um ponto morto na origem.
  if (m.pontos.length === 2 && m.pontos[0].x === ultimo.x && m.pontos[0].y === ultimo.y) {
    return { ...m, pontos: [m.pontos[0], { x: px, y: py }] };
  }
  if (m.pontos.length >= TETO_PONTOS_RABISCO) return m;
  if (Math.hypot(px - ultimo.x, py - ultimo.y) < DISTANCIA_MINIMA_RABISCO) return m;
  return { ...m, pontos: [...m.pontos, { x: px, y: py }] };
}

// De onde a seta do quadrado sai: o ponto da borda mais perto do alvo. Com o
// alvo abaixo, sai pela borda de baixo na altura dele; a direita, pela lateral
// direita; na diagonal, pelo canto. E a projecao do alvo presa aos limites do
// retangulo, que e a mesma conta de "qual ponto deste retangulo esta mais
// perto daquele". Sair sempre do centro deixaria o traco cruzando a propria
// anotacao, que e o que se quer evitar.
export function saidaDaSeta(
  q: { x: number; y: number; w: number; h: number },
  alvo: { x: number; y: number },
) {
  // min/max e nao x..x+w: a largura e negativa quando o quadrado foi
  // arrastado da direita para a esquerda.
  const presa = (valor: number, a: number, b: number) =>
    Math.min(Math.max(valor, Math.min(a, b)), Math.max(a, b));
  return { x: presa(alvo.x, q.x, q.x + q.w), y: presa(alvo.y, q.y, q.y + q.h) };
}

// Clique sem arrastar: forma de tamanho zero nao e anotacao, e lixo invisivel
// que ninguem consegue selecionar depois para apagar.
export function marcacaoDegenerada(m: Marcacao): boolean {
  if (m.tipo === "quadrado") return m.w < 2 || m.h < 2;
  // Rabisco: o que conta e o caminho andado, nao a distancia entre as pontas —
  // um traco circular comeca e termina no mesmo lugar e e anotacao legitima.
  if (m.tipo === "rabisco") {
    const andado = m.pontos.reduce(
      (soma, p, i) => (i === 0 ? 0 : soma + Math.hypot(p.x - m.pontos[i - 1].x, p.y - m.pontos[i - 1].y)),
      0,
    );
    return andado < 2;
  }
  return Math.hypot(m.x2 - m.x, m.y2 - m.y) < 2;
}

// As abas da ficha, na ordem da planilha. Esta lista alimenta o seletor de
// abas e o dialogo de impressao: aba nova entra aqui, nao nos componentes.
// A ordem vale para a tela e para o papel: os blocos de ficha-prototipo.tsx
// saem na mesma sequencia, e o portao abas confere que as duas nao se soltem.
export const ABAS_FICHA = [
  { id: "prototipo", nome: "Ficha de Protótipo" },
  { id: "pre-custo", nome: "Pré Custo" },
  { id: "tecnica", nome: "Ficha Técnica" },
  { id: "operacional", nome: "Ficha Operacional" },
  { id: "descritivo-molde", nome: "Descritivo do Molde" },
  // Uma aba so desde 29/12/2026: a tabela do molde se le ao lado da foto.
  { id: "imagens", nome: "Imagens e Medidas do Molde" },
  { id: "medidas", nome: "Medidas" },
] as const;
export type AbaFicha = (typeof ABAS_FICHA)[number]["id"];

export type Completude = "vazia" | "parcial" | "completa";

// ---------------------------------------------------------------------------
// Quem edita o que.
//
// A permissao por aba sempre escondeu; agora ela tambem protege. Ver a aba
// que nao se tem nao e problema — a ficha inteira desce para o navegador e
// isso foi decidido assim. Grava-la e: a Server Action e endpoint publico, e
// aceita a ficha inteira de quem so alcanca uma aba.
//
// A regra e uma so: o que vem de uma aba que a pessoa nao tem e descartado, e
// o que esta gravado fica. Descartar e nao recusar porque a tela manda a
// ficha inteira de volta a cada Salvar, inclusive os campos que ela nem
// desenhou — recusar faria toda gravacao legitima falhar.
// ---------------------------------------------------------------------------

/**
 * O dono de cada campo da ficha. Alguns tem mais de um: o croqui, Frente e
 * Costas, se troca na aba 1 e na Ficha Tecnica (e a mesma imagem, e duas
 * discordariam), e
 * `medidas` e lista unica das abas Medidas e Imagens e Medidas do Molde — essa
 * tem regra propria logo abaixo.
 *
 * O portao exige que todo campo do schema apareca aqui: campo novo sem aba
 * reprova, em vez de nascer gravavel por qualquer um em silencio.
 */
export const CAMPOS_POR_ABA: Record<keyof FichaTecnica, readonly AbaFicha[]> = {
  marca: ["prototipo"],
  referencia: ["prototipo"],
  descricao: ["prototipo"],
  colecao: ["prototipo"],
  estilista: ["prototipo"],
  pilotista: ["prototipo"],
  time: ["prototipo"],
  categoria: ["prototipo"],
  ticketProducao: ["prototipo"],
  grade: ["prototipo"],
  tamanhoPiloto: ["prototipo"],
  dataPilotagem: ["prototipo"],
  dataProva: ["prototipo"],
  // As contagens sao da Protótipo desde 28/12/2026; a data e das duas: nasceu
  // na Ficha Tecnica, que continua a preenche-la, e a Protótipo tambem edita.
  dataLiberacao: ["prototipo", "tecnica"],
  quantidadeProvas: ["prototipo"],
  quantidadeRepilotagens: ["prototipo"],
  croqui: ["prototipo", "tecnica"],
  marcacoes: ["prototipo"],
  croquiCostas: ["prototipo", "tecnica"],
  marcacoesCostas: ["prototipo"],
  tecidos: ["prototipo"],
  alteracoes: ["prototipo"],
  materiasPrimas: ["pre-custo"],
  aviamentos: ["tecnica"],
  calcadores: ["tecnica"],
  gabaritos: ["tecnica"],
  tiras: ["tecnica"],
  vies: ["tecnica"],
  agulhas: ["tecnica"],
  acabamentos: ["tecnica"],
  informacoesPeca: ["tecnica"],
  combinacao: ["tecnica"],
  margemCostura: ["operacional"],
  observacaoCostura: ["operacional"],
  passos: ["operacional"],
  partesMolde: ["descritivo-molde"],
  molde: ["descritivo-molde"],
  imagens: ["imagens"],
  // So a aba Medidas mexe na lista. Quem tem Imagens e Medidas do Molde mexe no
  // `moldeCm` de cada linha, e em mais nada — ver `fundirMedidas`.
  medidas: ["medidas"],
};

/**
 * As medidas sao uma lista so para duas abas: a peca pronta (`valores`) e a
 * mesma parte no molde (`moldeCm`). Duas listas deixariam o nome e o codigo
 * da mesma parte livres para discordar, entao a divisao e por campo.
 *
 * Quem tem Imagens e Medidas do Molde e nao tem Medidas acerta o `moldeCm` das linhas
 * que existem, e nada mais: nao acrescenta linha, nao tira, nao renomeia e
 * nao mexe no que foi medido na peca.
 */
function fundirMedidas(
  gravadas: readonly MedidaPeca[],
  enviadas: readonly MedidaPeca[],
  abas: readonly AbaFicha[],
): readonly MedidaPeca[] {
  if (abas.includes("medidas")) return enviadas;
  if (!abas.includes("imagens")) return gravadas;
  return gravadas.map((g, i) => {
    // Casa pela posicao, que e a chave da linha no banco (ficha, ordem). Lista
    // de outro tamanho e sinal de que a pessoa mexeu no que nao podia: ai vale
    // o que esta gravado.
    const e = enviadas.length === gravadas.length ? enviadas[i] : undefined;
    return e === undefined ? g : { ...g, moldeCm: e.moldeCm };
  });
}

/**
 * A ficha que vai para o banco: o que a pessoa mandou nas abas que alcanca, e
 * o que ja estava gravado em todas as outras.
 *
 * Ficha nova (`gravada` null) passa inteira. Esta regra existe para impedir
 * que alguem SOBRESCREVA o trabalho de uma aba que nao alcanca, e numa
 * criacao nao ha trabalho de ninguem para destruir. Aplicada tambem ali, ela
 * barrava quem nao tem a aba 1: a referencia e a marca vem prontas da pasta,
 * nascem naquela aba, e sem elas a ficha nova nao passa no schema — a pessoa
 * recebia doze erros sobre campos que a tela nunca lhe mostrou.
 *
 * O troco: uma chamada forjada pode semear, na criacao, uma aba que a pessoa
 * nao podera editar depois. Nada se perde — ela e a autora.
 */
export function fundirPorAba(
  gravada: FichaTecnica | null,
  enviada: FichaTecnica,
  abas: readonly AbaFicha[],
): FichaTecnica {
  if (gravada === null) return enviada;
  const base = gravada;
  const saida = { ...base } as Record<string, unknown>;
  for (const [campo, donos] of Object.entries(CAMPOS_POR_ABA) as [keyof FichaTecnica, readonly AbaFicha[]][]) {
    if (donos.some((a) => abas.includes(a))) saida[campo] = enviada[campo];
  }
  saida.medidas = fundirMedidas(base.medidas, enviada.medidas, abas);
  return saida as unknown as FichaTecnica;
}

// Lista explicita em vez de comparar a ficha com RASCUNHO_VAZIO: JSON.stringify
// depende da ordem das chaves, e daBase monta a ficha noutra ordem que o
// literal deste arquivo — a comparacao daria "tocada" numa ficha intacta.
// marca e referencia ficam de fora: as duas ja vem preenchidas da pasta
// quando a ficha nasce — a marca e dela, a referencia e a proxima livre do
// ano — e conta-las como preenchimento deixaria toda ficha nova em amarelo.
function prototipoTocado(f: FichaTecnica): boolean {
  return (
    [
      f.descricao,
      f.colecao,
      f.estilista,
      f.pilotista,
      f.time,
      f.categoria,
      f.ticketProducao,
      f.tamanhoPiloto,
    ].some((t) => t.trim() !== "") ||
    f.grade.length > 0 ||
    f.tecidos.length > 0 ||
    f.croqui !== null ||
    f.dataPilotagem !== null ||
    f.dataProva !== null ||
    f.alteracoes.some((a) => a.texto.trim() !== "")
  );
}

// A cor da aba. Verde e o schema da aba passando, nao "todo campo tem alguma
// coisa": a aba so fecha quando vira contrato para a faccao. Vazia e nada
// digitado, para a ficha recem-criada nao abrir com oito avisos de uma vez.
// switch e nao if: com a aba 3 isto para de compilar ate alguem dizer como ela
// conta, que e exatamente a hora de decidir.
// A folha tecnica tem oito blocos e a maioria sai em branco numa peca simples:
// a peca da planilha nao leva tira, vies nem gabarito. Por isso "tocada" olha
// tudo — quem marcou so um calcador mexeu na aba — e "completa" cobra as tres
// listas que a faccao usa para montar o posto.
function tiraTocada(t: Tira): boolean {
  return Object.values(t).some((v) => v !== "");
}

/**
 * A Combinacao tem algo escrito.
 *
 * Nao basta comparar com o documento vazio: o editor deixa um paragrafo sem
 * texto assim que recebe o cursor, e esse documento nao e igual a
 * CONTEUDO_VAZIO nem tem nada dentro. A primeira linha escrita ja responde
 * isso — e conta a imagem como linha, entao Combinacao so com foto tambem e
 * preenchida. No papel e ela que decide se a Combinacao sai e se o croqui
 * ocupa a folha inteira.
 */
export function combinacaoEscrita(f: FichaTecnica): boolean {
  return primeiraLinhaDoConteudo(f.combinacao) !== "";
}

function tecnicaTocada(f: FichaTecnica): boolean {
  return (
    f.aviamentos.length > 0 ||
    f.agulhas.length > 0 ||
    f.acabamentos.length > 0 ||
    f.calcadores.length > 0 ||
    f.gabaritos.length > 0 ||
    f.informacoesPeca !== "" ||
    combinacaoEscrita(f) ||
    f.tiras.some(tiraTocada) ||
    f.vies.some(tiraTocada)
  );
}

export function completudeDaAba(aba: AbaFicha, ficha: FichaTecnica): Completude {
  // A linha pronta da tela nao e trabalho feito: aba so com ela segue vazia.
  const f = semLinhasVazias(ficha);
  switch (aba) {
    case "prototipo":
      if (pendencias(f).length === 0) return "completa";
      return prototipoTocado(f) ? "parcial" : "vazia";
    case "pre-custo":
      // Listado sem preco e o meio do caminho de verdade deste trabalho: os
      // materiais entram todos de uma vez e as cotacoes chegam uma a uma.
      if (f.materiasPrimas.length === 0) return "vazia";
      return f.materiasPrimas.every((m) => m.quantidade > 0 && m.valor > 0)
        ? "completa"
        : "parcial";
    case "tecnica":
      if (!tecnicaTocada(f)) return "vazia";
      // Codigo e quantidade sao o que a compra usa; a agulha, o que o posto
      // usa; a cor, o que a costura usa. Tamanho fica de fora: na planilha
      // ele e "x" na maioria dos aviamentos, que quer dizer tamanho unico.
      return f.aviamentos.length > 0 &&
        f.aviamentos.every((a) => a.codigo !== "" && a.quantidade !== "") &&
        f.agulhas.length > 0 &&
        f.agulhas.every((a) => a.agulha !== "") &&
        f.acabamentos.length > 0 &&
        f.acabamentos.every((a) => a.cor !== "")
        ? "completa"
        : "parcial";
    case "descritivo-molde": {
      // A legenda sem o desenho nao diz a que recorte cada numero se refere, e
      // o desenho sem a legenda tem chamadas sem nome: so os dois juntos fecham.
      const temPartes = f.partesMolde.length > 0;
      if (temPartes && f.molde !== null) return "completa";
      return temPartes || f.molde !== null ? "parcial" : "vazia";
    }
    case "medidas":
      // Verde e toda linha medida em todo tamanho da grade: medida que falta
      // num tamanho e a peca daquele tamanho sem conferencia na prova.
      // A grade vazia nao fecha a aba — sem tamanho nenhum, "medida em todos
      // os tamanhos" seria verdade sem haver uma medida sequer.
      if (f.medidas.length === 0) return "vazia";
      return f.grade.length > 0 &&
        f.medidas.every((m) => f.grade.every((t) => (m.valores[t] ?? 0) > 0))
        ? "completa"
        : "parcial";
    case "operacional":
      // Maquina e o que falta com mais frequencia: a operacao vem da cabeca de
      // quem modela e a maquina, do chao da fabrica. Sem ela a faccao nao sabe
      // em que posto o passo e feito, que e para o que a folha serve.
      // Informacao fica de fora: 8 dos 27 passos da planilha nao tem uma, e
      // exigi-la deixaria a aba amarela para sempre.
      if (f.passos.length === 0) return "vazia";
      return f.passos.every((p) => p.operacao !== "" && p.maquina !== "")
        ? "completa"
        : "parcial";
    case "imagens": {
      // Duas metades, a foto e a tabela: so as duas juntas fecham a aba.
      const fotos = completudeDasImagens(f);
      return fotos === completudeDoMolde(f) ? fotos : "parcial";
    }
  }
}

function completudeDasImagens(f: FichaTecnica): Completude {
  // Basta o arquivo: a legenda saiu da tela em 28/12/2026 (pedido da casa), e
  // exigi-la deixaria a aba amarela para sempre. Marcacao fica de fora — ha
  // foto que se explica sozinha.
  if (f.imagens.length === 0) return "vazia";
  return f.imagens.every((i) => i.imagem !== null) ? "completa" : "parcial";
}

/** Exportada porque a folha so imprime a tabela do molde se ha molde medido. */
export function completudeDoMolde(f: FichaTecnica): Completude {
  // So a peca pronta tem molde: as outras tres tabelas sao medida de corte e
  // de franzido, que nao existem como parte do molde.
  const partes = f.medidas.filter((m) => m.grupo === "pronta" && !emBranco(m));
  if (partes.length === 0 || partes.every((m) => m.moldeCm === null)) return "vazia";
  // Piloto e derivado da aba Medidas: sem ele a diferenca nao fecha, e e a
  // diferenca que diz se o molde precisa de correcao.
  return partes.every((m) => diferencaDoMolde(m, f.tamanhoPiloto) !== null) ? "completa" : "parcial";
}

/**
 * Das folhas marcadas no dialogo de impressao, quais saem no papel.
 *
 * Folha vazia so tem a faixa do topo: na ficha 0242027 o Descritivo do Molde e
 * as Imagens gastavam duas paginas inteiras de A4 para dizer nada. "Vazia" e o
 * mesmo criterio do ponto oco na aba, `completudeDaAba`, e nao um segundo
 * conceito de vazio que pudesse discordar dele.
 *
 * Menos quando toda folha marcada esta vazia: ai a impressao e a da ficha
 * nova, para preencher a mao na prova, e devolver folha nenhuma seria pior que
 * devolver folha em branco. E e por essa porta que se tira uma folha em branco
 * avulsa — marque so ela no dialogo.
 */
export function folhasNoPapel(
  marcadas: readonly AbaFicha[],
  completudes: Record<AbaFicha, Completude>,
): readonly AbaFicha[] {
  const comConteudo = marcadas.filter((id) => completudes[id] !== "vazia");
  return comConteudo.length === 0 ? marcadas : comConteudo;
}

export function pendencias(ficha: FichaTecnica): string[] {
  const r = FichaTecnicaSchema.safeParse(semLinhasVazias(ficha));
  if (r.success) return [];
  const campos = new Set<string>();
  for (const issue of r.error.issues) {
    const raiz = String(issue.path[0] ?? "");
    campos.add(ROTULOS[raiz] ?? raiz);
  }
  return [...campos];
}

// O total da linha e da ficha sao derivados, nunca colunas: tres numeros que
// podem discordar entre si e pior que uma multiplicacao repetida.
export function totalDaLinha(m: MateriaPrima): number {
  return m.quantidade * m.valor;
}

export function preCustoTotal(materias: readonly MateriaPrima[]): number {
  return materias.reduce((soma, m) => soma + totalDaLinha(m), 0);
}

// O "Piloto" da aba Medidas do Molde nao e campo: e a medida da peca pronta no
// tamanho piloto, que a aba Medidas ja guarda. Guardado de novo, seria um
// terceiro numero livre para discordar da coluna de onde a costureira o le —
// a mesma regra do total do pre-custo.
// Zero conta como em branco: medida de 0 cm nao existe, e o campo nasce assim.
export function medidaDoPiloto(
  m: MedidaPeca,
  tamanhoPiloto: string,
): number | null {
  const v = m.valores[tamanhoPiloto];
  return v === undefined || v === 0 ? null : v;
}

// Piloto menos molde, como na planilha: negativo quer dizer molde maior que a
// peca costurada. Sem os dois numeros nao ha diferenca — com o molde em branco
// a subtracao daria a medida inteira como se fosse erro de modelagem.
// A planilha pinta a diferenca por sinal: molde maior que a peca em vermelho,
// menor em azul, igual em cinza. Quem decide e o sinal e nao a tolerancia —
// na planilha o -0,2 de uma parte com tolerancia de 0,5 tambem sai vermelho,
// ainda que esteja liberado.
// Arredonda para as duas casas que a folha mostra: 18 - 18,2 em ponto
// flutuante nao da -0,2 exato, e uma subtracao que mostra "0 cm" nao pode sair
// pintada de vermelho por causa de um residuo de 1e-15.
export function sinalDaDiferenca(
  cm: number | null,
): "negativa" | "zero" | "positiva" {
  if (cm === null) return "zero";
  const n = Math.round(cm * 100) / 100;
  return n < 0 ? "negativa" : n > 0 ? "positiva" : "zero";
}

export function diferencaDoMolde(
  m: MedidaPeca,
  tamanhoPiloto: string,
): number | null {
  const piloto = medidaDoPiloto(m, tamanhoPiloto);
  if (piloto === null || m.moldeCm === null) return null;
  return piloto - m.moldeCm;
}
