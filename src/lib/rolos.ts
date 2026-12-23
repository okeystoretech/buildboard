// Estoque de tecidos (P12): controle por rolo fisico ("CPF"), revisao de
// qualidade, baixas ilimitadas em ledger e balanco de inventario.
//
// Este arquivo e a regra pura — sem Prisma nem Next — para que o portao
// scripts/checks/rolos.ts exercite toda conta e validacao sem banco.
import { z } from "zod";
import { CAMINHO_CROQUI, CAMINHO_NOTA } from "@/lib/croqui-caminho";

export const MAXIMO_ROLOS_POR_LOTE = 100;
export const MAXIMO_CPF = 999_999;

export const DISPONIBILIDADES = [
  { id: "disponivel", nome: "Disponível", tom: "bg-concluido-container text-on-concluido-container" },
  { id: "penhorado_completo", nome: "Penhorado completo", tom: "bg-em-corte-container text-on-em-corte-container" },
  { id: "penhorado_sobra", nome: "Penhorado com sobra", tom: "bg-ambar-container text-on-ambar-container" },
  { id: "pilotos", nome: "Pilotos", tom: "bg-modelagem-container text-on-modelagem-container" },
  { id: "devolvido", nome: "Devolvido", tom: "bg-error-container text-on-error-container" },
  { id: "finalizado", nome: "Finalizado", tom: "bg-surface-container-high text-on-surface-variant" },
  { id: "desabilitado", nome: "Desabilitado", tom: "bg-surface-container-high text-on-surface-variant" },
] as const;

export type DisponibilidadeRolo = (typeof DISPONIBILIDADES)[number]["id"];

export const QUALIDADES = [
  { id: "analise", nome: "Análise", tom: "bg-surface-container-high text-on-surface-variant" },
  { id: "revisar", nome: "Revisar", tom: "bg-ambar-container text-on-ambar-container" },
  { id: "aprovado", nome: "Aprovado", tom: "bg-concluido-container text-on-concluido-container" },
  { id: "aprovado_restricao", nome: "Aprovado com restrição", tom: "bg-laranja-container text-on-laranja-container" },
  { id: "reprovado", nome: "Reprovado", tom: "bg-error-container text-on-error-container" },
  { id: "devolvido", nome: "Devolvido", tom: "bg-error-container text-on-error-container" },
  { id: "finalizado", nome: "Finalizado", tom: "bg-surface-container-high text-on-surface-variant" },
] as const;

export type QualidadeRolo = (typeof QUALIDADES)[number]["id"];

export const LOCALIZACOES = [
  { id: "area_espera", nome: "Área de espera" },
  { id: "laboratorio", nome: "Laboratório" },
  { id: "almoxarifado", nome: "Almoxarifado" },
  { id: "penhora_almoxarifado", nome: "Penhora / Almoxarifado" },
  { id: "corte", nome: "Corte" },
  { id: "finalizado", nome: "Finalizado" },
] as const;

export type LocalizacaoRolo = (typeof LOCALIZACOES)[number]["id"];

// Os 6 codigos padronizados da aba COD AVARIAS da planilha P12.
export const CODIGOS_AVARIA = [
  { id: "01", rotulo: "01 - Mancha", descricao: "Sujo, mancha branca, ferrugem, mofo, escama" },
  { id: "02", rotulo: "02 - Falha", descricao: "Falha vertical, horizontal, lateral, meio ou contínua" },
  { id: "03", rotulo: "03 - Fio / Tensão", descricao: "Fio tensionado, puxado ou tecido tensionado" },
  { id: "04", rotulo: "04 - Estrutura", descricao: "Enrolado, largura fora do padrão, tonalidade, emenda ou partido" },
  { id: "05", rotulo: "05 - Outros", descricao: "Qualquer ocorrência fora do padrão" },
  { id: "06", rotulo: "06 - Aprovado", descricao: "Tecido aprovado sem avaria" },
] as const;

export type CodigoAvaria = (typeof CODIGOS_AVARIA)[number]["id"];

export const TIPOS_MOVIMENTACAO = [
  { id: "producao", nome: "Produção (ordem de corte / produção)" },
  { id: "piloto", nome: "Piloto" },
  { id: "devolucao", nome: "Devolução" },
  { id: "ajuste", nome: "Ajuste de saldo" },
  { id: "desmembramento", nome: "Desmembramento" },
] as const;

