"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Check, CirclePlus, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { sugestoes } from "@/lib/busca";
import { criarCompra, editarCompra, enviarAmostra } from "@/lib/acoes-compras";
import {
  FRETES,
  MAXIMO_CORES,
  MAXIMO_LINHAS,
  TIPOS,
  ehTipoDeCompra,
  formatarQuantidadeDoPedido,
  campoEhLargo,
  quantidadeTotal,
  rotuloDoCampo,
  totalDoPedido,
  type CompraNaTela,
  type FornecedorNaTela,
} from "@/lib/compras";
import { formatarReais, paraInputData, deInputData } from "@/lib/format";
import { cn } from "@/lib/utils";

// Uma cor como o formulario a edita: tudo texto, porque e o que o <input>
// devolve. O numero so se forma na fronteira, em compras.ts — guardar number
// aqui faria "1," virar "1" no meio da digitacao.
type CorNoFormulario = {
  corFornecedor: string;
  corAlpha: string;
  quantidade: string;
  chegou: boolean;
  amostraUrl: string | null;
  amostraAlt: string;
};

const CalFaz = (): CorNoFormulario => ({
  corFornecedor: "",
  corAlpha: "",
  quantidade: "",
  chegou: false,
  amostraUrl: null,
  amostraAlt: "",
});

const numero = (n: number | null) => (n === null ? "" : String(n).replace(".", ","));

/**
 * As tres partes da folha, uma de cada vez.
 *
 * A planilha cabe numa folha de papel porque papel e largo; na tela, tudo de
 * uma vez virava um rolo de vinte campos em que ninguem achava o que faltava
 * preencher. Sao os mesmos blocos da planilha, na mesma ordem.
 */
const PASSOS = ["Artigo", "Cores", "Negociação"] as const;

function doPedido(c: CompraNaTela | undefined, proximoNumero: number) {
  return {
    // Numa folha nova, o proximo numero livre ja vem escrito — e proposta, nao
    // trava: quem lanca hoje um pedido que o fornecedor ja chama de 312
    // escreve 312 por cima.
    numero: String(c?.numero ?? proximoNumero),
    tipo: c?.tipo ?? "tecido",
    artigo: c?.artigo ?? "",
    codigoSistema: c?.codigoSistema ?? "",
    colecao: c?.colecao ?? "",
    fornecedor: c?.fornecedor ?? "",
    valor: numero(c?.valor ?? null),
    freteModo: c?.freteModo ?? "",
    freteValor: numero(c?.freteValor ?? null),
    formaPagamento: c?.formaPagamento ?? "",
    condicoesPagamento: c?.condicoesPagamento ?? "",
    prazo: c?.prazo ?? "",
    chegadaEm: paraInputData(c?.chegadaEm ?? null),
    pedidoAlpha: c?.pedidoAlpha ?? "",
    // Nao tem campo na folha: entra no estado so para voltar inteiro na
    // gravacao. Sem ele, o default "" do schema apagaria pelo lapis o anexo
    // que o modal da nota guardou.
    notaFiscalUrl: c?.notaFiscalUrl ?? "",
    notaFiscal: c?.notaFiscal ?? "",
  };
}

/**
 * Uma lista de linhas curtas do artigo (composicoes, gramaturas).
 *
 * O rotulo e do grupo e cada linha diz o seu numero no nome acessivel: sem
 * isso, seis campos iguais chamados "Composicoes" nao se distinguem em leitor
 * de tela nenhum.
 */
