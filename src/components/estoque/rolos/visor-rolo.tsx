"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ArrowDownToLine, ExternalLink, Printer, Scissors, Trash2, X } from "lucide-react";
import { DialogoBaixa } from "@/components/estoque/rolos/dialogo-baixa";
import { DialogoDesmembrar } from "@/components/estoque/rolos/dialogo-desmembrar";
import { useSessao } from "@/components/shell/contexto-sessao";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/field";
import {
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
import { formatarData, formatarMetros, formatarMomento, formatarReais, textoOuTraco } from "@/lib/format";
import { cn } from "@/lib/utils";

export function VisorRolo({
  rolo,
  setores = [],
  ordens,
  romaneiosExistentes = [],
  enderecosExistentes = [],
  aoFechar,
  aoAtualizar,
  aoImprimirEtiqueta,
}: {
  rolo: RoloNaTela;
  setores?: readonly SetorEstoqueNaTela[];
  ordens: readonly ResumoOrdemParaBaixa[];
  romaneiosExistentes?: readonly string[];
  enderecosExistentes?: readonly string[];
  aoFechar: () => void;
  aoAtualizar: () => void;
  aoImprimirEtiqueta: (rolo: RoloNaTela) => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const listaRomaneiosId = useId();
  const listaEnderecosId = useId();
  const { podeExcluir } = useSessao();
  const [aba, setAba] = useState<"resumo" | "movimentacoes">("resumo");
  const [abrindoBaixa, setAbrindoBaixa] = useState(false);
  const [abrindoDesmembrar, setAbrindoDesmembrar] = useState(false);

  // Estado de Romaneio e Endereco
  const [romaneio, setRomaneio] = useState(rolo.romaneio);
  const [endereco, setEndereco] = useState(rolo.endereco);

  // Estado de Setor e Disponibilidade
  const [setorId, setSetorId] = useState(rolo.setorId ?? "");
  const [disponibilidade, setDisponibilidade] = useState<DisponibilidadeRolo>(rolo.disponibilidade);

  const [salvandoLocal, setSalvandoLocal] = useState(false);
  const [salvandoSetorDisp, setSalvandoSetorDisp] = useState(false);
  const [excluindo, setExcluindo] = useState(false);
  const [confirmandoExclusao, setConfirmandoExclusao] = useState(false);
  const [mensagem, setMensagem] = useState<{ tipo: "ok" | "erro"; texto: string } | null>(null);
  const [ultimoRolo, setUltimoRolo] = useState(rolo);

  if (rolo !== ultimoRolo) {
    setUltimoRolo(rolo);
    setRomaneio(rolo.romaneio);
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

  const salvarRomaneioEEndereco = async () => {
    setMensagem(null);
    setSalvandoLocal(true);
    const r = await atualizarRomaneioEndereco(rolo.id, { romaneio, endereco });
    setSalvandoLocal(false);
    if (r.ok) {
      setMensagem({ tipo: "ok", texto: "Romaneio e endereço atualizados." });
      aoAtualizar();
    } else {
      setMensagem({ tipo: "erro", texto: r.erros.join(" · ") });
    }
  };

  const salvarSetorEDisponibilidade = async () => {
    setMensagem(null);
    const mudouSetor = setorId !== "" && setorId !== (rolo.setorId ?? "");
    const mudouDisp = disponibilidade !== rolo.disponibilidade;
    if (!mudouSetor && !mudouDisp) {
      setMensagem({ tipo: "ok", texto: "Nenhuma alteração pendente em setor ou disponibilidade." });
      return;
    }

    setSalvandoSetorDisp(true);
    const erros: string[] = [];

    if (mudouSetor) {
      const resSetor = await moverRoloDeSetor(rolo.id, { setorId });
      if (!resSetor.ok) erros.push(...resSetor.erros);
    }

    if (mudouDisp) {
      const resStatus = await atualizarStatusRolo(rolo.id, {
        disponibilidade,
        localizacao: rolo.localizacao,
        endereco: rolo.endereco,
      });
      if (!resStatus.ok) erros.push(...resStatus.erros);
    }

    setSalvandoSetorDisp(false);
    if (erros.length === 0) {
      setMensagem({ tipo: "ok", texto: "Setor e disponibilidade atualizados." });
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
    const r = await excluirRolo(rolo.id);
    setExcluindo(false);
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
        className="m-0 ml-auto h-full max-h-none w-full max-w-2xl rounded-none border-l border-outline-variant bg-surface-container-lowest p-0 text-on-surface backdrop:bg-inverse-surface/40 open:flex flex-col"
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
              {/* Romaneio e Endereco (edicao manual direta) */}
              <section aria-labelledby="sec-romaneio-end" className="space-y-3 rounded-md border border-outline-variant bg-surface-container-low p-4">
                <h3 id="sec-romaneio-end" className="font-body text-label-lg text-on-surface">
                  Romaneio e local de armazenamento
                </h3>
                <div className="grid grid-cols-1 gap-gutter-md sm:grid-cols-2">
                  <div className="flex flex-col gap-gutter-xs">
                    <label htmlFor="visor-romaneio" className="font-body text-label-sm text-on-surface-variant">
                      Romaneio
                    </label>
                    <Input
                      id="visor-romaneio"
                      type="text"
                      list={listaRomaneiosId}
                      value={romaneio}
                      onChange={(e) => setRomaneio(e.target.value)}
                      placeholder="Ex.: ROM-2026-041"
                      className="w-full font-mono text-mono-sm"
                    />
                    <datalist id={listaRomaneiosId}>
                      {sugestoes(romaneiosExistentes, romaneio, (s) => s).map((s) => (
                        <option key={s} value={s} />
                      ))}
                    </datalist>
                  </div>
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
                </div>
                <div className="flex justify-end">
                  <Button variant="primary" size="sm" onClick={salvarRomaneioEEndereco} carregando={salvandoLocal}>
                    Salvar romaneio e endereço
                  </Button>
                </div>
              </section>

              {/* Setor e Disponibilidade */}
              <section aria-labelledby="sec-setor-disp" className="space-y-3 rounded-md border border-outline-variant p-4">
                <h3 id="sec-setor-disp" className="font-body text-label-lg text-on-surface">
                  Setor e disponibilidade
                </h3>
                <div className="grid grid-cols-1 gap-gutter-md sm:grid-cols-2">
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
                    variant="secondary"
                    size="sm"
                    onClick={salvarSetorEDisponibilidade}
                    carregando={salvandoSetorDisp}
                  >
                    Atualizar setor e disponibilidade
                  </Button>
                </div>
              </section>

              {/* Dados reutilizados do pedido / entrada */}
              <section aria-labelledby="sec-dados-pedido" className="space-y-2">
                <h3 id="sec-dados-pedido" className="font-body text-label-lg text-on-surface">
                  Dados do pedido e tecido
                </h3>
                <dl className="grid grid-cols-1 gap-x-4 gap-y-3 rounded-md border border-outline-variant bg-surface-container-low p-4 font-body text-body-sm sm:grid-cols-2">
                  <div>
                    <dt className="text-label-sm text-on-surface-variant">Data de entrada</dt>
                    <dd className="tabular text-on-surface">{formatarData(rolo.dataEntrada)}</dd>
                  </div>
                  <div>
                    <dt className="text-label-sm text-on-surface-variant">Nota fiscal</dt>
                    <dd className="flex items-center gap-2 font-mono text-mono-sm text-on-surface">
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
                    <dt className="text-label-sm text-on-surface-variant">Fornecedor</dt>
                    <dd className="text-on-surface">{textoOuTraco(rolo.fornecedorNome)}</dd>
                  </div>
                  <div>
                    <dt className="text-label-sm text-on-surface-variant">Preço unitário</dt>
                    <dd className="tabular text-on-surface">{formatarReais(rolo.precoUnitario)}</dd>
                  </div>
                  <div>
                    <dt className="text-label-sm text-on-surface-variant">Artigo</dt>
                    <dd className="font-medium text-on-surface">{textoOuTraco(rolo.artigo)}</dd>
                  </div>
                  <div>
                    <dt className="text-label-sm text-on-surface-variant">Descrição</dt>
                    <dd className="text-on-surface">{textoOuTraco(rolo.descricao)}</dd>
                  </div>
                  <div>
                    <dt className="text-label-sm text-on-surface-variant">Código do tecido (Alpha)</dt>
                    <dd className="font-mono text-mono-sm text-on-surface">
                      {textoOuTraco(rolo.codigoTecidoAlpha)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-label-sm text-on-surface-variant">Cor (Alpha / Fornecedor)</dt>
                    <dd className="text-on-surface">
                      {textoOuTraco(rolo.corAlpha)} / {textoOuTraco(rolo.corFornecedor)}
                    </dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="text-label-sm text-on-surface-variant">Composição</dt>
                    <dd className="text-on-surface">{textoOuTraco(rolo.composicao)}</dd>
                  </div>
                  <div>
                    <dt className="text-label-sm text-on-surface-variant">Lote / Nº rolo (fornecedor)</dt>
                    <dd className="text-on-surface">
                      {textoOuTraco(rolo.lote)} / {textoOuTraco(rolo.numeroRoloFornecedor)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-label-sm text-on-surface-variant">Largura padrão</dt>
                    <dd className="tabular text-on-surface">{formatarMetros(rolo.larguraPadraoM)}</dd>
                  </div>
                </dl>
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