export type TipoMovimentacao = (typeof TIPOS_MOVIMENTACAO)[number]["id"];

export function ehDisponibilidade(v: unknown): v is DisponibilidadeRolo {
  return typeof v === "string" && DISPONIBILIDADES.some((d) => d.id === v);
}

export function ehQualidade(v: unknown): v is QualidadeRolo {
  return typeof v === "string" && QUALIDADES.some((q) => q.id === v);
}

export function ehLocalizacao(v: unknown): v is LocalizacaoRolo {
  return typeof v === "string" && LOCALIZACOES.some((l) => l.id === v);
}

export function ehCodigoAvaria(v: unknown): v is CodigoAvaria {
  return typeof v === "string" && CODIGOS_AVARIA.some((c) => c.id === v);
}

export function ehTipoMovimentacao(v: unknown): v is TipoMovimentacao {
  return typeof v === "string" && TIPOS_MOVIMENTACAO.some((t) => t.id === v);
}

export function infoDisponibilidade(id: DisponibilidadeRolo) {
  return DISPONIBILIDADES.find((d) => d.id === id) ?? DISPONIBILIDADES[0];
}

export function infoQualidade(id: QualidadeRolo) {
  return QUALIDADES.find((q) => q.id === id) ?? QUALIDADES[0];
}

export function nomeLocalizacao(id: LocalizacaoRolo): string {
  return LOCALIZACOES.find((l) => l.id === id)?.nome ?? id;
}

export function rotuloAvaria(id: string): string {
  return CODIGOS_AVARIA.find((c) => c.id === id)?.rotulo ?? id;
}

export function nomeTipoMovimentacao(id: TipoMovimentacao): string {
  return TIPOS_MOVIMENTACAO.find((t) => t.id === id)?.nome ?? id;
}

// ---------------------------------------------------------------------------
// Tipos de tela
// ---------------------------------------------------------------------------

export type MovimentacaoNaTela = {
  readonly id: string;
  readonly tipo: TipoMovimentacao;
  readonly quantidadeM: number;
  readonly ordemNumero: string | null;
  readonly referenciaOc: string;
  readonly observacao: string;
  readonly autorNome: string;
  readonly criadaEm: Date;
};

export type ContagemNaTela = {
  readonly id: string;
  readonly referenciaAno: number;
  readonly contagem1M: number | null;
  readonly responsavel1: string;
  readonly contagem2M: number | null;
  readonly responsavel2: string;
  readonly ajustadoEm: Date | null;
};

export type SetorEstoqueNaTela = {
  readonly id: string;
  readonly rotulo: string;
  readonly cor: string;
  readonly posicao: number;
  readonly estoquePrincipal: boolean;
};

export const SETORES_PADRAO_ESTOQUE = [
  { rotulo: "Almoxarifado", cor: "verde", posicao: 0, estoquePrincipal: true },
  { rotulo: "PCP", cor: "ambar", posicao: 1, estoquePrincipal: false },
] as const;

export type RoloNaTela = {
  readonly id: string;
  readonly cpf: string;
  readonly numeroBase: number;
  readonly roloPaiId: string | null;
  readonly roloPaiCpf: string | null;
  readonly compraId: string | null;
  readonly compraNumero: number | null;
  readonly fornecedorId: string | null;
  readonly fornecedorNome: string;
  readonly dataEntrada: Date;
  readonly notaFiscal: string;
  readonly notaFiscalUrl: string;
  readonly romaneio: string;
  readonly setorId: string | null;
  readonly setorRotulo: string;
  readonly artigo: string;
  readonly descricao: string;
  readonly colecao: string;
  readonly composicao: string;
  readonly lote: string;
  readonly numeroRoloFornecedor: string;
  readonly corFornecedor: string;
  readonly corAlpha: string;
  readonly codigoTecidoAlpha: string;
  readonly larguraPadraoM: number | null;
  readonly larguraRevisaoM: number | null;
  readonly metragemFornecedorM: number;
  readonly metragemRevisaoM: number | null;
  readonly precoUnitario: number | null;
  readonly pesoKg: number | null;
  readonly disponibilidade: DisponibilidadeRolo;
  readonly qualidade: QualidadeRolo;
  readonly localizacao: LocalizacaoRolo;
  readonly endereco: string;
  readonly revisor: string;
  readonly codigoAvaria: string;
  readonly descricaoAvaria: string;
  readonly evidenciaUrl: string;
  readonly revisadoEm: Date | null;
  readonly movimentacoes: readonly MovimentacaoNaTela[];
  readonly contagemAtual: ContagemNaTela | null;
};