function LinhasDoArtigo({
  rotulo,
  singular,
  exemplo,
  linhas,
  aoMudar,
}: {
  rotulo: string;
  // Escrito e nao derivado do plural: "composicoes" sem "es" nao vira
  // "composicao" em regra nenhuma que valha a pena manter.
  singular: string;
  exemplo: string;
  linhas: string[];
  aoMudar: (linhas: string[]) => void;
}) {
  // Um campo sempre na tela, como na planilha: lista vazia e pedido que ainda
  // nao descreveu o fio, nao pedido sem onde descrever. A linha em branco o
  // servidor descarta, entao mostra-la nao grava nada.
  const mostradas = linhas.length === 0 ? [""] : linhas;

  return (
    <fieldset className="flex flex-col gap-gutter-sm">
      <legend className="font-body text-label-sm text-on-surface-variant">{rotulo}</legend>

      {mostradas.map((linha, i) => (
        <div key={i} className="flex items-center gap-gutter-sm">
          <Input
            aria-label={`${rotulo}, linha ${i + 1}`}
            placeholder={exemplo}
            value={linha}
            onChange={(e) => aoMudar(mostradas.map((l, j) => (j === i ? e.target.value : l)))}
            className="flex-1 min-w-0"
          />
          {/* O "+" fica so na primeira: e o campo padrao que convida a somar
              outro. Nas de baixo o botao e o de tirar — duas setas de somar na
              mesma coluna nao dizem qual soma onde. */}
          {i === 0 ? (
            <Button
              variant="icon"
              size="icon"
              disabled={mostradas.length >= MAXIMO_LINHAS}
              onClick={() => aoMudar([...mostradas, ""])}
              aria-label={`Adicionar ${singular}`}
            >
              <Plus className="size-[16px]" aria-hidden />
            </Button>
          ) : (
            <Button
              variant="icon"
              size="icon"
              onClick={() => aoMudar(mostradas.filter((_, j) => j !== i))}
              aria-label={`Tirar a ${singular} ${i + 1}`}
            >
              <X className="size-[16px]" aria-hidden />
            </Button>
          )}
        </div>
      ))}
    </fieldset>
  );
}

