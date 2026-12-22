"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { ArrowRightLeft, Check, Home, MapPin, Ruler, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { moverRoloDeSetor } from "@/lib/acoes-rolos";
import { sugestoes } from "@/lib/busca";
import { formatarMetros, textoOuTraco } from "@/lib/format";
import { corDaEtapa } from "@/lib/ordens";
import { saldoDoRolo, type RoloNaTela, type SetorEstoqueNaTela } from "@/lib/rolos";
import { cn } from "@/lib/utils";

function parseMetragem(valor: string): number | null {
  const limpo = valor.trim().replace(",", ".");
  if (limpo === "") return null;
  const n = Number(limpo);
  if (!Number.isFinite(n) || n < 0 || n > 100_000) return null;
  return n;
}

export function DialogoMoverSetor({
  rolo,
  setores,
  setorDestinoInicial,
  enderecosExistentes = [],
  aoFechar,
  aoMover,
}: {
  rolo: RoloNaTela;
  setores: readonly SetorEstoqueNaTela[];
  setorDestinoInicial?: string;
  enderecosExistentes?: readonly string[];
  aoFechar: () => void;
  aoMover: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const listaEnderecosId = useId();
  const saldo = saldoDoRolo(rolo);

  const setoresOrdenados = useMemo(
    () => [...setores].sort((a, b) => a.posicao - b.posicao),
    [setores],
  );

  // Sugestao inicial: usa setorDestinoInicial se valido; senao facilita a volta
  // ao Almoxarifado ou seleciona o primeiro setor diferente do atual.
  const setorInicialId = useMemo(() => {
    if (
      setorDestinoInicial &&
      setoresOrdenados.some((s) => s.id === setorDestinoInicial)
    ) {
      return setorDestinoInicial;
    }
    const principal = setoresOrdenados.find((s) => s.estoquePrincipal);
    if (principal && rolo.setorId !== principal.id) return principal.id;
    const outro = setoresOrdenados.find((s) => s.id !== rolo.setorId);
    return outro?.id ?? setoresOrdenados[0]?.id ?? "";
  }, [setorDestinoInicial, setoresOrdenados, rolo.setorId]);

  const [setorDestinoId, setSetorDestinoId] = useState(setorInicialId);
  const [metragemTexto, setMetragemTexto] = useState(() =>
    String(Math.max(0, saldo)).replace(".", ","),
  );
  const [endereco, setEndereco] = useState(rolo.endereco);
  const [salvando, setSalvando] = useState(false);
  const [erros, setErros] = useState<string[]>([]);

  useEffect(() => {
    const d = dialogRef.current;
    if (d && !d.open) d.showModal();
  }, []);

  const setorDestino = setoresOrdenados.find((s) => s.id === setorDestinoId) ?? null;
  const destinoEhPrincipal = setorDestino?.estoquePrincipal === true;
  const corTecido = rolo.corAlpha || rolo.corFornecedor;

  const confirmar = async () => {
    setErros([]);
    if (!setorDestinoId) {
      setErros(["Selecione o setor de destino para mover o rolo."]);
      return;
    }

    const metragemAtualM = parseMetragem(metragemTexto);
    if (metragemAtualM === null) {
      setErros(["Informe uma metragem atual válida (número igual ou maior que zero)."]);
      return;
    }

    setSalvando(true);
    const r = await moverRoloDeSetor(rolo.id, {
      setorId: setorDestinoId,
      endereco: destinoEhPrincipal ? endereco.trim() : undefined,
      metragemAtualM,
    });
    setSalvando(false);

    if (r.ok) {
      aoMover();
      dialogRef.current?.close();
    } else {
      setErros(r.erros);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      onClose={aoFechar}
      aria-labelledby="mover-setor-titulo"
      className="m-auto w-[min(36rem,94vw)] max-h-[90vh] rounded-md border border-outline-variant bg-surface-container-lowest p-0 text-on-surface backdrop:bg-inverse-surface/40 open:flex flex-col"
    >
      <div className="flex items-center justify-between gap-gutter-md border-b border-outline-variant px-gutter-md py-gutter-md sm:px-gutter-lg">
        <div className="flex min-w-0 items-start gap-gutter-sm">
          <div className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-md bg-surface-container text-primary">
            <ArrowRightLeft className="size-5" aria-hidden />
          </div>
          <div className="min-w-0">
            <h2 id="mover-setor-titulo" className="font-headline text-headline-md text-on-surface">
              Mover rolo de setor
            </h2>
            <p className="font-body text-body-sm text-on-surface-variant">
              Escolha para qual setor este rolo está indo.
            </p>
          </div>
        </div>
        <Button variant="icon" size="icon" onClick={() => dialogRef.current?.close()} aria-label="Fechar">
          <X className="size-[18px]" aria-hidden />
        </Button>
      </div>

      <div className="space-y-4 overflow-y-auto px-gutter-md py-gutter-md sm:px-gutter-lg">
        {/* Resumo do rolo identificado */}
        <section
          aria-label="Resumo do rolo selecionado"
          className="rounded-md border border-outline-variant bg-surface-container-low p-3.5"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div className="flex items-baseline gap-2">
              <span className="font-mono text-title-md font-bold tabular text-on-surface">
                CPF {rolo.cpf}
              </span>
              <span className="font-headline text-title-md font-semibold text-on-surface">
                {rolo.artigo}
              </span>
            </div>
            <span className="font-headline text-title-md font-bold tabular text-primary">
              {formatarMetros(saldo)}
            </span>
          </div>

          <dl className="mt-2.5 grid grid-cols-1 gap-x-4 gap-y-1.5 font-body text-body-sm sm:grid-cols-3">
            <div>
              <dt className="text-label-sm text-on-surface-variant">Cor</dt>
              <dd className="truncate font-medium text-on-surface">{textoOuTraco(corTecido)}</dd>
            </div>
            <div>
              <dt className="text-label-sm text-on-surface-variant">Setor atual</dt>
              <dd className="truncate font-medium text-on-surface">
                {rolo.setorRotulo.trim() !== "" ? rolo.setorRotulo : "Sem setor"}
              </dd>
            </div>
            <div>
              <dt className="text-label-sm text-on-surface-variant">Endereço atual</dt>
              <dd className="font-mono text-mono-sm font-medium text-on-surface">
                {textoOuTraco(rolo.endereco)}
              </dd>
            </div>
          </dl>
        </section>

        {erros.length > 0 ? (
          <div
            role="alert"
            className="rounded-md border border-error bg-error-container px-4 py-3 font-body text-body-sm text-on-error-container"
          >
            {erros.join(" · ")}
          </div>
        ) : null}

        {/* Selecao do setor de destino */}
        <div className="space-y-2">
          <span id="mover-setor-grupo-label" className="block font-body text-label-sm text-on-surface-variant">
            Setor de destino *
          </span>
          {setoresOrdenados.length === 0 ? (
            <p className="rounded-md border border-outline-variant bg-surface-container-low px-4 py-3 font-body text-body-sm text-on-surface-variant">
              Nenhum setor de estoque cadastrado.
            </p>
          ) : (
            <div
              role="radiogroup"
              aria-labelledby="mover-setor-grupo-label"
              className="grid grid-cols-1 gap-2 sm:grid-cols-2"
            >
              {setoresOrdenados.map((setor) => {
                const selecionado = setor.id === setorDestinoId;
                const ehAtual = setor.id === rolo.setorId;
                const voltarAoPrincipal = setor.estoquePrincipal && !ehAtual;
                const cor = corDaEtapa(setor.cor);

                return (
                  <button
                    key={setor.id}
                    type="button"
                    role="radio"
                    aria-checked={selecionado}
                    onClick={() => setSetorDestinoId(setor.id)}
                    className={cn(
                      "flex min-h-touch flex-col items-start justify-between gap-1.5 rounded-md border p-3 text-left transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                      selecionado
                        ? "border-primary bg-primary/5 ring-1 ring-primary"
                        : "border-outline-variant bg-surface-container-lowest hover:bg-surface-container-low",
                      voltarAoPrincipal && !selecionado ? "border-outline" : "",
                    )}
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span
                        style={cor.style}
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-body text-label-sm font-medium",
                          cor.pilula,
                        )}
                      >
                        <span className={cn("size-2 shrink-0 rounded-full", cor.ponto)} aria-hidden />
                        {setor.rotulo}
                      </span>
                      {selecionado ? (
                        <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-primary text-on-primary">
                          <Check className="size-3.5" aria-hidden />
                        </span>
                      ) : null}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 font-body text-body-sm">
                      {voltarAoPrincipal ? (
                        <span className="inline-flex items-center gap-1 font-medium text-primary">
                          <Home className="size-3.5" aria-hidden />
                          Voltar para {setor.rotulo}
                        </span>
                      ) : setor.estoquePrincipal ? (
                        <span className="inline-flex items-center gap-1 text-on-surface-variant">
                          <Home className="size-3.5" aria-hidden />
                          Estoque padrão
                        </span>
                      ) : null}

                      {ehAtual ? (
                        <span className="rounded-sm bg-surface-container-high px-1.5 py-0.5 text-label-sm text-on-surface-variant">
                          Setor atual
                        </span>
                      ) : null}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Metragem atual do rolo (atualiza o saldo automaticamente se mudou) */}
        <div className="flex flex-col gap-gutter-xs rounded-md border border-primary/30 bg-surface-container-low p-3.5">
          <label
            htmlFor="mover-setor-metragem"
            className="inline-flex items-center gap-1.5 font-body text-label-lg text-on-surface"
          >
            <Ruler className="size-4 text-primary" aria-hidden />
            Metragem atual (m)
          </label>
          <Input
            id="mover-setor-metragem"
            type="text"
            inputMode="decimal"
            value={metragemTexto}
            onChange={(e) => setMetragemTexto(e.target.value)}
            placeholder={String(Math.max(0, saldo)).replace(".", ",")}
            className="w-full font-mono text-title-md font-semibold tabular"
          />
          <p className="font-body text-body-sm text-on-surface-variant">
            Informe a metragem restante do rolo neste momento. Se mudou, o estoque é atualizado automaticamente.
          </p>
        </div>

        {/* Endereco de armazenamento ao guardar no estoque principal */}
        {destinoEhPrincipal ? (
          <div className="flex flex-col gap-gutter-xs rounded-md border border-outline-variant bg-surface-container-low p-3">
            <label
              htmlFor="mover-setor-endereco"
              className="inline-flex items-center gap-1.5 font-body text-label-sm text-on-surface"
            >
              <MapPin className="size-3.5 text-primary" aria-hidden />
              Endereço de armazenamento (opcional)
            </label>
            <Input
              id="mover-setor-endereco"
              type="text"
              list={listaEnderecosId}
              value={endereco}
              onChange={(e) => setEndereco(e.target.value)}
              placeholder="Ex.: G33, Prateleira B2"
              maxLength={80}
              className="w-full font-mono text-mono-sm"
            />
            <datalist id={listaEnderecosId}>
              {sugestoes(enderecosExistentes, endereco, (s) => s).map((s) => (
                <option key={s} value={s} />
              ))}
            </datalist>
            <p className="font-body text-body-sm text-on-surface-variant">
              Atualize o endereço onde o rolo será guardado ao voltar para {setorDestino?.rotulo}.
            </p>
          </div>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center justify-end gap-gutter-sm border-t border-outline-variant px-gutter-md py-gutter-md sm:px-gutter-lg">
        <Button variant="ghost" onClick={() => dialogRef.current?.close()} disabled={salvando}>
          Cancelar
        </Button>
        <Button
          variant="primary"
          onClick={confirmar}
          carregando={salvando}
          disabled={!setorDestinoId}
        >
          {destinoEhPrincipal && rolo.setorId !== setorDestinoId
            ? `Voltar para ${setorDestino?.rotulo}`
            : "Confirmar movimentação"}
        </Button>
      </div>
    </dialog>
  );
}
