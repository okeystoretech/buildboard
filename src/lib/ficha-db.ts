import {
  ABAS_FICHA,
  AcabamentoSchema,
  FichaTecnicaSchema,
  MarcacaoSchema,
  MedidaPecaSchema,
  ROTULOS,
  fundirPorAba,
  mudancasDeLiberacao,
  semLinhasVazias,
  type AbaFicha,
  type FichaTecnica,
} from "@/lib/ficha";
import { prisma } from "@/lib/db";
import { pontoDePartida, sincronizarPreCusto } from "@/lib/pre-custo-aviamentos";
import { ordemParaFichaNova } from "@/lib/ordens-db";
import { pastaDaColecao } from "@/lib/pasta-db";
import { chaveDaColecao } from "@/lib/pastas";
import { CONTEUDO_VAZIO, limparConteudo } from "@/lib/conteudo";
import type { Prisma } from "@/generated/prisma/client";

// A ficha em zod e a linha no banco nao tem a mesma forma: o croqui e um par
// de colunas, as alteracoes sao texto puro e os tecidos sao linhas com ordem
// explicita. A conversao mora aqui nos dois sentidos, para o seed, a leitura
// e a gravacao usarem a mesma, e nao tres parecidas.

const COM_FILHOS = {
  // A pasta vem junto porque dela sai a marca da ficha: a coluna nao existe
  // mais, e sem este include daBase nao tem o que entregar para a folha.
  pasta: true,
  tecidos: true,
  partesMolde: true,
  materiasPrimas: true,
  medidas: true,
  passos: true,
  imagens: true,
  aviamentos: true,
  agulhas: true,
  acabamentos: true,
  tiras: true,
} as const;
export type LinhaCompleta = Prisma.FichaGetPayload<{ include: typeof COM_FILHOS }>;

// Sem pastaId: a pasta sai da colecao (pastaDaColecao, em gravarFicha), e nao
// de um campo da ficha.
export function paraBanco(f: FichaTecnica): Omit<Prisma.FichaUncheckedCreateInput, "pastaId"> {
  return {
    referencia: f.referencia,
    descricao: f.descricao,
    colecao: f.colecao,
    estilista: f.estilista,
    pilotista: f.pilotista,
    time: f.time,
    categoria: f.categoria,
    ticketProducao: f.ticketProducao,
    grade: f.grade,
    tamanhoPiloto: f.tamanhoPiloto,
    dataPilotagem: f.dataPilotagem,
    dataProva: f.dataProva,
    dataLiberacao: f.dataLiberacao,
    quantidadeProvas: f.quantidadeProvas,
    quantidadeRepilotagens: f.quantidadeRepilotagens,
    croquiUrl: f.croqui?.url ?? null,
    croquiAlt: f.croqui?.alt ?? null,
    moldeUrl: f.molde?.url ?? null,
    moldeAlt: f.molde?.alt ?? null,
    marcacoes: f.marcacoes,
    croquiCostasUrl: f.croquiCostas?.url ?? null,
    croquiCostasAlt: f.croquiCostas?.alt ?? null,
    marcacoesCostas: f.marcacoesCostas,
    alteracoes: f.alteracoes.map((a) => a.texto),
    tecidos: { create: f.tecidos.map((t, ordem) => ({ ordem, ...t })) },
    // numero vem da parte, nao do indice: e a chamada do desenho, e uma
    // lista sem a parte 7 continua tendo a parte 8.
    partesMolde: {
      create: f.partesMolde.map((pm) => ({
        numero: pm.numero,
        nome: pm.nome,
        circuloX: pm.circulo?.x ?? null,
        circuloY: pm.circulo?.y ?? null,
        setaX: pm.seta?.x ?? null,
        setaY: pm.seta?.y ?? null,
      })),
    },
    materiasPrimas: { create: f.materiasPrimas.map((m, ordem) => ({ ordem, ...m })) },
    medidas: { create: f.medidas.map((m, ordem) => ({ ordem, ...m })) },
    margemCostura: f.margemCostura,
    observacaoCostura: f.observacaoCostura,
    // ordem vem do indice: a posicao na lista e a sequencia em que a peca e
    // costurada, e e isso que a aba existe para dizer.
    passos: { create: f.passos.map((p, ordem) => ({ ordem, ...p })) },
    // Imagem vira duas colunas e a marcacao vira JSONB, como no croqui: a
    // folha so precisa do caminho, e o arquivo mora em disco.
    imagens: {
      create: f.imagens.map((i, ordem) => ({
        ordem,
        titulo: i.titulo,
        url: i.imagem?.url ?? null,
        alt: i.imagem?.alt ?? null,
        marcacoes: i.marcacoes,
      })),
    },
    // A foto vira duas colunas, como a imagem auxiliar.
    aviamentos: {
      create: f.aviamentos.map(({ foto, ...a }, ordem) => ({ ordem, ...a, fotoUrl: foto?.url ?? null, fotoAlt: foto?.alt ?? null })),
    },
    calcadores: f.calcadores,
    gabaritos: f.gabaritos,
    // Tiras e Vies numa tabela so, separados pelo tipo.
    tiras: {
      create: [
        ...f.tiras.map((t, ordem) => ({ tipo: "tiras", ordem, ...t })),
        ...f.vies.map((t, ordem) => ({ tipo: "vies", ordem, ...t })),
      ],
    },
    agulhas: { create: f.agulhas.map((a, ordem) => ({ ordem, ...a })) },
    acabamentos: { create: f.acabamentos.map((a, ordem) => ({ ordem, ...a })) },
    informacoesPeca: f.informacoesPeca,
    combinacao: f.combinacao as unknown as Prisma.InputJsonObject,
  };
}

