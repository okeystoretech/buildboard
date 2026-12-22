"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ArrowDownToLine, ExternalLink, Pencil, Printer, Scissors, Trash2, X } from "lucide-react";
import { DialogoBaixa } from "@/components/estoque/rolos/dialogo-baixa";
import { DialogoDesmembrar } from "@/components/estoque/rolos/dialogo-desmembrar";
import { useSenhaDeAdmin } from "@/components/shell/contexto-senha-admin";
import { useSessao } from "@/components/shell/contexto-sessao";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";
import {
  atualizarDadosRolo,
  atualizarRomaneioEndereco,
  atualizarStatusRolo,
  excluirRolo,
  moverRoloDeSetor,
} from "@/lib/acoes-rolos";
import { sugestoes } from "@/lib/busca";
import { corDaEtapa } from "@/lib/ordens";
import {
  DISPONIBILIDADES,
  infoDisponibilidade,
  nomeTipoMovimentacao,
  saldoDoRolo,
  totalBaixas,
  valorDoSaldo,
  type DisponibilidadeRolo,
  type ResumoOrdemParaBaixa,
  type RoloNaTela,
  type SetorEstoqueNaTela,
} from "@/lib/rolos";
import {
  deInputData,
  formatarData,
  formatarMetros,
  formatarMomento,
  formatarQuilos,
  formatarReais,
  paraInputData,
  textoOuTraco,
} from "@/lib/format";
import { cn } from "@/lib/utils";