export type ResumoCompraParaEntrada = {
  readonly id: string;
  readonly numero: number;
  readonly artigo: string;
  readonly colecao: string;
  readonly codigoSistema: string;
  readonly fornecedor: string;
  readonly composicoes: readonly string[];
  readonly valor: number | null;
  readonly notaFiscal: string;
  readonly notaFiscalUrl: string;
  readonly metrosRecebidos: number | null;
  readonly rolosRecebidos: number | null;
  readonly volumesRecebidos: number | null;
  readonly cores: readonly {
    readonly corFornecedor: string;
    readonly corAlpha: string;
    readonly quantidade: number | null;
  }[];
};

export type ResumoOrdemParaBaixa = {
  readonly numero: string;
  readonly referencia: string | null;
  readonly descricao: string;
};

// ---------------------------------------------------------------------------
// Contas derivadas (nunca persistidas no banco)
// ---------------------------------------------------------------------------

function arredondar4(n: number): number {
  return Math.round(n * 10_000) / 10_000;
}

/** A metragem que vale para o saldo: a revisada quando existe, senao a do fornecedor. */
export function metragemBase(rolo: Pick<RoloNaTela, "metragemFornecedorM" | "metragemRevisaoM">): number {
  return rolo.metragemRevisaoM ?? rolo.metragemFornecedorM;
}

/** Total de metros ja baixados (ajustes negativos somam como estorno). */
export function totalBaixas(movimentacoes: readonly Pick<MovimentacaoNaTela, "quantidadeM">[]): number {
  return arredondar4(movimentacoes.reduce((acc, m) => acc + m.quantidadeM, 0));
}

/** Saldo atual do rolo em metros. Nunca retorna texto como "ZERO". */
export function saldoDoRolo(rolo: {
  readonly metragemFornecedorM: number;
  readonly metragemRevisaoM: number | null;
  readonly movimentacoes: readonly Pick<MovimentacaoNaTela, "quantidadeM">[];
}): number {
  return arredondar4(metragemBase(rolo) - totalBaixas(rolo.movimentacoes));
}

/** Quebra (positivo) ou sobra (negativo) entre etiqueta do fornecedor e revisadeira. */
export function diferencaMetragem(
  rolo: Pick<RoloNaTela, "metragemFornecedorM" | "metragemRevisaoM">,
): number | null {
  if (rolo.metragemRevisaoM === null) return null;
  return arredondar4(rolo.metragemFornecedorM - rolo.metragemRevisaoM);
}

/** Valor financeiro do saldo restante (sem valor negativo). */
export function valorDoSaldo(rolo: {
  readonly metragemFornecedorM: number;
  readonly metragemRevisaoM: number | null;
  readonly movimentacoes: readonly Pick<MovimentacaoNaTela, "quantidadeM">[];
  readonly precoUnitario: number | null;
}): number | null {
  if (rolo.precoUnitario === null) return null;
  const saldo = Math.max(0, saldoDoRolo(rolo));
  return arredondar4(saldo * rolo.precoUnitario);
}

/** Valor financeiro total da metragem base do rolo. */
export function valorDaCompra(
  rolo: Pick<RoloNaTela, "metragemFornecedorM" | "metragemRevisaoM" | "precoUnitario">,
): number | null {
  if (rolo.precoUnitario === null) return null;
  return arredondar4(metragemBase(rolo) * rolo.precoUnitario);
}

/**
 * Gera o proximo CPF filho para desmembramento: "6851-R", "6851-R2", "6851-R3"...
 * Substitui a gambiarra de digitar "5664 R" na mao e depender de REGEXEXTRACT.
 */
