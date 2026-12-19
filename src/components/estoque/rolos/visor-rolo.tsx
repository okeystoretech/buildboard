"use client";

import { useState, type ChangeEvent } from "react";
import { ArrowDownToLine, Camera, Printer, Scissors, Trash2, X } from "lucide-react";
import { DialogoBaixa } from "@/components/estoque/dialogo-baixa";
import { DialogoDesmembrar } from "@/components/estoque/dialogo-desmembrar";
import { useSessao } from "@/components/shell/contexto-sessao";
import { Button } from "@/components/ui/button";
import {
  atualizarStatusRolo,
  enviarEvidenciaRolo,
  excluirRolo,
  revisarRolo,
} from "@/lib/acoes-estoque";
import {
  CODIGOS_AVARIA,
  DISPONIBILIDADES,
  LOCALIZACOES,
  QUALIDADES,
  diferencaMetragem,
  infoDisponibilidade,
  infoQualidade,
  nomeTipoMovimentacao,
  rotuloAvaria,
  saldoDoRolo,
  totalBaixas,
  valorDoSaldo,
  type DisponibilidadeRolo,
  type LocalizacaoRolo,
  type QualidadeRolo,
  type ResumoOrdemParaBaixa,
  type RoloNaTela,
} from "@/lib/estoque";
import { formatarData, formatarMetros, formatarMomento, formatarReais, textoOuTraco } from "@/lib/format";
import { cn } from "@/lib/utils";

function parseNum(v: string): number | null {
  const limpo = v.trim().replace(",", ".");
  if (limpo === "") return null;
  const n = Number(limpo);
  return Number.isFinite(n) ? n : null;
}