export function VisorRolo({
  rolo,
  setores = [],
  ordens,
  enderecosExistentes = [],
  aoFechar,
  aoAtualizar,
  aoImprimirEtiqueta,
}: {
  rolo: RoloNaTela;
  setores?: readonly SetorEstoqueNaTela[];
  ordens: readonly ResumoOrdemParaBaixa[];
  enderecosExistentes?: readonly string[];
  aoFechar: () => void;
  aoAtualizar: () => void;
  aoImprimirEtiqueta: (rolo: RoloNaTela) => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const listaEnderecosId = useId();
  const { podeExcluir } = useSessao();
  const pedirSenha = useSenhaDeAdmin();
  const [aba, setAba] = useState<"resumo" | "movimentacoes">("resumo");
  const [abrindoBaixa, setAbrindoBaixa] = useState(false);
  const [abrindoDesmembrar, setAbrindoDesmembrar] = useState(false);
  const [editandoDados, setEditandoDados] = useState(false);

  // Estado de Endereco, Setor e Disponibilidade
  const [endereco, setEndereco] = useState(rolo.endereco);
  const [setorId, setSetorId] = useState(rolo.setorId ?? "");
  const [disponibilidade, setDisponibilidade] = useState<DisponibilidadeRolo>(rolo.disponibilidade);

  const [salvandoLocal, setSalvandoLocal] = useState(false);
  const [excluindo, setExcluindo] = useState(false);
  const [confirmandoExclusao, setConfirmandoExclusao] = useState(false);
  const [mensagem, setMensagem] = useState<{ tipo: "ok" | "erro"; texto: string } | null>(null);
  const [ultimoRolo, setUltimoRolo] = useState(rolo);

  if (rolo !== ultimoRolo) {
    setUltimoRolo(rolo);
    setEndereco(rolo.endereco);
    setSetorId(rolo.setorId ?? "");
    setDisponibilidade(rolo.disponibilidade);
  }

  useEffect(() => {
    const d = dialogRef.current;
    if (d && !d.open) d.showModal();
  }, []);

  const saldo = saldoDoRolo(rolo);
  const baixado = totalBaixas(rolo.movimentacoes);
  const valorSaldo = valorDoSaldo(rolo);
  const dispInfo = infoDisponibilidade(rolo.disponibilidade);
  const setorAtual = setores.find((s) => s.id === rolo.setorId);
  const corSetorAtual = corDaEtapa(setorAtual?.cor ?? "azul");
  const rotuloSetorAtual = rolo.setorRotulo || setorAtual?.rotulo || "Sem setor";

  const salvarLocalizacaoEStatus = async () => {
    setMensagem(null);
    const enderecoLimpo = endereco.trim();
    const mudouEndereco = enderecoLimpo !== rolo.endereco.trim();
    const mudouSetor = setorId !== "" && setorId !== (rolo.setorId ?? "");
    const mudouDisp = disponibilidade !== rolo.disponibilidade;

    if (!mudouEndereco && !mudouSetor && !mudouDisp) {
      setMensagem({ tipo: "ok", texto: "Nenhuma alteração pendente em endereço, setor ou disponibilidade." });
      return;
    }

    setSalvandoLocal(true);
    const erros: string[] = [];

    if (mudouEndereco) {
      const resEnd = await atualizarRomaneioEndereco(rolo.id, { endereco: enderecoLimpo });
      if (!resEnd.ok) erros.push(...resEnd.erros);
    }

    if (mudouSetor) {
      const resSetor = await moverRoloDeSetor(rolo.id, { setorId });
      if (!resSetor.ok) erros.push(...resSetor.erros);
    }

    if (mudouDisp) {
      const resStatus = await atualizarStatusRolo(rolo.id, {
        disponibilidade,
        localizacao: rolo.localizacao,
        endereco: enderecoLimpo,
      });
      if (!resStatus.ok) erros.push(...resStatus.erros);
    }

    setSalvandoLocal(false);
    if (erros.length === 0) {
      setMensagem({ tipo: "ok", texto: "Endereço, setor e disponibilidade atualizados." });
      aoAtualizar();
    } else {
      setMensagem({ tipo: "erro", texto: erros.join(" · ") });
    }
  };

  const apagar = async () => {
    if (!confirmandoExclusao) {
      setConfirmandoExclusao(true);
      return;
    }
    setExcluindo(true);
    const r = await pedirSenha({
      descricao: `O rolo ${rolo.cpf} e o histórico dele saem do estoque.`,
      executar: (senha) => excluirRolo(rolo.id, senha),
    });
    setExcluindo(false);
    if (r === null) {
      setConfirmandoExclusao(false);
      return;
    }
    if (r.ok) {
      aoAtualizar();
      dialogRef.current?.close();
    } else {
      setConfirmandoExclusao(false);
      setMensagem({ tipo: "erro", texto: r.erros.join(" · ") });
    }
  };

  return (
    <>
      <dialog
        ref={dialogRef}
        onClose={aoFechar}
        aria-labelledby="visor-rolo-titulo"
        className="m-auto w-[min(56rem,95vw)] max-h-[92dvh] rounded-md border border-outline-variant bg-surface-container-lowest p-0 text-on-surface backdrop:bg-inverse-surface/40 open:flex flex-col"
      >
        {/* Cabecalho */}
        <div className="flex items-start justify-between gap-gutter-md border-b border-outline-variant px-gutter-md py-gutter-md sm:px-gutter-lg">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 id="visor-rolo-titulo" className="font-mono text-headline-md font-semibold text-primary tabular">
                CPF {rolo.cpf}
              </h2>
              <span
                className={cn(
                  "inline-flex items-center rounded-sm px-2 py-0.5 font-body text-label-sm",
                  dispInfo.tom,
                )}
              >
                {dispInfo.nome}
              </span>
              <span
                style={corSetorAtual.style}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-sm px-2 py-0.5 font-body text-label-sm",
                  corSetorAtual.pilula,
                )}
              >
                <span className={cn("size-1.5 rounded-full", corSetorAtual.ponto)} aria-hidden />
                {rotuloSetorAtual}
              </span>
            </div>
            <p className="mt-1 font-body text-body-md text-on-surface">
              {rolo.artigo}
              {rolo.descricao ? ` — ${rolo.descricao}` : ""}
              {rolo.corFornecedor ? ` · ${rolo.corFornecedor}` : ""}
            </p>
            <p className="font-body text-body-sm text-on-surface-variant">
              {textoOuTraco(rolo.fornecedorNome)} · Nota fiscal{" "}
              <span className="font-mono text-mono-sm">{textoOuTraco(rolo.notaFiscal)}</span> · Entrada{" "}
              {formatarData(rolo.dataEntrada)}
              {rolo.roloPaiCpf ? (
                <>
                  {" "}
                  · Filho de CPF <span className="font-mono text-mono-sm">{rolo.roloPaiCpf}</span>
                </>
              ) : null}
            </p>
          </div>
          <Button
            variant="icon"
            size="icon"
            onClick={() => dialogRef.current?.close()}
            aria-label="Fechar painel do rolo"
          >
            <X className="size-[18px]" aria-hidden />
          </Button>
        </div>

        {/* Metricas rapidas */}
        <div className="grid grid-cols-2 gap-3 border-b border-outline-variant bg-surface-container-low px-gutter-md py-3 sm:grid-cols-4 sm:px-gutter-lg">
          <div>
            <span className="block font-body text-label-sm text-on-surface-variant">Saldo atual</span>
            <span className="font-headline text-title-md text-on-surface tabular">{formatarMetros(saldo)}</span>
          </div>
          <div>
            <span className="block font-body text-label-sm text-on-surface-variant">Total baixado</span>
            <span className="font-body text-title-md text-on-surface tabular">{formatarMetros(baixado)}</span>
          </div>
          <div>
            <span className="block font-body text-label-sm text-on-surface-variant">Metragem entrada</span>
            <span className="font-body text-title-md text-on-surface tabular">
              {formatarMetros(rolo.metragemFornecedorM)}
            </span>
          </div>
          <div>
            <span className="block font-body text-label-sm text-on-surface-variant">Valor saldo</span>
            <span className="font-body text-title-md text-on-surface tabular">{formatarReais(valorSaldo)}</span>
          </div>
        </div>

        {/* Acoes principais */}
        <div className="flex flex-wrap items-center gap-gutter-sm border-b border-outline-variant px-gutter-md py-3 sm:px-gutter-lg">
          <Button variant="primary" size="sm" onClick={() => setAbrindoBaixa(true)}>
            <ArrowDownToLine className="size-4" aria-hidden />
            Registrar baixa
          </Button>
          <Button
            variant="secondary"
            size="sm"
            disabled={saldo <= 0}
            onClick={() => setAbrindoDesmembrar(true)}
          >
            <Scissors className="size-4" aria-hidden />
            Dividir rolo (gerar rolo filho)
          </Button>
          <Button variant="secondary" size="sm" onClick={() => aoImprimirEtiqueta(rolo)}>
            <Printer className="size-4" aria-hidden />
            Etiqueta
          </Button>
          {podeExcluir ? (
            <Button variant="ghost" size="sm" onClick={apagar} disabled={excluindo} className="text-error sm:ml-auto">
              <Trash2 className="size-4" aria-hidden />
              {confirmandoExclusao ? "Confirmar exclusão" : "Excluir"}
            </Button>
          ) : null}
        </div>

        {/* Sub-abas internas */}
        <div role="tablist" aria-label="Seções do rolo" className="flex overflow-x-auto gap-1 border-b border-outline-variant px-gutter-md pt-2 sm:px-gutter-lg">
          {(
            [
              { id: "resumo", nome: "Resumo & Localização" },
              { id: "movimentacoes", nome: `Movimentações (${rolo.movimentacoes.length})` },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={aba === t.id}
              onClick={() => {
                setAba(t.id);
                setMensagem(null);
              }}
              className={cn(
                "shrink-0 whitespace-nowrap min-h-touch border-b-2 px-3 py-2 font-body text-label-lg transition-colors duration-state-change focus-visible:outline-2 focus-visible:outline-primary",
                aba === t.id
                  ? "border-primary text-on-surface"
                  : "border-transparent text-on-surface-variant hover:text-on-surface",
              )}
            >
              {t.nome}
            </button>
          ))}
        </div>

        {/* Conteudo rolavel */}
        <div className="flex-1 space-y-5 overflow-y-auto px-gutter-md py-5 sm:px-gutter-lg">
          {mensagem ? (
            <div
              role={mensagem.tipo === "erro" ? "alert" : "status"}
              className={cn(
                "rounded-md border px-4 py-3 font-body text-body-sm",
                mensagem.tipo === "ok"
                  ? "border-concluido bg-concluido-container text-on-concluido-container"
                  : "border-error bg-error-container text-on-error-container",
              )}
            >
              {mensagem.texto}
            </div>
          ) : null}

          {aba === "resumo" ? (
            <div className="space-y-5">
              {/* Endereco, Setor e Disponibilidade */}
              <section
                aria-labelledby="sec-local-setor-disp"
                className="space-y-3 rounded-md border border-outline-variant bg-surface-container-low p-4"
              >
                <h3 id="sec-local-setor-disp" className="font-body text-label-lg text-on-surface">
                  Localização, setor e disponibilidade
                </h3>
                <div className="grid grid-cols-1 gap-gutter-md sm:grid-cols-2 lg:grid-cols-3">
                  <div className="flex flex-col gap-gutter-xs">
                    <label htmlFor="visor-end" className="font-body text-label-sm text-on-surface-variant">
                      Endereço (local de armazenamento)
                    </label>
                    <Input
                      id="visor-end"
                      type="text"
                      list={listaEnderecosId}
                      value={endereco}
                      onChange={(e) => setEndereco(e.target.value)}
                      placeholder="Ex.: G33, Prateleira B2…"
                      className="w-full font-mono text-mono-sm"
                    />
                    <datalist id={listaEnderecosId}>
                      {sugestoes(enderecosExistentes, endereco, (s) => s).map((s) => (
                        <option key={s} value={s} />
                      ))}
                    </datalist>
                  </div>

                  {setores.length > 0 ? (
                    <div className="flex flex-col gap-gutter-xs">
                      <label htmlFor="visor-setor" className="font-body text-label-sm text-on-surface-variant">
                        Setor atual
                      </label>
                      <Select
                        id="visor-setor"
                        value={setorId}
                        onChange={(e) => setSetorId(e.target.value)}
                        className="w-full"
                      >
                        <option value="">Sem setor definido</option>
                        {setores.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.rotulo}
                          </option>
                        ))}
                      </Select>
                    </div>
                  ) : null}

                  <div className="flex flex-col gap-gutter-xs">
                    <label htmlFor="visor-disp" className="font-body text-label-sm text-on-surface-variant">
                      Disponibilidade / Penhora
                    </label>
                    <Select
                      id="visor-disp"
                      value={disponibilidade}
                      onChange={(e) => setDisponibilidade(e.target.value as DisponibilidadeRolo)}
                      className="w-full"
                    >
                      {DISPONIBILIDADES.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.nome}
                        </option>
                      ))}
                    </Select>
                  </div>
                </div>
                <div className="flex justify-end">
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={salvarLocalizacaoEStatus}
                    carregando={salvandoLocal}
                  >
                    Salvar alterações
                  </Button>
                </div>
              </section>

              {/* Dados completos do rolo e tecido */}
              <section aria-labelledby="sec-dados-pedido" className="space-y-2">
                <div className="flex items-center justify-between gap-gutter-sm">
                  <h3 id="sec-dados-pedido" className="font-body text-label-lg text-on-surface">
                    Dados do pedido e tecido
                  </h3>
                  {editandoDados ? null : (
                    <Button
                      variant="edit"
                      size="icon"
                      onClick={() => {
                        setMensagem(null);
                        setEditandoDados(true);
                      }}
                      aria-label="Editar dados do pedido e tecido"
                      title="Editar dados do pedido e tecido"
                    >
                      <Pencil className="size-[18px]" aria-hidden />
                    </Button>
                  )}
                </div>
                {editandoDados ? (
                  <EdicaoDadosRolo
                    rolo={rolo}
                    aoCancelar={() => setEditandoDados(false)}
                    aoSalvar={() => {
                      setEditandoDados(false);
                      setMensagem({ tipo: "ok", texto: "Dados do pedido e tecido atualizados." });
                      aoAtualizar();
                    }}
                  />
                ) : (
                <dl className="grid grid-cols-1 gap-x-6 gap-y-4 rounded-md border border-outline-variant bg-surface-container-low p-4 font-body text-body-sm sm:grid-cols-2 lg:grid-cols-3">
                  <div>
                    <dt className="text-label-sm text-on-surface-variant">CPF</dt>
                    <dd className="font-mono text-mono-sm font-semibold tabular text-on-surface">
                      {rolo.cpf}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-label-sm text-on-surface-variant">Artigo</dt>
                    <dd className="font-medium text-on-surface">{textoOuTraco(rolo.artigo)}</dd>
                  </div>
                  <div>
                    <dt className="text-label-sm text-on-surface-variant">Coleção</dt>
                    <dd className="text-on-surface">{textoOuTraco(rolo.colecao)}</dd>
                  </div>
                  <div>
                    <dt className="text-label-sm text-on-surface-variant">Cor (Alpha / Fornecedor)</dt>
                    <dd className="text-on-surface">
                      {textoOuTraco(rolo.corAlpha)} / {textoOuTraco(rolo.corFornecedor)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-label-sm text-on-surface-variant">Código do tecido (Alpha)</dt>
                    <dd className="font-mono text-mono-sm text-on-surface">
                      {textoOuTraco(rolo.codigoTecidoAlpha)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-label-sm text-on-surface-variant">Fornecedor</dt>
                    <dd className="text-on-surface">{textoOuTraco(rolo.fornecedorNome)}</dd>
                  </div>
                  <div>
                    <dt className="text-label-sm text-on-surface-variant">Nota fiscal</dt>
                    <dd className="flex flex-wrap items-center gap-2 font-mono text-mono-sm text-on-surface">
                      <span>{textoOuTraco(rolo.notaFiscal)}</span>
                      {rolo.notaFiscalUrl ? (
                        <a
                          href={rolo.notaFiscalUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 font-body text-label-sm text-primary hover:underline"
                        >
                          Ver arquivo
                          <ExternalLink className="size-3.5" aria-hidden />
                        </a>
                      ) : null}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-label-sm text-on-surface-variant">Data de entrada</dt>
                    <dd className="tabular text-on-surface">{formatarData(rolo.dataEntrada)}</dd>
                  </div>
                  <div>
                    <dt className="text-label-sm text-on-surface-variant">Preço unitário</dt>
                    <dd className="tabular text-on-surface">{formatarReais(rolo.precoUnitario)}</dd>
                  </div>
                  <div>
                    <dt className="text-label-sm text-on-surface-variant">Largura padrão</dt>
                    <dd className="tabular text-on-surface">{formatarMetros(rolo.larguraPadraoM)}</dd>
                  </div>
                  <div>
                    <dt className="text-label-sm text-on-surface-variant">Peso</dt>
                    <dd className="tabular text-on-surface">{formatarQuilos(rolo.pesoKg)}</dd>
                  </div>
                  <div>
                    <dt className="text-label-sm text-on-surface-variant">Saldo atual</dt>
                    <dd className="font-medium tabular text-on-surface">{formatarMetros(saldo)}</dd>
                  </div>
                  <div>
                    <dt className="text-label-sm text-on-surface-variant">Endereço</dt>
                    <dd className="font-mono text-mono-sm text-on-surface">{textoOuTraco(rolo.endereco)}</dd>
                  </div>
                  <div>
                    <dt className="text-label-sm text-on-surface-variant">Setor</dt>
                    <dd className="text-on-surface">{rotuloSetorAtual}</dd>
                  </div>
                  <div>
                    <dt className="text-label-sm text-on-surface-variant">Disponibilidade</dt>
                    <dd className="text-on-surface">{dispInfo.nome}</dd>
                  </div>
                  <div>
                    <dt className="text-label-sm text-on-surface-variant">Lote / Nº rolo (fornecedor)</dt>
                    <dd className="text-on-surface">
                      {textoOuTraco(rolo.lote)} / {textoOuTraco(rolo.numeroRoloFornecedor)}
                    </dd>
                  </div>
                  <div className="sm:col-span-2 lg:col-span-3">
                    <dt className="text-label-sm text-on-surface-variant">Descrição</dt>
                    <dd className="text-on-surface">{textoOuTraco(rolo.descricao)}</dd>
                  </div>
                  <div className="sm:col-span-2 lg:col-span-3">
                    <dt className="text-label-sm text-on-surface-variant">Composição</dt>
                    <dd className="text-on-surface">{textoOuTraco(rolo.composicao)}</dd>
                  </div>
                </dl>
                )}
              </section>
            </div>
          ) : null}

          {aba === "movimentacoes" ? (
            <div className="space-y-3">
              {rolo.movimentacoes.length === 0 ? (
                <p className="rounded-md border border-outline-variant bg-surface-container-low p-6 text-center font-body text-body-sm text-on-surface-variant">
                  Nenhuma movimentação registrada para este rolo ainda.
                </p>
              ) : (
                <ul className="divide-y divide-outline-variant rounded-md border border-outline-variant">
                  {rolo.movimentacoes.map((m) => (
                    <li key={m.id} className="flex items-start justify-between gap-3 px-4 py-3">
                      <div>
                        <p className="font-body text-label-lg text-on-surface">
                          {nomeTipoMovimentacao(m.tipo)}
                          {m.ordemNumero ? ` · ${m.ordemNumero}` : ""}
                          {m.referenciaOc ? ` · Ordem de corte ${m.referenciaOc}` : ""}
                        </p>
                        {m.observacao ? (
                          <p className="font-body text-body-sm text-on-surface-variant">{m.observacao}</p>
                        ) : null}
                        <p className="mt-0.5 font-body text-label-sm text-on-surface-variant">
                          {m.autorNome} · {formatarMomento(m.criadaEm)}
                        </p>
                      </div>
                      <span
                        className={cn(
                          "shrink-0 font-body text-label-lg tabular whitespace-nowrap",
                          m.quantidadeM < 0 ? "text-concluido" : "text-on-surface",
                        )}
                      >
                        {m.quantidadeM < 0 ? "+" : "−"}
                        {formatarMetros(Math.abs(m.quantidadeM))}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : null}
        </div>
      </dialog>

      {abrindoBaixa ? (
        <DialogoBaixa
          rolo={rolo}
          ordens={ordens}
          aoFechar={() => setAbrindoBaixa(false)}
          aoSalvar={aoAtualizar}
        />
      ) : null}

      {abrindoDesmembrar ? (
        <DialogoDesmembrar
          rolo={rolo}
          aoFechar={() => setAbrindoDesmembrar(false)}
          aoSalvar={aoAtualizar}
        />
      ) : null}
    </>
  );
}

// O campo vazio e "sem valor"; o que nao e numero vira NaN para o schema recusar,
// em vez de apagar em silencio o preco ou a largura que estavam la.
function paraNumero(v: string): number | null {
  const limpo = v.trim().replace(",", ".");
  return limpo === "" ? null : Number(limpo);
}

const deNumero = (n: number | null) => (n === null ? "" : String(n).replace(".", ","));

const CAMPOS_TEXTO = [
  { chave: "artigo", rotulo: "Artigo", obrigatorio: true },
  { chave: "colecao", rotulo: "Coleção" },
  { chave: "corAlpha", rotulo: "Cor no sistema (Alpha)" },
  { chave: "corFornecedor", rotulo: "Cor do fornecedor" },
  { chave: "codigoTecidoAlpha", rotulo: "Código do tecido (Alpha)", mono: true },
  { chave: "fornecedorNome", rotulo: "Fornecedor" },
  { chave: "notaFiscal", rotulo: "Nota fiscal", mono: true },
  { chave: "lote", rotulo: "Lote" },
  { chave: "numeroRoloFornecedor", rotulo: "Nº rolo (fornecedor)" },
] as const;

function EdicaoDadosRolo({
  rolo,
  aoCancelar,
  aoSalvar,
}: {
  rolo: RoloNaTela;
  aoCancelar: () => void;
  aoSalvar: () => void;
}) {
  const [texto, setTexto] = useState<Record<(typeof CAMPOS_TEXTO)[number]["chave"] | "descricao" | "composicao", string>>({
    artigo: rolo.artigo,
    colecao: rolo.colecao,
    corAlpha: rolo.corAlpha,
    corFornecedor: rolo.corFornecedor,
    codigoTecidoAlpha: rolo.codigoTecidoAlpha,
    fornecedorNome: rolo.fornecedorNome,
    notaFiscal: rolo.notaFiscal,
    lote: rolo.lote,
    numeroRoloFornecedor: rolo.numeroRoloFornecedor,
    descricao: rolo.descricao,
    composicao: rolo.composicao,
  });
  const [dataEntrada, setDataEntrada] = useState(paraInputData(rolo.dataEntrada));
  const [preco, setPreco] = useState(deNumero(rolo.precoUnitario));
  const [largura, setLargura] = useState(deNumero(rolo.larguraPadraoM));
  const [peso, setPeso] = useState(deNumero(rolo.pesoKg));
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");

  const salvar = async () => {
    setErro("");
    const data = deInputData(dataEntrada);
    if (!data) {
      setErro("Informe a data de entrada.");
      return;
    }
    setSalvando(true);
    const r = await atualizarDadosRolo(rolo.id, {
      ...texto,
      dataEntrada: data,
      precoUnitario: paraNumero(preco),
      larguraPadraoM: paraNumero(largura),
      pesoKg: paraNumero(peso),
    });
    setSalvando(false);
    if (r.ok) aoSalvar();
    else setErro(r.erros.join(" · "));
  };

  const campoTexto = (props: object, chave: keyof typeof texto, mono = false) => (
    <Input
      {...props}
      type="text"
      value={texto[chave]}
      onChange={(e) => setTexto((t) => ({ ...t, [chave]: e.target.value }))}
      className={cn("w-full", mono && "font-mono text-mono-sm")}
    />
  );

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void salvar();
      }}
      className="space-y-4 rounded-md border border-outline-variant bg-surface-container-low p-4"
    >
      <div className="grid grid-cols-1 gap-gutter-md sm:grid-cols-2 lg:grid-cols-3">
        {CAMPOS_TEXTO.map((c) => (
          <Field key={c.chave} label={c.rotulo} obrigatorio={"obrigatorio" in c}>
            {(props) => campoTexto(props, c.chave, "mono" in c)}
          </Field>
        ))}
        <Field label="Data de entrada" obrigatorio>
          {(props) => (
            <Input
              {...props}
              type="date"
              value={dataEntrada}
              onChange={(e) => setDataEntrada(e.target.value)}
              className="w-full"
            />
          )}
        </Field>
        <Field label="Preço unitário (R$)">
          {(props) => (
            <Input
              {...props}
              type="text"
              inputMode="decimal"
              value={preco}
              onChange={(e) => setPreco(e.target.value)}
              className="w-full tabular"
            />
          )}
        </Field>
        <Field label="Largura padrão (m)">
          {(props) => (
            <Input
              {...props}
              type="text"
              inputMode="decimal"
              value={largura}
              onChange={(e) => setLargura(e.target.value)}
              className="w-full tabular"
            />
          )}
        </Field>
        <Field label="Peso (kg)">
          {(props) => (
            <Input
              {...props}
              type="text"
              inputMode="decimal"
              value={peso}
              onChange={(e) => setPeso(e.target.value)}
              className="w-full tabular"
            />
          )}
        </Field>
        <Field label="Descrição" className="sm:col-span-2 lg:col-span-3">
          {(props) => campoTexto(props, "descricao")}
        </Field>
        <Field label="Composição" className="sm:col-span-2 lg:col-span-3">
          {(props) => campoTexto(props, "composicao")}
        </Field>
      </div>
      {erro ? (
        <p role="alert" className="font-body text-body-sm text-error">
          {erro}
        </p>
      ) : null}
      <div className="flex justify-end gap-gutter-sm">
        <Button type="button" variant="ghost" size="sm" onClick={aoCancelar} disabled={salvando}>
          Cancelar
        </Button>
        <Button type="submit" variant="primary" size="sm" carregando={salvando}>
          Salvar dados
        </Button>
      </div>
    </form>
  );
}