export function proximoCpfFilho(numeroBase: number, cpfsExistentes: readonly string[]): string {
  const existentes = new Set(cpfsExistentes.map((c) => c.trim().toUpperCase()));
  const primeiro = `${numeroBase}-R`;
  if (!existentes.has(primeiro)) return primeiro;
  let indice = 2;
  while (existentes.has(`${numeroBase}-R${indice}`)) indice += 1;
  return `${numeroBase}-R${indice}`;
}

export type EstadoBalanco = "pendente" | "aguardando_2a" | "verificar" | "ok" | "ajustar";

/**
 * Classifica o estado da contagem dupla do balanco contra o saldo atual do rolo:
 * - pendente: nenhuma contagem lancada
 * - aguardando_2a: so a 1a contagem lancada
 * - verificar: 1a e 2a divergentes entre si
 * - ok: 1a == 2a == saldo atual (tolerancia de 1mm = 0,001 m)
 * - ajustar: 1a == 2a, mas difere do saldo atual -> pronto para gerar ajuste
 */
export function estadoDoBalanco(
  saldoAtualM: number,
  contagem1M: number | null,
  contagem2M: number | null,
): EstadoBalanco {
  if (contagem1M === null) return "pendente";
  if (contagem2M === null) return "aguardando_2a";
  if (Math.abs(contagem1M - contagem2M) > 0.001) return "verificar";
  if (Math.abs(contagem1M - saldoAtualM) <= 0.001) return "ok";
  return "ajustar";
}

export function ehRoloAtivo(
  rolo: Pick<RoloNaTela, "disponibilidade">,
): boolean {
  return rolo.disponibilidade !== "finalizado" && rolo.disponibilidade !== "desabilitado";
}

export type RoloSugeridoDaConferencia = {
  readonly metragemFornecedorM: number | null;
  readonly corFornecedor: string;
  readonly corAlpha: string;
};

/**
 * Gera a lista inicial de rolos a partir da conferencia de pedido feita na doca:
 * - Se `rolosRecebidos > 0`, cria exatamente essa quantidade de rolos (limitada
 *   ao teto do lote), distribuindo `metrosRecebidos` (ou a soma das cores) de
 *   forma exata para fechar o total sem erro de arredondamento, e atribuindo as
 *   cores proporcionalmente a quantidade de cada cor.
 * - Sem `rolosRecebidos`, cria 1 rolo por cor ativa ja preenchido com a
 *   quantidade da cor (ou `metrosRecebidos` quando houver uma unica cor).
 */