export function DialogoCompra({
  compra,
  fornecedores,
  proximoNumero,
  abrirDeImediato = false,
  aoGravar,
  aoFechar,
}: {
  compra?: CompraNaTela;
  fornecedores: readonly FornecedorNaTela[];
  proximoNumero: number;
  abrirDeImediato?: boolean;
  aoGravar: () => void;
  aoFechar?: () => void;
}) {
  const dialogo = useRef<HTMLDialogElement>(null);
  // Proprio desta instancia: o dialogo de criar e o de editar vivem na mesma
  // pagina, e dois <datalist> com o mesmo id deixariam um deles sem sugestao.
  const listaFornecedores = useId();
  const [aberto, setAberto] = useState(abrirDeImediato);
  const [campos, setCampos] = useState(() => doPedido(compra, proximoNumero));
  const [composicoes, setComposicoes] = useState<string[]>(() => [...(compra?.composicoes ?? [])]);
  const [gramaturas, setGramaturas] = useState<string[]>(() => [...(compra?.gramaturas ?? [])]);
  const [cores, setCores] = useState<CorNoFormulario[]>(() =>
    compra === undefined
      ? [CalFaz()]
      : compra.cores.map((c) => ({
          corFornecedor: c.corFornecedor,
          corAlpha: c.corAlpha,
          quantidade: numero(c.quantidade),
          chegou: c.chegou,
          amostraUrl: c.amostraUrl,
          amostraAlt: c.amostraAlt,
        })),
  );
  const [passo, setPasso] = useState(0);
  const [erros, setErros] = useState<string[]>([]);
  const [gravando, setGravando] = useState(false);
  const [enviando, setEnviando] = useState<number | null>(null);

  // <dialog> nativo, como o resto do sistema: Esc, prisao de foco e inert do
  // fundo vem do navegador.
  useEffect(() => {
    const el = dialogo.current;
    if (!el) return;
    if (aberto && !el.open) el.showModal();
    if (!aberto && el.open) el.close();
  }, [aberto]);

  const fechar = () => {
    setAberto(false);
    setErros([]);
    // Volta para o comeco: reabrir no passo 3, onde o ultimo pedido parou,
    // esconderia o artigo do pedido novo atras de dois cliques.
    setPasso(0);
    aoFechar?.();
  };

  const mudar = (campo: keyof typeof campos, valor: string) => setCampos((c) => ({ ...c, [campo]: valor }));

  const mudarCor = (i: number, mudanca: Partial<CorNoFormulario>) =>
    setCores((cs) => cs.map((c, j) => (j === i ? { ...c, ...mudanca } : c)));

  const enviarImagem = async (i: number, arquivo: File) => {
    setEnviando(i);
    const dados = new FormData();
    dados.set("imagem", arquivo);
    const r = await enviarAmostra(dados);
    setEnviando(null);
    if (r.ok) mudarCor(i, { amostraUrl: r.url });
    else setErros([r.erro]);
  };

  // O <select> so oferece os dois, mas campos.tipo e string: estreita aqui, uma
  // vez, em vez de cada uso supor.
  const tipo = ehTipoDeCompra(campos.tipo) ? campos.tipo : "tecido";
  const tecido = tipo === "tecido";
  // Os rotulos vem da mesma lista que o visor percorre: renomear um campo
  // aqui renomeia nos dois, e campo novo nasce com rotulo nos dois.
  const rotulo = (chave: Parameters<typeof rotuloDoCampo>[0]) => rotuloDoCampo(chave, tipo);

  const gravar = async () => {
    setGravando(true);
    setErros([]);
    const entrada = {
      ...campos,
      // Aviamento nao tem fio nem gramatura: o servidor tambem limpa, mas
      // mandar o que a tela escondeu faria a recusa de outro campo voltar com
      // os dois preenchidos de novo.
      composicoes: tecido ? composicoes : [],
      gramaturas: tecido ? gramaturas : [],
      chegadaEm: deInputData(campos.chegadaEm),
      cores: cores.map((c) => ({
        corFornecedor: c.corFornecedor,
        corAlpha: c.corAlpha,
        quantidade: c.quantidade,
        chegou: c.chegou,
        amostraUrl: c.amostraUrl,
        amostraAlt: c.amostraAlt,
      })),
    };
    const r = compra === undefined ? await criarCompra(entrada) : await editarCompra(compra.id, entrada);
    setGravando(false);
    if (!r.ok) {
      setErros(r.erros);
      return;
    }
    if (compra === undefined) {
      setCampos(doPedido(undefined, proximoNumero));
      setComposicoes([]);
      setGramaturas([]);
      setCores([CalFaz()]);
      setPasso(0);
    }
    setAberto(false);
    aoGravar();
  };

  // O total que a folha mostra embaixo, como na planilha. Derivado do que esta
  // digitado agora, nao do que foi gravado: quem confere o pedido precisa ver
  // a conta fechar antes de salvar.
  const comoNumero = (t: string) => {
    const n = Number(t.replace(/\./g, "").replace(",", "."));
    return t.trim() === "" || Number.isNaN(n) ? null : n;
  };
  const coresEmNumero = cores.map((c) => ({ quantidade: comoNumero(c.quantidade) }));
  const total = totalDoPedido({
    valor: comoNumero(campos.valor),
    freteModo: campos.freteModo === "" ? null : campos.freteModo,
    freteValor: comoNumero(campos.freteValor),
    cores: coresEmNumero,
  });

  // O que cada passo ainda deve. E a mesma exigencia do schema, escrita aqui
  // so para a trilha marcar o que falta: quem recusa continua sendo o
  // servidor. A negociacao nao tem campo obrigatorio — nada a dever.
  const prontos = [
    campos.artigo.trim() !== "" && campos.fornecedor.trim() !== "",
    cores.length > 0 && cores.every((c) => c.corFornecedor.trim() !== ""),
    true,
  ];

  // O certo so aparece no passo que ficou para tras com o que devia
  // preenchido. Marcar tambem o que ninguem abriu ainda — a negociacao, que
  // nao exige campo nenhum — faria a trilha dizer "pronto" sobre pedido em
  // branco.
  const concluidos = prontos.map((p, i) => p && i < passo);

  return (
    <>
      {abrirDeImediato ? null : (
        <Button
          onClick={() => {
            // Semeia de novo ao abrir: depois de gravar, a pagina recarrega e
            // traz outro proximoNumero: sem isto a folha seguinte proporia o
            // numero que o pedido anterior acabou de levar.
            setCampos(doPedido(undefined, proximoNumero));
            setAberto(true);
          }}
        >
          <Plus className="size-[18px]" aria-hidden />
          Novo pedido
        </Button>
      )}

      <dialog
        ref={dialogo}
        onClose={fechar}
        aria-labelledby="dialogo-compra-titulo"
        className="m-auto w-[min(52rem,92vw)] max-h-[90vh] bg-surface-container-lowest text-on-surface rounded-md p-0 backdrop:bg-inverse-surface/40 open:flex flex-col"
      >
        <div className="flex items-center justify-between gap-gutter-md border-b border-outline-variant px-gutter-lg py-gutter-md">
          <div className="flex items-baseline gap-gutter-sm min-w-0">
            <h2 id="dialogo-compra-titulo" className="font-headline text-headline-md">
              Pedido
            </h2>
            {/* Mais baixo que um campo de folha: e um numero de quatro
                digitos no alto do titulo, e com a altura de toque cheia ele
                empurrava o cabecalho inteiro para baixo. */}
            <Input
              aria-label="Número do pedido"
              inputMode="numeric"
              value={campos.numero}
              onChange={(e) => mudar("numero", e.target.value.replace(/\D/g, ""))}
              className="w-20 min-h-0 h-9 py-1 font-mono text-mono-sm"
            />
            {compra === undefined ? null : (
              <span className="font-body text-body-md text-on-surface-variant truncate">· {compra.artigo}</span>
            )}
          </div>
          <Button variant="icon" size="icon" onClick={fechar} aria-label="Fechar">
            <X className="size-[18px]" aria-hidden />
          </Button>
        </div>

        <div className="flex-1 min-h-0 flex flex-col sm:flex-row">
          {/* A trilha. Clicavel de proposito: na edicao, quem vem corrigir uma
              cor nao deve atravessar o pedido inteiro para chegar nela. */}
          <ol className="flex sm:flex-col gap-gutter-xs shrink-0 sm:w-52 border-b sm:border-b-0 sm:border-r border-outline-variant px-gutter-md py-gutter-sm sm:py-gutter-md">
            {PASSOS.map((nome, i) => (
              <li key={nome} className="flex-1 sm:flex-none">
                <button
                  type="button"
                  onClick={() => setPasso(i)}
                  aria-current={passo === i ? "step" : undefined}
                  className={cn(
                    "flex w-full items-center gap-gutter-sm min-h-touch rounded-sm px-gutter-xs font-body text-label-lg",
                    passo === i ? "text-on-surface" : "text-on-surface-variant hover:text-on-surface",
                  )}
                >
                  <span
                    aria-hidden
                    className={cn(
                      "grid place-items-center size-7 shrink-0 rounded-full border font-body text-label-sm",
                      concluidos[i]
                        ? "bg-primary text-on-primary border-primary"
                        : passo === i
                          ? "border-primary text-primary"
                          : "border-outline-variant",
                    )}
                  >
                    {concluidos[i] ? <Check className="size-[16px]" /> : i + 1}
                  </span>
                  {/* O estado vai escrito e nao so no circulo: um check verde
                      sozinho nao diz "pronto" para quem usa leitor de tela. */}
                  <span className="truncate">{nome}</span>
                  <span className="sr-only">{concluidos[i] ? ", pronto" : `, passo ${i + 1}`}</span>
                </button>
              </li>
            ))}
          </ol>

          <div
            role="group"
            aria-label={`Passo ${passo + 1} de ${PASSOS.length}: ${PASSOS[passo]}`}
            className="flex-1 overflow-y-auto px-gutter-lg py-gutter-md flex flex-col gap-gutter-lg"
          >
            {/* Fora dos passos de proposito: a recusa pode ser de um campo
                que esta em outra aba, e escondida com ele ninguem a leria. */}
            {erros.length === 0 ? null : (
              <ul role="alert" className="flex flex-col gap-gutter-xs rounded-sm bg-error-container text-on-error-container px-gutter-md py-gutter-sm font-body text-body-md">
                {erros.map((e) => (
                  <li key={e}>{e}</li>
                ))}
              </ul>
            )}

            {/* O artigo, como no alto da planilha. */}
            {passo !== 0 ? null : (
            <section className="flex flex-col gap-gutter-lg">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md">
              {/* Primeiro campo da folha: ele decide o que o resto pergunta —
                  tecido tem fio e gramatura e se compra por metro, aviamento
                  nao tem fio e se compra por peca. */}
              <Field label={rotulo("tipo")} obrigatorio>
                {(props) => (
                  <Select {...props} value={campos.tipo} onChange={(e) => mudar("tipo", e.target.value)}>
                    {TIPOS.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.nome}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
              <Field label={rotulo("artigo")} obrigatorio>
                {(props) => (
                  <Input {...props} value={campos.artigo} onChange={(e) => mudar("artigo", e.target.value)} />
                )}
              </Field>
              <Field label={rotulo("codigoSistema")}>
                {(props) => (
                  <Input {...props} value={campos.codigoSistema} onChange={(e) => mudar("codigoSistema", e.target.value)} />
                )}
              </Field>
              <Field label={rotulo("colecao")}>
                {(props) => (
                  <Input {...props} value={campos.colecao} onChange={(e) => mudar("colecao", e.target.value)} />
                )}
              </Field>
                <Field label={rotulo("fornecedor")} obrigatorio>
                  {(props) => (
                    <>
                      {/* <datalist> nativo: sugere sem roubar a digitacao, e
                          quem escrever nome que ainda nao existe cadastra ao
                          salvar, em vez de ser barrado por uma lista fechada. */}
                      <Input
                        {...props}
                        list={listaFornecedores}
                        value={campos.fornecedor}
                        onChange={(e) => mudar("fornecedor", e.target.value)}
                      />
                      {/* Tres, e so depois de digitar: o cadastro da casa passa
                          de mil nomes, e a lista inteira aberta ao focar o campo
                          rolava mais do que digitar o nome inteiro. */}
                      <datalist id={listaFornecedores}>
                        {sugestoes(fornecedores, campos.fornecedor, (f) => f.nome).map((f) => (
                          <option key={f.id} value={f.nome} />
                        ))}
                      </datalist>
                    </>
                  )}
                </Field>
                <Field label={rotulo("valor")}>
                  {(props) => (
                    <Input {...props} inputMode="decimal" value={campos.valor} onChange={(e) => mudar("valor", e.target.value)} />
                  )}
                </Field>
              </div>

              {/* So no tecido: a composicao de um ziper e pergunta que faz
                  alguem inventar resposta. Lado a lado porque sao os dois
                  campos padrao da planilha, na mesma faixa; o que o "+"
                  acrescenta desce abaixo do seu. */}
              {!tecido ? null : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                  <LinhasDoArtigo
                    rotulo={rotulo("composicoes")}
                    singular="composição"
                    exemplo="67% poliéster"
                    linhas={composicoes}
                    aoMudar={setComposicoes}
                  />
                  <LinhasDoArtigo
                    rotulo={rotulo("gramaturas")}
                    singular="gramatura"
                    exemplo="180 g/m²"
                    linhas={gramaturas}
                    aoMudar={setGramaturas}
                  />
                </div>
              )}
            </section>
            )}

            {/* As cores. Na planilha sao seis vagas fixas; aqui a lista cresce. */}
            {passo !== 1 ? null : (
            <section className="flex flex-col gap-gutter-sm">
              <ul className="flex flex-col gap-gutter-sm">
                {cores.map((cor, i) => (
                  <li
                    key={i}
                    className="flex flex-wrap items-end gap-gutter-sm border border-outline-variant rounded-sm p-gutter-sm"
                  >
                    {/* Fora do Field de proposito: nao e input rotulado, e um
                        seletor de arquivo que vira previa. O <label> em volta do
                        input ja da o nome acessivel, e o Field so acrescentaria
                        um segundo rotulo para o mesmo controle. */}
                    {cor.amostraUrl === null ? (
                      <label className="flex items-center justify-center w-24 h-20 shrink-0 rounded-sm border border-dashed border-outline-variant cursor-pointer font-body text-label-sm text-on-surface-variant">
                        {enviando === i ? "Enviando…" : `Amostra ${i + 1}`}
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          className="sr-only"
                          onChange={(e) => {
                            const a = e.target.files?.[0];
                            if (a) void enviarImagem(i, a);
                            // Sem isto, escolher o mesmo arquivo de novo depois
                            // de tirar a amostra nao dispara change nenhum.
                            e.target.value = "";
                          }}
                        />
                      </label>
                    ) : (
                      <span className="relative block w-24 h-20 shrink-0">
                        {/* <img> e nao next/image: o cofre e uma rota propria
                            atras de sessao, e o otimizador do Next nao
                            atravessa essa porta — a amostra voltava 404. */}
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={cor.amostraUrl}
                          alt={cor.amostraAlt === "" ? `Amostra da cor ${i + 1}` : cor.amostraAlt}
                          className="absolute inset-0 w-full h-full object-cover rounded-sm"
                        />
                        <Button
                          variant="icon"
                          size="icon"
                          onClick={() => mudarCor(i, { amostraUrl: null })}
                          aria-label={`Tirar a amostra da cor ${i + 1}`}
                          className="absolute right-0 top-0 w-7 h-7"
                        >
                          <X className="size-[14px]" aria-hidden />
                        </Button>
                      </span>
                    )}

                    <Field label={rotulo("corFornecedor")} className="flex-1 min-w-40" obrigatorio>
                      {(props) => (
                        <Input {...props}
                          value={cor.corFornecedor}
                          onChange={(e) => mudarCor(i, { corFornecedor: e.target.value })}
                        />
                      )}
                    </Field>
                    <Field label={rotulo("corAlpha")} className="flex-1 min-w-40">
                      {(props) => (
                        <Input {...props} value={cor.corAlpha} onChange={(e) => mudarCor(i, { corAlpha: e.target.value })} />
                      )}
                    </Field>
                    <Field label={rotulo("quantidade")} className="w-28">
                      {(props) => (
                        <Input {...props}
                          inputMode="decimal"
                          value={cor.quantidade}
                          onChange={(e) => mudarCor(i, { quantidade: e.target.value })}
                        />
                      )}
                    </Field>

                    <label className="flex items-center gap-gutter-xs min-h-touch shrink-0 font-body text-label-lg">
                      <input
                        type="checkbox"
                        checked={cor.chegou}
                        onChange={(e) => mudarCor(i, { chegou: e.target.checked })}
                        className="size-5"
                      />
                      Chegou
                    </label>

                    <Button
                      variant="icon"
                      size="icon"
                      // A ultima nao se tira: pedido sem cor nenhuma o servidor
                      // recusa, e e melhor o botao nao existir do que a recusa
                      // chegar depois de preencher tudo.
                      disabled={cores.length === 1}
                      onClick={() => setCores((cs) => cs.filter((_, j) => j !== i))}
                      aria-label={`Tirar a cor ${i + 1}`}
                    >
                      <X className="size-[16px]" aria-hidden />
                    </Button>
                  </li>
                ))}
              </ul>

              <Button
                variant="secondary"
                size="sm"
                disabled={cores.length >= MAXIMO_CORES}
                onClick={() => setCores((cs) => [...cs, CalFaz()])}
                className="self-start"
              >
                <CirclePlus className="size-[18px]" aria-hidden />
                Adicionar cor
              </Button>
            </section>
            )}

            {/* A negociacao, como na faixa de baixo da planilha. */}
            {passo !== 2 ? null : (
            <section className="flex flex-col gap-gutter-sm">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md">
                <Field label={rotulo("freteModo")} ajuda={FRETES.find((f) => f.id === campos.freteModo)?.ajuda}>
                  {(props) => (
                    <Select {...props} value={campos.freteModo} onChange={(e) => mudar("freteModo", e.target.value)}>
                      <option value="">A negociar</option>
                      {FRETES.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.nome}
                        </option>
                      ))}
                    </Select>
                  )}
                </Field>
                <Field label={rotulo("freteValor")}>
                  {(props) => (
                    <Input {...props}
                      inputMode="decimal"
                      value={campos.freteValor}
                      onChange={(e) => mudar("freteValor", e.target.value)}
                    />
                  )}
                </Field>
                <Field label={rotulo("prazo")}>
                  {(props) => (
                    <Input {...props} value={campos.prazo} onChange={(e) => mudar("prazo", e.target.value)} />
                  )}
                </Field>
                <Field label={rotulo("formaPagamento")}>
                  {(props) => (
                    <Input {...props} value={campos.formaPagamento} onChange={(e) => mudar("formaPagamento", e.target.value)} />
                  )}
                </Field>
                <Field
                  label={rotulo("condicoesPagamento")}
                  className={cn(campoEhLargo("condicoesPagamento") && "sm:col-span-2")}
                >
                  {(props) => (
                    <Textarea {...props}
                      value={campos.condicoesPagamento}
                      onChange={(e) => mudar("condicoesPagamento", e.target.value)}
                      // Sem alca: arrastada, ela estica o campo para fora da
                      // coluna e desalinha a faixa inteira da negociacao.
                      className="resize-none"
                    />
                  )}
                </Field>
                <Field label={rotulo("chegadaEm")}>
                  {(props) => (
                    <Input {...props} type="date" value={campos.chegadaEm} onChange={(e) => mudar("chegadaEm", e.target.value)} />
                  )}
                </Field>
                <Field label={rotulo("pedidoAlpha")}>
                  {(props) => (
                    <Input {...props} value={campos.pedidoAlpha} onChange={(e) => mudar("pedidoAlpha", e.target.value)} />
                  )}
                </Field>
                <Field label={rotulo("notaFiscal")}>
                  {(props) => (
                    <Input {...props} value={campos.notaFiscal} onChange={(e) => mudar("notaFiscal", e.target.value)} />
                  )}
                </Field>
              </div>
            </section>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between gap-gutter-md flex-wrap border-t border-outline-variant px-gutter-lg py-gutter-md">
          {/* O total vive no rodape e nao dentro das cores: ele depende do
              preco (passo 1), das quantidades (2) e do frete (3), e quem
              confere o pedido precisa ve-lo mudar enquanto digita qualquer um
              dos tres. */}
          <p className="font-body text-body-md text-on-surface-variant">
            Total: {formatarQuantidadeDoPedido(tipo, quantidadeTotal(coresEmNumero))} ·{" "}
            <strong className="font-mono text-mono-sm text-on-surface">{formatarReais(total)}</strong>
          </p>

          <div className="flex items-center gap-gutter-sm">
            <Button variant="ghost" onClick={fechar}>
              Cancelar
            </Button>
            {passo === 0 ? null : (
              <Button variant="secondary" onClick={() => setPasso(passo - 1)}>
                Voltar
              </Button>
            )}
            {passo === PASSOS.length - 1 ? null : (
              <Button variant="secondary" onClick={() => setPasso(passo + 1)}>
                Avançar
              </Button>
            )}
            {/* Salvar em todo passo: quem abre um pedido so para marcar que
                uma cor chegou nao tem de atravessar o resto da folha para
                gravar. O que falta continua sendo o servidor quem diz, e a
                recusa aparece aqui mesmo, fora dos passos. */}
            <Button onClick={gravar} carregando={gravando}>
              Salvar
            </Button>
          </div>
        </div>
      </dialog>
    </>
  );
}