function tirasDoTipo(l: LinhaCompleta, tipo: "tiras" | "vies") {
  return l.tiras
    .filter((t) => t.tipo === tipo)
    .sort((a, b) => a.ordem - b.ordem)
    .map(({ comprimentoLargura, sentido, tecido, aparelho, quantidade }) => ({ comprimentoLargura, sentido, tecido, aparelho, quantidade }));
}

export function daBase(l: LinhaCompleta): FichaTecnica {
  // JSONB nao tem tipo em runtime. Marcacao corrompida — migration malfeita,
  // edicao na mao no banco — nao pode derrubar a ficha: perde-se a anotacao,
  // nao o acesso a peca. E a mesma regra do rascunho corrompido.
  const marcacoes = MarcacaoSchema.array().safeParse(l.marcacoes);
  if (!marcacoes.success) {
    console.error(`ficha ${l.referencia}: marcacoes invalidas no banco, ignoradas.`);
  }
  const marcacoesCostas = MarcacaoSchema.array().safeParse(l.marcacoesCostas);
  if (!marcacoesCostas.success) {
    console.error(`ficha ${l.referencia}: marcacoes das costas invalidas no banco, ignoradas.`);
  }

  return {
    referencia: l.referencia,
    // Da pasta, nao de coluna propria: a folha imprime a marca da pasta onde a
    // ficha esta, e nao ha um segundo valor para discordar dele.
    marca: l.pasta.marca,
    descricao: l.descricao,
    colecao: l.colecao,
    estilista: l.estilista,
    pilotista: l.pilotista,
    time: l.time,
    categoria: l.categoria,
    ticketProducao: l.ticketProducao,
    grade: l.grade,
    tamanhoPiloto: l.tamanhoPiloto,
    dataPilotagem: l.dataPilotagem,
    dataProva: l.dataProva,
    dataLiberacao: l.dataLiberacao,
    quantidadeProvas: l.quantidadeProvas,
    quantidadeRepilotagens: l.quantidadeRepilotagens,
    croqui: l.croquiUrl === null ? null : { url: l.croquiUrl, alt: l.croquiAlt ?? "" },
    molde: l.moldeUrl === null ? null : { url: l.moldeUrl, alt: l.moldeAlt ?? "" },
    marcacoes: marcacoes.success ? marcacoes.data : [],
    croquiCostas: l.croquiCostasUrl === null ? null : { url: l.croquiCostasUrl, alt: l.croquiCostasAlt ?? "" },
    marcacoesCostas: marcacoesCostas.success ? marcacoesCostas.data : [],
    alteracoes: l.alteracoes.map((texto) => ({ texto })),
    tecidos: [...l.tecidos]
      .sort((a, b) => a.ordem - b.ordem)
      .map(({ nome, composicao, larguraM, consumoM }) => ({ nome, composicao, larguraM, consumoM })),
    partesMolde: [...l.partesMolde]
      .sort((a, b) => a.numero - b.numero)
      .map((pm) => ({
        numero: pm.numero,
        nome: pm.nome,
        circulo: pm.circuloX === null || pm.circuloY === null ? null : { x: pm.circuloX, y: pm.circuloY },
        seta: pm.setaX === null || pm.setaY === null ? null : { x: pm.setaX, y: pm.setaY },
      })),
    // toNumber porque a coluna e Decimal: exata no banco, number no dominio,
    // onde a conta e multiplicar e somar dez linhas.
    materiasPrimas: [...l.materiasPrimas]
      .sort((a, b) => a.ordem - b.ordem)
      .map(({ nome, quantidade, valor }) => ({ nome, quantidade: quantidade.toNumber(), valor: valor.toNumber() })),
    medidas: [...l.medidas]
      .sort((a, b) => a.ordem - b.ordem)
      .map((m) => {
        // Duas colunas sem tipo em runtime: grupo e texto livre e valores e
        // JSONB. Aqui a conferencia e por linha, nao pela lista toda como nas
        // marcacoes: uma linha estranha nao pode levar as outras catorze
        // medidas embora, que e a prova da peca inteira.
        const grupo = MedidaPecaSchema.shape.grupo.safeParse(m.grupo);
        const valores = MedidaPecaSchema.shape.valores.safeParse(m.valores);
        if (!grupo.success) {
          console.error(`ficha ${l.referencia}: medida ${m.ordem} com grupo "${m.grupo}" desconhecido, lida como peca pronta.`);
        }
        if (!valores.success) {
          console.error(`ficha ${l.referencia}: medida ${m.ordem} com valores invalidos no banco, lida sem medida.`);
        }
        return {
          grupo: grupo.success ? grupo.data : "pronta",
          codigo: m.codigo,
          nome: m.nome,
          toleranciaCm: m.toleranciaCm,
          valores: valores.success ? valores.data : {},
          moldeCm: m.moldeCm,
        };
      }),
    margemCostura: l.margemCostura,
    observacaoCostura: l.observacaoCostura,
    passos: [...l.passos]
      .sort((a, b) => a.ordem - b.ordem)
      .map(({ operacao, maquina, informacao }) => ({ operacao, maquina, informacao })),
    imagens: [...l.imagens]
      .sort((a, b) => a.ordem - b.ordem)
      .map((i) => {
        // JSONB sem tipo em runtime, como as marcacoes do croqui. Aqui a
        // conferencia e por imagem: marcacao estranha numa foto nao pode
        // levar as outras fotos embora.
        const marcacoes = MarcacaoSchema.array().safeParse(i.marcacoes);
        if (!marcacoes.success) {
          console.error(`ficha ${l.referencia}: marcacoes invalidas na imagem ${i.ordem}, ignoradas.`);
        }
        return {
          titulo: i.titulo,
          imagem: i.url === null ? null : { url: i.url, alt: i.alt ?? "" },
          marcacoes: marcacoes.success ? marcacoes.data : [],
        };
      }),
    aviamentos: [...l.aviamentos]
      .sort((a, b) => a.ordem - b.ordem)
      .map(({ nome, tamanho, codigo, quantidade, classificacao, fotoUrl, fotoAlt }) => ({
        nome,
        tamanho,
        codigo,
        quantidade,
        classificacao,
        foto: fotoUrl === null ? null : { url: fotoUrl, alt: fotoAlt ?? "" },
      })),
    calcadores: l.calcadores,
    gabaritos: l.gabaritos,
    tiras: tirasDoTipo(l, "tiras"),
    vies: tirasDoTipo(l, "vies"),
    agulhas: [...l.agulhas].sort((a, b) => a.ordem - b.ordem).map(({ maquina, agulha }) => ({ maquina, agulha })),
    acabamentos: [...l.acabamentos]
      .sort((a, b) => a.ordem - b.ordem)
      .map((a) => {
        // tipo e coluna de texto: linha com tipo desconhecido e lida como
        // linha, do mesmo jeito que a medida sem grupo e lida como pronta.
        const tipo = AcabamentoSchema.shape.tipo.safeParse(a.tipo);
        if (!tipo.success) {
          console.error(`ficha ${l.referencia}: acabamento ${a.ordem} com tipo "${a.tipo}" desconhecido, lido como linha.`);
        }
        return {
          tipo: tipo.success ? tipo.data : ("linha" as const),
          cor: a.cor,
          fornecedor: a.fornecedor,
          codigoCor: a.codigoCor,
        };
      }),
    informacoesPeca: l.informacoesPeca,
    // Limpo na leitura como na gravacao: a coluna e Json, e linha gravada por
    // versao anterior do limpador nao pode chegar a tela sem passar por ele.
    combinacao: limparConteudo(l.combinacao),
  };
}