export function sugerirRolosDaConferencia(
  compra: Pick<ResumoCompraParaEntrada, "metrosRecebidos" | "rolosRecebidos" | "cores">,
): RoloSugeridoDaConferencia[] {
  const rolosInformados =
    compra.rolosRecebidos !== null && compra.rolosRecebidos > 0
      ? Math.min(Math.trunc(compra.rolosRecebidos), MAXIMO_ROLOS_POR_LOTE)
      : null;

  // Garante pelo menos 1 rolo por cor ativa: nunca colapsa varias cores num unico CPF.
  const qtdRolos =
    rolosInformados !== null
      ? Math.min(Math.max(rolosInformados, compra.cores.length), MAXIMO_ROLOS_POR_LOTE)
      : null;

  const somaCores = compra.cores.reduce((acc, c) => acc + (c.quantidade ?? 0), 0);
  const totalMetros =
    compra.metrosRecebidos !== null && compra.metrosRecebidos > 0
      ? compra.metrosRecebidos
      : somaCores > 0
        ? somaCores
        : null;

  if (qtdRolos !== null && (compra.cores.length === 0 || qtdRolos > compra.cores.length)) {
    // Atribui cores proporcionalmente as quantidades das cores ativas
    const coresPorSlot: { corFornecedor: string; corAlpha: string }[] = [];
    if (compra.cores.length === 1) {
      for (let i = 0; i < qtdRolos; i += 1) {
        coresPorSlot.push({
          corFornecedor: compra.cores[0].corFornecedor,
          corAlpha: compra.cores[0].corAlpha,
        });
      }
    } else if (compra.cores.length > 1) {
      const pesos = compra.cores.map((c) => (c.quantidade && c.quantidade > 0 ? c.quantidade : 1));
      const somaPesos = pesos.reduce((a, b) => a + b, 0);
      let restantes = qtdRolos;
      for (let idx = 0; idx < compra.cores.length; idx += 1) {
        const ehUltima = idx === compra.cores.length - 1;
        const cota = ehUltima
          ? restantes
          : Math.max(1, Math.min(restantes - (compra.cores.length - 1 - idx), Math.round((pesos[idx] / somaPesos) * qtdRolos)));
        for (let k = 0; k < cota && coresPorSlot.length < qtdRolos; k += 1) {
          coresPorSlot.push({
            corFornecedor: compra.cores[idx].corFornecedor,
            corAlpha: compra.cores[idx].corAlpha,
          });
        }
        restantes -= cota;
      }
    }

    // Distribui metragem total entre os N rolos fechando exatamente o total
    let acumulado = 0;
    const basePorRolo = totalMetros !== null ? Math.floor((totalMetros / qtdRolos) * 100) / 100 : null;
    return Array.from({ length: qtdRolos }, (_, i) => {
      const cor = coresPorSlot[i] ?? { corFornecedor: "", corAlpha: "" };
      let metragem: number | null = null;
      if (totalMetros !== null && basePorRolo !== null) {
        metragem = i === qtdRolos - 1 ? Math.round((totalMetros - acumulado) * 100) / 100 : basePorRolo;
        acumulado = Math.round((acumulado + metragem) * 100) / 100;
      }
      return {
        metragemFornecedorM: metragem,
        corFornecedor: cor.corFornecedor,
        corAlpha: cor.corAlpha,
      };
    });
  }

  if (compra.cores.length > 0) {
    const todasSemQuantidade = compra.cores.every((c) => c.quantidade === null || c.quantidade <= 0);
    if (todasSemQuantidade && totalMetros !== null) {
      let acumulado = 0;
      const basePorCor = Math.floor((totalMetros / compra.cores.length) * 100) / 100;
      return compra.cores.map((cor, i) => {
        const metragem =
          i === compra.cores.length - 1
            ? Math.round((totalMetros - acumulado) * 100) / 100
            : basePorCor;
        acumulado = Math.round((acumulado + metragem) * 100) / 100;
        return {
          metragemFornecedorM: metragem,
          corFornecedor: cor.corFornecedor,
          corAlpha: cor.corAlpha,
        };
      });
    }

    return compra.cores.map((cor) => ({
      metragemFornecedorM:
        compra.cores.length === 1 && compra.metrosRecebidos !== null && compra.metrosRecebidos > 0
          ? compra.metrosRecebidos
          : cor.quantidade !== null && cor.quantidade > 0
            ? cor.quantidade
            : null,
      corFornecedor: cor.corFornecedor,
      corAlpha: cor.corAlpha,
    }));
  }

  return [{ metragemFornecedorM: totalMetros, corFornecedor: "", corAlpha: "" }];
}

export type CorCompraParaGeracao = {
  readonly corFornecedor: string;
  readonly corAlpha: string;
  readonly quantidade: number | null;
  readonly chegou?: boolean;
  readonly reprovadaEm?: Date | null;
  /** Metros que a doca contou desta cor; nulo e "nao contaram". */
  readonly quantidadeRecebida?: number | null;
};

export type CompraParaGeracaoRolos = {
  readonly id: string;
  readonly fornecedorId: string;
  readonly chegadaEm?: Date | null;
  readonly notaFiscal: string;
  readonly notaFiscalUrl: string;
  readonly valor: number | null;
  readonly artigo: string;
  readonly descricao?: string;
  readonly colecao?: string;
  readonly codigoSistema: string;
  readonly composicoes: readonly string[];
  readonly metrosRecebidos: number | null;
  readonly rolosRecebidos: number | null;
  readonly cores: readonly CorCompraParaGeracao[];
};

export type RoloGeradoDaCompra = {
  readonly cpf: string;
  readonly numeroBase: number;
  readonly compraId: string;
  readonly fornecedorId: string;
  readonly dataEntrada: Date;
  readonly notaFiscal: string;
  readonly notaFiscalUrl: string;
  readonly romaneio: "";
  readonly endereco: "";
  readonly artigo: string;
  readonly descricao: string;
  readonly colecao: string;
  readonly composicao: string;
  readonly codigoTecidoAlpha: string;
  readonly precoUnitario: number | null;
  readonly corFornecedor: string;
  readonly corAlpha: string;
  readonly metragemFornecedorM: number;
  readonly disponibilidade: "disponivel";
  readonly qualidade: "aprovado";
  readonly localizacao: "almoxarifado";
};