export function VisorRolo({
  rolo,
  ordens,
  aoFechar,
  aoAtualizar,
  aoImprimirEtiqueta,
}: {
  rolo: RoloNaTela;
  ordens: readonly ResumoOrdemParaBaixa[];
  aoFechar: () => void;
  aoAtualizar: () => void;
  aoImprimirEtiqueta: (rolo: RoloNaTela) => void;
}) {
  const { podeExcluir, nome } = useSessao();
  const [aba, setAba] = useState<"resumo" | "revisao" | "movimentacoes">("resumo");
  const [abrindoBaixa, setAbrindoBaixa] = useState(false);
  const [abrindoDesmembrar, setAbrindoDesmembrar] = useState(false);

  // Estado da Revisao
  const [metragemRev, setMetragemRev] = useState(
    rolo.metragemRevisaoM !== null ? String(rolo.metragemRevisaoM).replace(".", ",") : String(rolo.metragemFornecedorM).replace(".", ","),
  );
  const [larguraRev, setLarguraRev] = useState(
    rolo.larguraRevisaoM !== null
      ? String(rolo.larguraRevisaoM).replace(".", ",")
      : rolo.larguraPadraoM !== null
        ? String(rolo.larguraPadraoM).replace(".", ",")
        : "",
  );
  const [qualidade, setQualidade] = useState<QualidadeRolo>(rolo.qualidade);
  const [codigoAvaria, setCodigoAvaria] = useState(rolo.codigoAvaria || "06");
  const [descricaoAvaria, setDescricaoAvaria] = useState(rolo.descricaoAvaria);
  const [revisor, setRevisor] = useState(rolo.revisor || nome);
  const [evidenciaUrl, setEvidenciaUrl] = useState(rolo.evidenciaUrl);
  const [subindoFoto, setSubindoFoto] = useState(false);

  // Estado de Penhora / Localizacao
  const [disponibilidade, setDisponibilidade] = useState<DisponibilidadeRolo>(rolo.disponibilidade);
  const [localizacao, setLocalizacao] = useState<LocalizacaoRolo>(rolo.localizacao);
  const [endereco, setEndereco] = useState(rolo.endereco);

  const [salvando, setSalvando] = useState(false);
  const [confirmandoExclusao, setConfirmandoExclusao] = useState(false);
  const [mensagem, setMensagem] = useState<{ tipo: "ok" | "erro"; texto: string } | null>(null);

  const saldo = saldoDoRolo(rolo);
  const baixado = totalBaixas(rolo.movimentacoes);
  const diferenca = diferencaMetragem(rolo);
  const valorSaldo = valorDoSaldo(rolo);
  const dispInfo = infoDisponibilidade(rolo.disponibilidade);
  const qualInfo = infoQualidade(rolo.qualidade);

  const salvarStatus = async () => {
    setMensagem(null);
    setSalvando(true);
    const r = await atualizarStatusRolo(rolo.id, { disponibilidade, localizacao, endereco });
    setSalvando(false);
    if (r.ok) {
      setMensagem({ tipo: "ok", texto: "Status e localização atualizados." });
      aoAtualizar();
    } else {
      setMensagem({ tipo: "erro", texto: r.erros.join(" · ") });
    }
  };

  const salvarRevisao = async () => {
    setMensagem(null);
    const m = parseNum(metragemRev);
    if (m === null || m <= 0) {
      setMensagem({ tipo: "erro", texto: "Informe a metragem revisada maior que zero." });
      return;
    }
    setSalvando(true);
    const r = await revisarRolo(rolo.id, {
      metragemRevisaoM: m,
      larguraRevisaoM: parseNum(larguraRev),
      qualidade,
      codigoAvaria,
      descricaoAvaria,
      revisor,
      evidenciaUrl,
    });
    setSalvando(false);
    if (r.ok) {
      setMensagem({ tipo: "ok", texto: "Revisão de qualidade registrada." });
      aoAtualizar();
    } else {
      setMensagem({ tipo: "erro", texto: r.erros.join(" · ") });
    }
  };

  const subirFoto = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSubindoFoto(true);
    setMensagem(null);
    const fd = new FormData();
    fd.append("imagem", file);
    const r = await enviarEvidenciaRolo(fd);
    setSubindoFoto(false);
    if (r.ok) {
      setEvidenciaUrl(r.url);
    } else {
      setMensagem({ tipo: "erro", texto: r.erro });
    }
  };

  const apagar = async () => {
    if (!confirmandoExclusao) {
      setConfirmandoExclusao(true);
      return;
    }
    setSalvando(true);
    const r = await excluirRolo(rolo.id);
    setSalvando(false);
    if (r.ok) {
      aoAtualizar();
      aoFechar();
    } else {
      setConfirmandoExclusao(false);
      setMensagem({ tipo: "erro", texto: r.erros.join(" · ") });
    }
  };

  return (
    <>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Detalhes do rolo CPF ${rolo.cpf}`}
        className="fixed inset-0 z-40 flex justify-end bg-on-surface/40"
      >
        <div className="flex h-full w-full max-w-2xl flex-col border-l border-outline-variant bg-surface-container-lowest shadow-2xl">
          {/* Cabecalho */}
          <div className="flex items-start justify-between gap-4 border-b border-outline-variant px-6 py-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-headline-md font-semibold text-primary tabular">
                  CPF {rolo.cpf}
                </span>
                <span className={cn("rounded-full px-2.5 py-0.5 font-body text-label-sm", dispInfo.tom)}>
                  {dispInfo.nome}
                </span>
                <span className={cn("rounded-full px-2.5 py-0.5 font-body text-label-sm", qualInfo.tom)}>
                  {qualInfo.nome}
                </span>
              </div>
              <p className="mt-1 font-body text-body-md text-on-surface">
                {rolo.artigo}
                {rolo.descricao ? ` — ${rolo.descricao}` : ""}
                {rolo.corFornecedor ? ` · ${rolo.corFornecedor}` : ""}
              </p>
              <p className="font-body text-body-sm text-on-surface-variant">
                {textoOuTraco(rolo.fornecedorNome)} · NF {textoOuTraco(rolo.notaFiscal)} · Entrada{" "}
                {formatarData(rolo.dataEntrada)}
                {rolo.roloPaiCpf ? ` · Filho de CPF ${rolo.roloPaiCpf}` : ""}
              </p>
            </div>
            <Button variant="icon" size="icon" onClick={aoFechar} aria-label="Fechar painel do rolo">
              <X className="size-5" aria-hidden />
            </Button>
          </div>

          {/* Metricas rapidas */}
          <div className="grid grid-cols-2 gap-3 border-b border-outline-variant bg-surface-container-low px-6 py-3 sm:grid-cols-4">
            <div>
              <span className="block font-body text-label-sm text-on-surface-variant">Saldo atual</span>
              <span className="font-display text-title-md text-on-surface tabular">{formatarMetros(saldo)}</span>
            </div>
            <div>
              <span className="block font-body text-label-sm text-on-surface-variant">Total baixado</span>
              <span className="font-body text-title-md text-on-surface tabular">{formatarMetros(baixado)}</span>
            </div>
            <div>
              <span className="block font-body text-label-sm text-on-surface-variant">Dif. revisão</span>
              <span className="font-body text-title-md text-on-surface tabular">
                {diferenca === null ? "Não revisado" : formatarMetros(diferenca)}
              </span>
            </div>
            <div>
              <span className="block font-body text-label-sm text-on-surface-variant">Valor saldo</span>
              <span className="font-body text-title-md text-on-surface tabular">{formatarReais(valorSaldo)}</span>
            </div>
          </div>

          {/* Acoes principais */}
          <div className="flex flex-wrap items-center gap-2 border-b border-outline-variant px-6 py-3">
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
              Desmembrar (CPF-R)
            </Button>
            <Button variant="secondary" size="sm" onClick={() => aoImprimirEtiqueta(rolo)}>
              <Printer className="size-4" aria-hidden />
              Etiqueta
            </Button>
            {podeExcluir ? (
              <Button variant="ghost" size="sm" onClick={apagar} disabled={salvando} className="ml-auto text-error">
                <Trash2 className="size-4" aria-hidden />
                {confirmandoExclusao ? "Confirmar exclusão" : "Excluir"}
              </Button>
            ) : null}
          </div>

          {/* Sub-abas internas */}
          <div className="flex gap-1 border-b border-outline-variant px-6 pt-2">
            {(
              [
                { id: "resumo", nome: "Status e dados" },
                { id: "revisao", nome: "Revisão de qualidade" },
                { id: "movimentacoes", nome: `Baixas (${rolo.movimentacoes.length})` },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setAba(t.id);
                  setMensagem(null);
                }}
                className={cn(
                  "min-h-touch border-b-2 px-3 py-2 font-body text-label-lg transition-colors",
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
          <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
            {mensagem ? (
              <div
                role="status"
                className={cn(
                  "rounded-lg border px-4 py-3 font-body text-body-sm",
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
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label htmlFor="visor-disp" className="block font-body text-label-sm text-on-surface">
                      Disponibilidade / Penhora
                    </label>
                    <select
                      id="visor-disp"
                      value={disponibilidade}
                      onChange={(e) => setDisponibilidade(e.target.value as DisponibilidadeRolo)}
                      className="mt-1 w-full min-h-touch rounded-md border border-outline-variant bg-surface-container-lowest px-3 py-2 font-body text-body-sm text-on-surface"
                    >
                      {DISPONIBILIDADES.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.nome}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="visor-loc" className="block font-body text-label-sm text-on-surface">
                      Localização física
                    </label>
                    <select
                      id="visor-loc"
                      value={localizacao}
                      onChange={(e) => setLocalizacao(e.target.value as LocalizacaoRolo)}
                      className="mt-1 w-full min-h-touch rounded-md border border-outline-variant bg-surface-container-lowest px-3 py-2 font-body text-body-sm text-on-surface"
                    >
                      {LOCALIZACOES.map((l) => (
                        <option key={l.id} value={l.id}>
                          {l.nome}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="visor-end" className="block font-body text-label-sm text-on-surface">
                      Endereço (prateleira)
                    </label>
                    <input
                      id="visor-end"
                      type="text"
                      value={endereco}
                      onChange={(e) => setEndereco(e.target.value)}
                      placeholder="Ex.: G33"
                      className="mt-1 w-full min-h-touch rounded-md border border-outline-variant bg-surface-container-lowest px-3 py-2 font-mono text-body-sm text-on-surface"
                    />
                  </div>
                </div>
                <div className="flex justify-end">
                  <Button variant="primary" size="sm" onClick={salvarStatus} carregando={salvando}>
                    Salvar status e endereço
                  </Button>
                </div>

                <dl className="grid grid-cols-2 gap-x-4 gap-y-3 rounded-lg border border-outline-variant bg-surface-container-low p-4 font-body text-body-sm">
                  <div>
                    <dt className="text-on-surface-variant">Composição</dt>
                    <dd className="text-on-surface">{textoOuTraco(rolo.composicao)}</dd>
                  </div>
                  <div>
                    <dt className="text-on-surface-variant">Lote / Rolo forn.</dt>
                    <dd className="text-on-surface">
                      {textoOuTraco(rolo.lote)} / {textoOuTraco(rolo.numeroRoloFornecedor)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-on-surface-variant">Metragem fornecedor</dt>
                    <dd className="tabular text-on-surface">{formatarMetros(rolo.metragemFornecedorM)}</dd>
                  </div>
                  <div>
                    <dt className="text-on-surface-variant">Metragem revisada</dt>
                    <dd className="tabular text-on-surface">{formatarMetros(rolo.metragemRevisaoM)}</dd>
                  </div>
                  <div>
                    <dt className="text-on-surface-variant">Largura padrão / revisada</dt>
                    <dd className="tabular text-on-surface">
                      {formatarMetros(rolo.larguraPadraoM)} / {formatarMetros(rolo.larguraRevisaoM)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-on-surface-variant">Cód. Alpha / Cor Alpha</dt>
                    <dd className="font-mono text-on-surface">
                      {textoOuTraco(rolo.codigoTecidoAlpha)} · {textoOuTraco(rolo.corAlpha)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-on-surface-variant">Preço unitário</dt>
                    <dd className="tabular text-on-surface">{formatarReais(rolo.precoUnitario)}</dd>
                  </div>
                  <div>
                    <dt className="text-on-surface-variant">Avaria registrada</dt>
                    <dd className="text-on-surface">
                      {rolo.codigoAvaria ? rotuloAvaria(rolo.codigoAvaria) : "Nenhuma"}
                    </dd>
                  </div>
                </dl>
              </div>
            ) : null}

            {aba === "revisao" ? (
              <div className="space-y-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="rev-metragem" className="block font-body text-label-sm text-on-surface">
                      Metragem revisada (m) *
                    </label>
                    <input
                      id="rev-metragem"
                      type="text"
                      inputMode="decimal"
                      value={metragemRev}
                      onChange={(e) => setMetragemRev(e.target.value)}
                      className="mt-1 w-full min-h-touch rounded-md border border-outline-variant bg-surface-container-lowest px-3 py-2 font-body text-body-md text-on-surface tabular"
                    />
                  </div>
                  <div>
                    <label htmlFor="rev-largura" className="block font-body text-label-sm text-on-surface">
                      Largura revisada (m)
                    </label>
                    <input
                      id="rev-largura"
                      type="text"
                      inputMode="decimal"
                      value={larguraRev}
                      onChange={(e) => setLarguraRev(e.target.value)}
                      className="mt-1 w-full min-h-touch rounded-md border border-outline-variant bg-surface-container-lowest px-3 py-2 font-body text-body-md text-on-surface tabular"
                    />
                  </div>
                  <div>
                    <label htmlFor="rev-qualidade" className="block font-body text-label-sm text-on-surface">
                      Status da qualidade
                    </label>
                    <select
                      id="rev-qualidade"
                      value={qualidade}
                      onChange={(e) => setQualidade(e.target.value as QualidadeRolo)}
                      className="mt-1 w-full min-h-touch rounded-md border border-outline-variant bg-surface-container-lowest px-3 py-2 font-body text-body-md text-on-surface"
                    >
                      {QUALIDADES.map((q) => (
                        <option key={q.id} value={q.id}>
                          {q.nome}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="rev-avaria" className="block font-body text-label-sm text-on-surface">
                      Código de avaria
                    </label>
                    <select
                      id="rev-avaria"
                      value={codigoAvaria}
                      onChange={(e) => setCodigoAvaria(e.target.value)}
                      className="mt-1 w-full min-h-touch rounded-md border border-outline-variant bg-surface-container-lowest px-3 py-2 font-body text-body-md text-on-surface"
                    >
                      {CODIGOS_AVARIA.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.rotulo}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor="rev-revisor" className="block font-body text-label-sm text-on-surface">
                    Revisor
                  </label>
                  <input
                    id="rev-revisor"
                    type="text"
                    value={revisor}
                    onChange={(e) => setRevisor(e.target.value)}
                    className="mt-1 w-full min-h-touch rounded-md border border-outline-variant bg-surface-container-lowest px-3 py-2 font-body text-body-md text-on-surface"
                  />
                </div>

                <div>
                  <label htmlFor="rev-desc" className="block font-body text-label-sm text-on-surface">
                    Descrição da avaria / observação de revisão
                  </label>
                  <textarea
                    id="rev-desc"
                    rows={3}
                    value={descricaoAvaria}
                    onChange={(e) => setDescricaoAvaria(e.target.value)}
                    placeholder="Ex.: Mancha lateral a 40 cm da ourela entre o metro 5 e o metro 10"
                    className="mt-1 w-full rounded-md border border-outline-variant bg-surface-container-lowest px-3 py-2 font-body text-body-md text-on-surface"
                  />
                </div>

                <div className="space-y-2">
                  <span className="block font-body text-label-sm text-on-surface">Foto de evidência</span>
                  <div className="flex flex-wrap items-center gap-3">
                    <label className="inline-flex min-h-touch cursor-pointer items-center gap-2 rounded-full border border-outline-variant bg-surface-container-low px-4 py-2 font-body text-label-lg text-on-surface hover:bg-surface-container">
                      <Camera className="size-4" aria-hidden />
                      {subindoFoto ? "Enviando foto…" : "Anexar foto"}
                      <input type="file" accept="image/*" onChange={subirFoto} className="sr-only" />
                    </label>
                    {evidenciaUrl ? (
                      <a
                        href={evidenciaUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="font-body text-body-sm text-primary underline"
                      >
                        Abrir foto anexada
                      </a>
                    ) : null}
                  </div>
                </div>

                <div className="flex justify-end">
                  <Button variant="primary" onClick={salvarRevisao} carregando={salvando}>
                    Salvar revisão
                  </Button>
                </div>
              </div>
            ) : null}

            {aba === "movimentacoes" ? (
              <div className="space-y-3">
                {rolo.movimentacoes.length === 0 ? (
                  <p className="rounded-lg border border-outline-variant bg-surface-container-low p-6 text-center font-body text-body-sm text-on-surface-variant">
                    Nenhuma movimentação registrada para este rolo ainda.
                  </p>
                ) : (
                  <ul className="divide-y divide-outline-variant rounded-lg border border-outline-variant">
                    {rolo.movimentacoes.map((m) => (
                      <li key={m.id} className="flex items-start justify-between gap-3 px-4 py-3">
                        <div>
                          <p className="font-body text-label-lg text-on-surface">
                            {nomeTipoMovimentacao(m.tipo)}
                            {m.ordemNumero ? ` · ${m.ordemNumero}` : ""}
                            {m.referenciaOc ? ` · OC ${m.referenciaOc}` : ""}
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
                            "shrink-0 font-mono text-label-lg tabular",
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
        </div>
      </div>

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