// A referencia vem da URL, e espaco na borda ou caixa diferente nao podem
// virar 404 — era o que o antigo buscarFicha garantia com trim e toLowerCase,
// e um findUnique exato perderia isso em silencio.
export async function acharFicha(referencia: string): Promise<FichaTecnica | null> {
  const l = await prisma.ficha.findFirst({
    where: { referencia: { equals: referencia.trim(), mode: "insensitive" } },
    include: COM_FILHOS,
  });
  return l === null ? null : daBase(l);
}

// O card mostra referencia, descricao e o croqui — que agora vem do banco
// como caminho, e nao mais do localStorage de cada navegador. O croqui e o
// arquivo enviado, sem as anotacoes: elas sao camada por cima (marcacoes),
// nunca gravadas dentro da imagem.
// Por pasta e nao a tabela inteira: card de ficha so existe dentro de uma.
export function listarResumos(
  pastaId: string,
): Promise<{ referencia: string; descricao: string; croquiUrl: string | null; croquiAlt: string | null }[]> {
  return prisma.ficha.findMany({
    where: { pastaId },
    select: { referencia: true, descricao: true, croquiUrl: true, croquiAlt: true },
    orderBy: { atualizadaEm: "desc" },
  });
}

/**
 * Move a ficha para outra pasta. E assim que a marca de uma referencia muda:
 * a marca e da pasta, entao trocar de marca e trocar de pasta.
 *
 * O ano nao entra na conta: a referencia ja foi tirada do pool do ano em que
 * nasceu e continua valendo. Renumerar aqui trocaria o numero pelo qual a
 * faccao acha a peca numa ficha que ja saiu impressa.
 */