/**
 * Gera os rolos fisicos prontos para gravacao a partir de uma Compra concluida
 * na conferencia:
 * - Reutiliza os campos da Compra sem redigitacao (NF, fornecedor, preco,
 *   artigo, codigo Alpha, composicao).
 * - Considera apenas cores ativas (`reprovadaEm === null`). Se houver cores
 *   com `chegou === true`, usa essas; senao usa todas as ativas.
 * - Gera pelo menos 1 CPF sequencial por cor (ou distribui `rolosRecebidos`
 *   quando maior que a quantidade de cores).
 * - Nasce com `endereco: ""` e `romaneio: ""` para preenchimento manual.
 */
export function gerarRolosDaCompra(
  compra: CompraParaGeracaoRolos,
  primeiroCpf: number,
  dataEntradaPadrao = new Date(),
): RoloGeradoDaCompra[] {
  const coresAtivas = compra.cores.filter(
    (c) => c.reprovadaEm === null || c.reprovadaEm === undefined,
  );
  const coresChegadas = coresAtivas.filter((c) => c.chegou === true);
  const coresUsadas = coresChegadas.length > 0 ? coresChegadas : coresAtivas;

  // Contada por cor, cada cor de pe vira um rolo com os metros DELA: a
  // reprovada ja saiu de coresUsadas, e com ela os metros que trouxe. Cor
  // contada em zero nao chegou e nao vira rolo vazio.
  const porCor = coresUsadas.some((c) => c.quantidadeRecebida != null);
  const sugeridos = porCor
    ? coresUsadas
        .filter((c) => c.quantidadeRecebida == null || c.quantidadeRecebida > 0)
        .map((c) => ({
          metragemFornecedorM: c.quantidadeRecebida ?? c.quantidade,
          corFornecedor: c.corFornecedor,
          corAlpha: c.corAlpha,
        }))
    : sugerirRolosDaConferencia({
        metrosRecebidos: compra.metrosRecebidos,
        rolosRecebidos: compra.rolosRecebidos,
        cores: coresUsadas,
      });

  const dataEntrada = compra.chegadaEm ?? dataEntradaPadrao;
  const composicao = compra.composicoes.join(" / ");
  const descricao = compra.descricao ?? "";
  const colecao = compra.colecao ?? "";

  return sugeridos.map((item, idx) => {
    const numeroBase = primeiroCpf + idx;
    return {
      cpf: String(numeroBase),
      numeroBase,
      compraId: compra.id,
      fornecedorId: compra.fornecedorId,
      dataEntrada,
      notaFiscal: compra.notaFiscal,
      notaFiscalUrl: compra.notaFiscalUrl,
      romaneio: "",
      endereco: "",
      artigo: compra.artigo,
      descricao,
      colecao,
      composicao,
      codigoTecidoAlpha: compra.codigoSistema,
      precoUnitario: compra.valor,
      corFornecedor: item.corFornecedor,
      corAlpha: item.corAlpha,
      metragemFornecedorM: item.metragemFornecedorM ?? 0,
      disponibilidade: "disponivel",
      qualidade: "aprovado",
      localizacao: "almoxarifado",
    };
  });
}

const PADRAO_CPF_ROLO = /^\d+(?:-R\d*)?$/;

/**
 * Extrai e normaliza o CPF de um rolo a partir de QR Code ou texto digitado:
 * - "BB-ROLO:6851", "BB-ROLO:6851-R"
 * - URL com ?qr=6851 ou &qr=6851-R
 * - CPF direto "6851" ou "6851-R"
 */