export async function moverFicha(referencia: string, pastaId: string): Promise<Resultado> {
  try {
    const f = await prisma.ficha.update({ where: { referencia }, data: { pastaId } });
    return { ok: true, referencia: f.referencia };
  } catch {
    return { ok: false, erros: ["Não foi possível mover: a ficha ou a pasta não existe mais."] };
  }
}

/** Apaga a ficha e tudo que pende dela (os filhos saem por cascade). */
export async function excluirFicha(referencia: string): Promise<Resultado> {
  try {
    const f = await prisma.ficha.delete({ where: { referencia } });
    return { ok: true, referencia: f.referencia };
  } catch {
    return { ok: false, erros: ["Não foi possível excluir: a ficha não existe mais."] };
  }
}

/**
 * A pasta onde a ficha mora: o id, para o "Voltar" da ficha cair nela, e a
 * cor, que pinta as faixas da ficha no papel.
 */
export async function pastaDaFicha(referencia: string): Promise<{ id: string; cor: string } | null> {
  const f = await prisma.ficha.findFirst({
    where: { referencia: { equals: referencia.trim(), mode: "insensitive" } },
    select: { pasta: { select: { id: true, cor: true } } },
  });
  return f?.pasta ?? null;
}

export type Resultado = { ok: true; referencia: string } | { ok: false; erros: string[] };

// referenciaOriginal null significa ficha nova. A distincao nao e detalhe: um
// upsert pela referencia sobrescreveria em silencio a ficha de outra pessoa se
// quem digita repetisse um numero ja usado, e a ficha e contrato.
// Preenchida, ela tambem permite corrigir a propria referencia — o update
// renomeia a chave e o cascade leva os tecidos junto.
// pastaId importa so na ficha nova: e a pasta de onde ela foi aberta, que da a
// marca e o ano. Quem escolhe a pasta final e a colecao (29/12/2026): a ficha
// nova, ou a que trocou de colecao, vai para a pasta com esse nome. Sem trocar
// a colecao ela fica onde esta, e o moverFicha feito a mao nao se desfaz.
export async function gravarFicha(
  entrada: unknown,
  referenciaOriginal: string | null,
  pastaId: string | null,
  // As abas que quem esta gravando alcanca. O padrao e todas, para o sistema
  // — a carga de teste e os portoes gravam sem pessoa por tras. Quem tem de
  // passar a lista de verdade e a Server Action, e o portao `permissao-aba`
  // confere que ela passa.
  abas: readonly AbaFicha[] = ABAS_FICHA.map((a) => a.id),
  // Quem esta gravando, so para assinar o evento do lote que a ficha abre. O
  // padrao null e o sistema (carga de teste e portoes), e o historico le
  // "pelo sistema" nesse caso.
  usuarioId: string | null = null,
): Promise<Resultado> {
  if (referenciaOriginal === null && pastaId === null) {
    return { ok: false, erros: ["Ficha nova precisa de uma pasta."] };
  }
  // A entrada chega de uma Server Action, que e endpoint publico: nada aqui
  // confia no cliente. O mesmo schema da tela recusa a ficha incompleta.
  // A linha pronta da tela vem junto e nao e dado: sai antes da validacao.
  const bruta = FichaTecnicaSchema.safeParse(semLinhasVazias(entrada as FichaTecnica));
  if (!bruta.success) {
    return {
      ok: false,
      erros: bruta.error.issues.map((i) => {
        const raiz = String(i.path[0] ?? "");
        return `${ROTULOS[raiz] ?? raiz}: ${i.message}`;
      }),
    };
  }

  // O que veio de uma aba que esta pessoa nao alcanca e descartado, e o que
  // esta gravado fica. A tela esconde essas abas, mas a Server Action e
  // endpoint publico e aceita a ficha inteira.
  const gravada = referenciaOriginal === null ? null : await acharFicha(referenciaOriginal);
  // Conferida de novo depois da fusao: juntar duas fichas validas pode dar
  // uma invalida — o tamanho piloto gravado pode nao estar na grade que
  // chegou —, e e melhor recusar com a mensagem da tela do que gravar isso.
  const fundida = fundirPorAba(gravada, bruta.data, abas);
  // Quem mexe em so uma das duas listas nao grava a outra: o item novo
  // atravessa por aqui, contra o que estava no banco. Quem tem as duas ja
  // sincronizou na tela, onde tambem pode ter recusado uma linha.
  const soPreCusto = abas.includes("pre-custo") && !abas.includes("tecnica");
  const soTecnica = abas.includes("tecnica") && !abas.includes("pre-custo");
  if (gravada !== null && (soPreCusto || soTecnica)) {
    const emDia = sincronizarPreCusto(pontoDePartida(gravada), fundida, false);
    if (soPreCusto) fundida.aviamentos = emDia.aviamentos;
    else fundida.materiasPrimas = emDia.materiasPrimas;
  }
  const r = FichaTecnicaSchema.safeParse(fundida);
  if (!r.success) {
    return {
      ok: false,
      erros: r.error.issues.map((i) => {
        const raiz = String(i.path[0] ?? "");
        return `${ROTULOS[raiz] ?? raiz}: ${i.message}`;
      }),
    };
  }

  // O croqui entra como caminho. O schema so aceita o formato da rota
  // propria, entao nao ha data URL nem endereco de terceiro para filtrar aqui.
  const { tecidos, partesMolde, materiasPrimas, medidas, passos, imagens, aviamentos, agulhas, acabamentos, tiras, ...campos } =
    paraBanco(r.data);
  // O historico da liberacao entra na mesma transacao da ficha: gravada sem
  // ele, a mudanca aconteceria sem ninguem ter feito.
  const eventos = (referencia: string) =>
    mudancasDeLiberacao(gravada, r.data).map((m) => prisma.eventoFicha.create({ data: { fichaReferencia: referencia, usuarioId, ...m } }));

  const mudouDeColecao = gravada === null || chaveDaColecao(gravada.colecao) !== chaveDaColecao(r.data.colecao);
  const origem = !mudouDeColecao
    ? null
    : gravada === null
      ? await prisma.pasta.findUnique({ where: { id: pastaId ?? "" } })
      : ((await prisma.ficha.findUnique({ where: { referencia: gravada.referencia }, select: { pasta: true } }))?.pasta ?? null);
  if (mudouDeColecao && origem === null) return { ok: false, erros: ["A pasta desta ficha não existe mais."] };
  const destino = origem === null ? null : await pastaDaColecao(origem, r.data.colecao);

  try {
    if (referenciaOriginal === null) {
      // A ficha nasce e o lote dela nasce junto, na coluna marcada como porta
      // de entrada. Numa transacao so: ficha gravada com o lote recusado
      // deixaria a casa com ficha que nunca aparece no quadro, e lote gravado
      // com a ficha recusada apontaria para referencia que nao existe.
      const lote = await ordemParaFichaNova();
      await prisma.$transaction([
        ...(destino?.abrir ?? []),
        prisma.ficha.create({
          data: { ...campos, pastaId: destino!.id, tecidos, partesMolde, materiasPrimas, medidas, passos, imagens, aviamentos, agulhas, acabamentos, tiras },
        }),
        // `pecas: 0` porque so a producao sabe quantas: a ficha nasce antes
        // dessa conta, e numero chutado aqui vira meta que ninguem combinou.
        ...(lote === null
          ? []
          : [
              prisma.ordemProducao.create({
                data: {
                  numero: lote.numero,
                  referencia: campos.referencia,
                  etapa: lote.etapa,
                  pecas: 0,
                  conteudo: CONTEUDO_VAZIO as unknown as Prisma.InputJsonObject,
                },
              }),
              prisma.eventoOrdem.create({
                data: { numero: lote.numero, usuarioId, tipo: "criou", campo: "etapa", para: lote.rotulo },
              }),
            ]),
        ...eventos(r.data.referencia),
      ]);
    } else {
      await prisma.$transaction([
        ...(destino?.abrir ?? []),
        prisma.ficha.update({
          where: { referencia: referenciaOriginal },
          // Os tecidos saem e voltam: sao identificados por (ficha, ordem), e um
          // update parcial deixaria sobra se a ficha encolher de tres para dois.
          data: {
            ...campos,
            ...(destino === null ? {} : { pastaId: destino.id }),
            tecidos: { deleteMany: {}, ...tecidos },
            partesMolde: { deleteMany: {}, ...partesMolde },
            materiasPrimas: { deleteMany: {}, ...materiasPrimas },
            medidas: { deleteMany: {}, ...medidas },
            passos: { deleteMany: {}, ...passos },
            imagens: { deleteMany: {}, ...imagens },
            aviamentos: { deleteMany: {}, ...aviamentos },
            agulhas: { deleteMany: {}, ...agulhas },
            acabamentos: { deleteMany: {}, ...acabamentos },
            tiras: { deleteMany: {}, ...tiras },
          },
        }),
        // Depois do update: renomear a referencia leva os eventos antigos pelo
        // cascade, e os novos ja nascem na referencia nova.
        ...eventos(r.data.referencia),
      ]);
    }
  } catch (erro) {
    // P2002 e a violacao de chave unica: a referencia ja esta em uso, ou duas
    // pessoas abriram a pasta da mesma colecao no mesmo instante.
    if (typeof erro === "object" && erro !== null && "code" in erro && erro.code === "P2002") {
      if ("meta" in erro && (erro.meta as { modelName?: string } | undefined)?.modelName === "Pasta") {
        return { ok: false, erros: [`A pasta "${r.data.colecao}" acabou de ser criada por outra pessoa. Salve de novo.`] };
      }
      return { ok: false, erros: [`Já existe uma ficha com a referência ${r.data.referencia}.`] };
    }
    throw erro;
  }

  return { ok: true, referencia: r.data.referencia };
}

export type EventoFichaNaTela = { id: string; quando: Date; campo: string; de: string; para: string; quem: string | null };

/** O historico da liberacao de uma ficha, do mais novo para o mais antigo. */
export async function historicoDaFicha(referencia: string): Promise<EventoFichaNaTela[]> {
  const eventos = await prisma.eventoFicha.findMany({
    where: { fichaReferencia: referencia },
    orderBy: { quando: "desc" },
    include: { usuario: { select: { nome: true, sobrenome: true } } },
  });
  return eventos.map((e) => ({
    id: e.id,
    quando: e.quando,
    campo: e.campo,
    de: e.de,
    para: e.para,
    quem: e.usuario === null ? null : `${e.usuario.nome} ${e.usuario.sobrenome}`.trim(),
  }));
}