export function extrairCpfDoQr(valor: string): string | null {
  if (typeof valor !== "string") return null;
  const limpo = valor.trim();
  if (limpo === "") return null;

  let candidato = limpo;

  if (/^bb-rolo:/i.test(candidato)) {
    candidato = candidato.slice("bb-rolo:".length).trim();
  } else {
    const matchQuery = candidato.match(/(?:^|[?&])qr=([^&#]+)/i);
    if (matchQuery) {
      try {
        candidato = decodeURIComponent(matchQuery[1]).trim();
      } catch {
        candidato = matchQuery[1].trim();
      }
      if (/^bb-rolo:/i.test(candidato)) {
        candidato = candidato.slice("bb-rolo:".length).trim();
      }
    }
  }

  const normalizado = candidato.trim().toUpperCase();
  return PADRAO_CPF_ROLO.test(normalizado) ? normalizado : null;
}

// ---------------------------------------------------------------------------
// Schemas Zod (validacao compartilhada entre cliente e servidor)
// ---------------------------------------------------------------------------

const textoCurto = (max = 160) => z.string().trim().max(max);
const numeroPositivo = z.number().finite().positive("Informe um valor maior que zero");
const numeroOpcionalPositivo = z.number().finite().positive("Informe um valor maior que zero").nullable();
const numeroOpcionalNaoNegativo = z.number().finite().min(0, "O valor não pode ser negativo").nullable();

export const ItemEntradaRoloSchema = z.object({
  metragemFornecedorM: numeroPositivo,
  larguraPadraoM: numeroOpcionalPositivo.optional().default(null),
  // Teto de 9999,999: o Decimal(8,3) do banco. Acima disso a gravacao estouraria.
  pesoKg: z.number().finite().positive("Informe um valor maior que zero").max(9999.999, "Peso acima de 9999,999 kg").nullable().optional().default(null),
  lote: textoCurto(80).optional().default(""),
  numeroRoloFornecedor: textoCurto(80).optional().default(""),
  corFornecedor: textoCurto(120).optional().default(""),
  corAlpha: textoCurto(120).optional().default(""),
  endereco: textoCurto(40).optional().default(""),
});

export const EntradaRolosLoteSchema = z.object({
  primeiroCpf: z.number().int().min(1).max(MAXIMO_CPF).optional(),
  compraId: z.string().uuid().nullable().optional().default(null),
  fornecedorNome: textoCurto(160).optional().default(""),
  dataEntrada: z.coerce.date().optional(),
  notaFiscal: textoCurto(80).optional().default(""),
  notaFiscalUrl: z
    .string()
    .trim()
    .refine((v) => v === "" || CAMINHO_NOTA.test(v), "Arquivo de nota fiscal inválido")
    .optional()
    .default(""),
  artigo: z.string().trim().min(1, "Informe o artigo do tecido").max(160),
  descricao: textoCurto(200).optional().default(""),
  colecao: textoCurto(120).optional().default(""),
  composicao: textoCurto(200).optional().default(""),
  codigoTecidoAlpha: textoCurto(80).optional().default(""),
  precoUnitario: numeroOpcionalNaoNegativo.optional().default(null),
  rolos: z
    .array(ItemEntradaRoloSchema)
    .min(1, "Adicione ao menos um rolo para dar entrada")
    .max(MAXIMO_ROLOS_POR_LOTE, `Máximo de ${MAXIMO_ROLOS_POR_LOTE} rolos por entrada`),
});

export type DadosEntradaLote = z.infer<typeof EntradaRolosLoteSchema>;

// Os dados do pedido e do tecido editados no visor do rolo: os mesmos campos e
// limites da entrada, para a edicao nao aceitar o que a entrada recusaria.
export const DadosRoloSchema = EntradaRolosLoteSchema.pick({
  fornecedorNome: true,
  notaFiscal: true,
  artigo: true,
  descricao: true,
  colecao: true,
  composicao: true,
  codigoTecidoAlpha: true,
  precoUnitario: true,
}).extend({
  ...ItemEntradaRoloSchema.pick({
    larguraPadraoM: true,
    pesoKg: true,
    lote: true,
    numeroRoloFornecedor: true,
    corFornecedor: true,
    corAlpha: true,
  }).shape,
  dataEntrada: z.coerce.date(),
});

export const RevisaoRoloSchema = z.object({
  metragemRevisaoM: numeroPositivo,
  larguraRevisaoM: numeroOpcionalPositivo.optional().default(null),
  qualidade: z.enum(["analise", "revisar", "aprovado", "aprovado_restricao", "reprovado", "devolvido", "finalizado"]),
  codigoAvaria: z
    .string()
    .trim()
    .refine((v) => v === "" || ehCodigoAvaria(v), "Código de avaria inválido")
    .optional()
    .default(""),
  descricaoAvaria: textoCurto(500).optional().default(""),
  revisor: textoCurto(100).optional().default(""),
  evidenciaUrl: z
    .string()
    .trim()
    .refine((v) => v === "" || CAMINHO_CROQUI.test(v), "Imagem de evidência inválida")
    .optional()
    .default(""),
});

export type DadosRevisaoRolo = z.infer<typeof RevisaoRoloSchema>;

export const StatusRoloSchema = z.object({
  disponibilidade: z.enum([
    "disponivel",
    "penhorado_completo",
    "penhorado_sobra",
    "pilotos",
    "devolvido",
    "finalizado",
    "desabilitado",
  ]),
  localizacao: z.enum([
    "area_espera",
    "laboratorio",
    "almoxarifado",
    "penhora_almoxarifado",
    "corte",
    "finalizado",
  ]),
  endereco: textoCurto(40).optional().default(""),
});

export type DadosStatusRolo = z.infer<typeof StatusRoloSchema>;

export const BaixaRoloSchema = z
  .object({
    tipo: z.enum(["producao", "piloto", "devolucao", "ajuste"]),
    quantidadeM: z.number().finite().refine((n) => n !== 0, "A quantidade não pode ser zero"),
    ordemNumero: textoCurto(40).nullable().optional().default(null),
    referenciaOc: textoCurto(80).optional().default(""),
    observacao: textoCurto(300).optional().default(""),
  })
  .refine((d) => d.tipo === "ajuste" || d.quantidadeM > 0, {
    message: "Somente ajustes de balanço podem ter quantidade negativa",
    path: ["quantidadeM"],
  });

export type DadosBaixaRolo = z.infer<typeof BaixaRoloSchema>;

export const DesmembrarRoloSchema = z.object({
  quantidadeM: numeroPositivo,
  qualidade: z
    .enum(["analise", "revisar", "aprovado", "aprovado_restricao", "reprovado", "devolvido", "finalizado"])
    .default("aprovado_restricao"),
  disponibilidade: z
    .enum(["disponivel", "penhorado_completo", "penhorado_sobra", "pilotos", "devolvido", "finalizado", "desabilitado"])
    .default("disponivel"),
  localizacao: z
    .enum(["area_espera", "laboratorio", "almoxarifado", "penhora_almoxarifado", "corte", "finalizado"])
    .default("almoxarifado"),
  endereco: textoCurto(40).optional().default(""),
  observacao: textoCurto(300).optional().default(""),
});

export type DadosDesmembrarRolo = z.infer<typeof DesmembrarRoloSchema>;

export const ContagemBalancoSchema = z.object({
  referenciaAno: z.number().int().min(2020).max(2100),
  contagem1M: numeroOpcionalNaoNegativo,
  responsavel1: textoCurto(100).optional().default(""),
  contagem2M: numeroOpcionalNaoNegativo,
  responsavel2: textoCurto(100).optional().default(""),
});

export type DadosContagemBalanco = z.infer<typeof ContagemBalancoSchema>;

export const SetorEstoqueSchema = z.object({
  rotulo: z.string().trim().min(1, "Informe o nome do setor.").max(60),
  cor: z.string().trim().min(1).max(20).default("azul"),
});

export type DadosSetorEstoque = z.infer<typeof SetorEstoqueSchema>;

export const AtualizarRomaneioEnderecoSchema = z.object({
  romaneio: z.string().trim().max(80).optional(),
  endereco: z.string().trim().max(80).optional(),
});

export type DadosRomaneioEndereco = z.infer<typeof AtualizarRomaneioEnderecoSchema>;

export const MoverSetorRoloSchema = z.object({
  setorId: z.string().trim().min(1, "Escolha o setor de destino."),
  endereco: z.string().trim().max(80).optional(),
  metragemAtualM: z
    .number()
    .finite()
    .min(0, "A metragem atual não pode ser negativa.")
    .max(100_000, "Metragem atual fora do limite.")
    .optional(),
});

export type DadosMoverSetorRolo = z.infer<typeof MoverSetorRoloSchema>;
