"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRightLeft, MapPin, Maximize2, Minimize2, Plus, QrCode } from "lucide-react";
import { BotaoEditarColunaSetor, DialogoColunasSetor } from "@/components/estoque/rolos/dialogo-colunas-setor";
import { ImpressaoEtiquetas } from "@/components/estoque/rolos/impressao-etiquetas";
import { VisorRolo } from "@/components/estoque/rolos/visor-rolo";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { SearchInput } from "@/components/ui/search-input";
import { moverPosicaoSetorEstoque, moverRoloDeSetor } from "@/lib/acoes-rolos";
import { filtrarRolos, normalizar } from "@/lib/busca";
import { formatarMetros } from "@/lib/format";
import { corDaEtapa } from "@/lib/ordens";
import {
  ehRoloAtivo,
  saldoDoRolo,
  type ResumoOrdemParaBaixa,
  type RoloNaTela,
  type SetorEstoqueNaTela,
} from "@/lib/rolos";
import { cn } from "@/lib/utils";

export function KanbanSetores({
  rolos,
  setores,
  ordens,
  enderecosExistentes = [],
  aoAbrirLeitorQr,
  aoMoverSetor,
}: {
  rolos: readonly RoloNaTela[];
  setores: readonly SetorEstoqueNaTela[];
  ordens: readonly ResumoOrdemParaBaixa[];
  enderecosExistentes?: readonly string[];
  aoAbrirLeitorQr?: () => void;
  aoMoverSetor?: (rolo: RoloNaTela, setorDestinoPreSelecionado?: string) => void;
}) {
  const router = useRouter();
  const involucro = useRef<HTMLDivElement>(null);
  const [termo, setTermo] = useState("");
  const [arrastandoRoloId, setArrastandoRoloId] = useState<string | null>(null);
  const [colunaArrastadaId, setColunaArrastadaId] = useState<string | null>(null);
  const [sobreColunaId, setSobreColunaId] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [cheia, setCheia] = useState(false);
  const [gerenciandoColunas, setGerenciandoColunas] = useState(false);
  const [roloAbertoId, setRoloAbertoId] = useState<string | null>(null);
  const [imprimindoEtiquetas, setImprimindoEtiquetas] = useState<readonly RoloNaTela[] | null>(null);

  useEffect(() => {
    const aoTrocar = () => setCheia(document.fullscreenElement === involucro.current);
    document.addEventListener("fullscreenchange", aoTrocar);
    return () => document.removeEventListener("fullscreenchange", aoTrocar);
  }, []);

  const alternarCheia = () => {
    if (document.fullscreenElement !== null) {
      void document.exitFullscreen();
      return;
    }
    const el = involucro.current;
    if (el === null) return;
    void el.requestFullscreen().catch(() => setErro("O navegador não permitiu abrir em tela cheia."));
  };

  const rolosAtivos = useMemo(() => rolos.filter(ehRoloAtivo), [rolos]);

  const rolosFiltrados = useMemo(() => {
    const alvo = normalizar(termo);
    if (alvo === "") return rolosAtivos;
    return filtrarRolos(rolosAtivos, termo);
  }, [rolosAtivos, termo]);

  const setorPrincipalId = useMemo(() => {
    const principal = setores.find((s) => s.estoquePrincipal) ?? setores[0];
    return principal?.id ?? null;
  }, [setores]);

  const setorIdsValidos = useMemo(() => new Set(setores.map((s) => s.id)), [setores]);

  const rolosPorSetor = useMemo(() => {
    const mapa = new Map<string, RoloNaTela[]>();
    for (const s of setores) mapa.set(s.id, []);
    for (const r of rolosFiltrados) {
      const destino =
        r.setorId !== null && setorIdsValidos.has(r.setorId)
          ? r.setorId
          : setorPrincipalId;
      if (destino !== null) {
        const lista = mapa.get(destino);
        if (lista) lista.push(r);
      }
    }
    return mapa;
  }, [rolosFiltrados, setores, setorIdsValidos, setorPrincipalId]);

  const totalMetrosVisiveis = useMemo(
    () => rolosFiltrados.reduce((acc, r) => acc + Math.max(0, saldoDoRolo(r)), 0),
    [rolosFiltrados],
  );

  const moverRolo = async (roloId: string, destinoSetorId: string) => {
    setArrastandoRoloId(null);
    setSobreColunaId(null);
    const rolo = rolosAtivos.find((r) => r.id === roloId);
    if (rolo) {
      const setorAtual =
        rolo.setorId !== null && setorIdsValidos.has(rolo.setorId)
          ? rolo.setorId
          : setorPrincipalId;
      if (setorAtual === destinoSetorId) return;
      if (aoMoverSetor) {
        aoMoverSetor(rolo, destinoSetorId);
        return;
      }
    }
    const r = await moverRoloDeSetor(roloId, { setorId: destinoSetorId });
    if (!r.ok) {
      setErro(r.erros.join(" "));
      return;
    }
    setErro(null);
    router.refresh();
  };

  const reordenarColuna = async (origemId: string, destinoId: string) => {
    setColunaArrastadaId(null);
    setSobreColunaId(null);
    if (origemId === destinoId) return;
    const r = await moverPosicaoSetorEstoque(origemId, destinoId);
    if (!r.ok) {
      setErro(r.erros.join(" "));
      return;
    }
    setErro(null);
    router.refresh();
  };

  const roloAberto = roloAbertoId ? rolos.find((r) => r.id === roloAbertoId) ?? null : null;

  return (
    <div
      ref={involucro}
      className={cn(
        "flex min-h-0 flex-col gap-gutter-md",
        cheia && "h-screen overflow-hidden bg-surface p-gutter-md",
      )}
    >
      {/* Barra superior do Kanban */}
      <div className="flex flex-col gap-gutter-sm sm:flex-row sm:flex-wrap sm:items-center">
        <SearchInput
          rotulo="Buscar rolos no quadro"
          placeholder="Buscar por CPF, artigo, cor, fornecedor, NF ou endereço"
          value={termo}
          onChange={(e) => setTermo(e.target.value)}
          className="w-full sm:w-[28rem]"
        />

        <Button
          variant="secondary"
          onClick={() => setGerenciandoColunas(true)}
          className="w-full sm:w-auto"
        >
          <Plus className="size-[18px]" aria-hidden />
          Nova coluna
        </Button>

        {aoAbrirLeitorQr ? (
          <Button variant="primary" onClick={aoAbrirLeitorQr} className="w-full sm:w-auto">
            <QrCode className="size-[18px]" aria-hidden />
            Ler QR Code
          </Button>
        ) : null}

        <Button
          variant="secondary"
          aria-pressed={cheia}
          onClick={alternarCheia}
          className="w-full sm:w-auto"
        >
          {cheia ? (
            <Minimize2 className="size-[18px]" aria-hidden />
          ) : (
            <Maximize2 className="size-[18px]" aria-hidden />
          )}
          {cheia ? "Sair da tela cheia" : "Tela cheia"}
        </Button>

        <span
          aria-live="polite"
          className="font-body text-body-sm tabular-nums text-on-surface-variant sm:ml-auto"
        >
          {rolosFiltrados.length} {rolosFiltrados.length === 1 ? "rolo ativo" : "rolos ativos"} ·{" "}
          {formatarMetros(totalMetrosVisiveis)}
        </span>
      </div>

      {erro === null ? null : (
        <p
          role="alert"
          className="rounded-md bg-error-container px-gutter-md py-gutter-sm font-body text-body-md text-on-error-container"
        >
          {erro}
        </p>
      )}

      {rolosFiltrados.length === 0 && termo.trim() !== "" ? (
        <Card>
          <EmptyState
            titulo="Nenhum rolo encontrado"
            descricao={`Nada corresponde a "${termo}". A busca procura por CPF, artigo, descrição, cor, lote, fornecedor, nota fiscal e endereço.`}
          />
        </Card>
      ) : (
        <div className="flex min-h-0 flex-1 snap-x snap-mandatory items-start gap-gutter-md overflow-x-auto pb-4 lg:snap-none">
          {setores.map((setor) => (
            <ColunaSetor
              key={setor.id}
              setor={setor}
              setores={setores}
              rolos={rolosPorSetor.get(setor.id) ?? []}
              cheia={cheia}
              alvo={
                sobreColunaId === setor.id &&
                (arrastandoRoloId !== null ||
                  (colunaArrastadaId !== null && colunaArrastadaId !== setor.id))
              }
              arrastada={colunaArrastadaId === setor.id}
              aoEntrar={() => setSobreColunaId(setor.id)}
              aoSair={() => setSobreColunaId((s) => (s === setor.id ? null : s))}
              aoSoltar={() => {
                if (arrastandoRoloId !== null) void moverRolo(arrastandoRoloId, setor.id);
                else if (colunaArrastadaId !== null) void reordenarColuna(colunaArrastadaId, setor.id);
              }}
              aoArrastarRolo={setArrastandoRoloId}
              aoArrastarColuna={setColunaArrastadaId}
              aoAbrirRolo={setRoloAbertoId}
              aoMoverSetor={aoMoverSetor}
            />
          ))}
        </div>
      )}

      <DialogoColunasSetor
        aberto={gerenciandoColunas}
        setores={setores}
        aoFechar={() => setGerenciandoColunas(false)}
      />

      {roloAberto ? (
        <VisorRolo
          rolo={roloAberto}
          setores={setores}
          ordens={ordens}
          enderecosExistentes={enderecosExistentes}
          aoFechar={() => setRoloAbertoId(null)}
          aoAtualizar={() => router.refresh()}
          aoImprimirEtiqueta={(r) => {
            setRoloAbertoId(null);
            setImprimindoEtiquetas([r]);
          }}
        />
      ) : null}

      {imprimindoEtiquetas ? (
        <ImpressaoEtiquetas
          rolos={imprimindoEtiquetas}
          aoFechar={() => setImprimindoEtiquetas(null)}
        />
      ) : null}
    </div>
  );
}

function ColunaSetor({
  setor,
  setores,
  rolos,
  cheia,
  alvo,
  arrastada,
  aoEntrar,
  aoSair,
  aoSoltar,
  aoArrastarRolo,
  aoArrastarColuna,
  aoAbrirRolo,
  aoMoverSetor,
}: {
  setor: SetorEstoqueNaTela;
  setores: readonly SetorEstoqueNaTela[];
  rolos: readonly RoloNaTela[];
  cheia: boolean;
  alvo: boolean;
  arrastada: boolean;
  aoEntrar: () => void;
  aoSair: () => void;
  aoSoltar: () => void;
  aoArrastarRolo: (roloId: string | null) => void;
  aoArrastarColuna: (setorId: string | null) => void;
  aoAbrirRolo: (roloId: string) => void;
  aoMoverSetor?: (rolo: RoloNaTela, setorDestinoPreSelecionado?: string) => void;
}) {
  const cor = corDaEtapa(setor.cor);

  return (
    <section
      aria-label={`${setor.rotulo}, ${rolos.length} rolo(s)`}
      onDragOver={(e) => {
        e.preventDefault();
        aoEntrar();
      }}
      onDragLeave={aoSair}
      onDrop={(e) => {
        e.preventDefault();
        aoSoltar();
      }}
      style={cor.style}
      className={cn(
        "flex max-h-full w-[min(20rem,84vw)] shrink-0 snap-start flex-col gap-gutter-sm rounded-lg p-gutter-sm sm:w-[22rem]",
        cor.pilula,
        "transition-colors duration-state-change",
        alvo && "outline-2 -outline-offset-2 outline-dashed outline-primary",
      )}
    >
      <div
        draggable
        title="Arraste para reordenar a coluna"
        onDragStart={(e) => {
          e.dataTransfer.effectAllowed = "move";
          e.dataTransfer.setData("text/plain", setor.rotulo);
          aoArrastarColuna(setor.id);
        }}
        onDragEnd={() => aoArrastarColuna(null)}
        className={cn(
          "flex shrink-0 cursor-grab items-center gap-gutter-sm px-gutter-xs active:cursor-grabbing",
          arrastada && "opacity-50",
        )}
      >
        <h2 className="flex min-w-0 items-center gap-gutter-sm font-headline text-title-md">
          <span aria-hidden className={cn("size-2.5 shrink-0 rounded-full", cor.ponto)} />
          <span className="truncate">{setor.rotulo}</span>
        </h2>
        {setor.estoquePrincipal ? (
          <span className="shrink-0 rounded-sm bg-surface-container-lowest/70 px-1.5 py-0.5 font-body text-label-sm text-on-surface">
            Principal
          </span>
        ) : null}
        <span className="ml-auto font-body text-label-lg tabular-nums">{rolos.length}</span>
        <BotaoEditarColunaSetor setor={setor} setores={setores} />
      </div>

      {rolos.length === 0 ? (
        <p className="px-gutter-xs py-gutter-md font-body text-body-sm">
          Nenhum rolo neste setor.
        </p>
      ) : (
        <ul
          className={cn(
            "flex min-h-0 flex-col gap-gutter-sm overflow-y-auto pr-gutter-xs",
            cheia ? "flex-1" : "max-h-[calc(100dvh-19rem)] sm:max-h-[calc(100vh-19rem)]",
          )}
        >
          {rolos.map((r) => (
            <li
              key={r.id}
              draggable
              onDragStart={(e) => {
                e.dataTransfer.effectAllowed = "move";
                e.dataTransfer.setData("text/plain", r.cpf);
                aoArrastarRolo(r.id);
              }}
              onDragEnd={() => aoArrastarRolo(null)}
              className="cursor-grab active:cursor-grabbing"
            >
              <CartaoRoloKanban
                rolo={r}
                aoAbrir={() => aoAbrirRolo(r.id)}
                aoMoverSetor={aoMoverSetor}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function CartaoRoloKanban({
  rolo: r,
  aoAbrir,
  aoMoverSetor,
}: {
  rolo: RoloNaTela;
  aoAbrir: () => void;
  aoMoverSetor?: (rolo: RoloNaTela, setorDestinoPreSelecionado?: string) => void;
}) {
  const saldo = saldoDoRolo(r);
  const corTecido = r.corAlpha || r.corFornecedor;

  return (
    <Card className="flex flex-col gap-gutter-xs p-gutter-sm">
      <button
        type="button"
        onClick={aoAbrir}
        className="flex w-full flex-col gap-gutter-xs rounded-sm text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        <div className="flex items-center justify-between gap-gutter-xs">
          <span className="font-mono text-mono-md font-semibold tabular-nums text-on-surface">
            CPF {r.cpf}
          </span>
          <span
            className={cn(
              "shrink-0 rounded-sm px-2 py-0.5 font-body text-label-sm font-medium tabular-nums",
              saldo > 0
                ? "bg-primary-container text-on-primary-container"
                : "bg-surface-container-high text-on-surface-variant",
            )}
          >
            {formatarMetros(saldo)}
          </span>
        </div>

        <p className="line-clamp-1 font-body text-body-md font-medium text-on-surface">
          {r.artigo}
        </p>

        {corTecido ? (
          <p className="line-clamp-1 font-body text-body-sm text-on-surface-variant">
            {corTecido}
          </p>
        ) : null}

        {r.endereco.trim() !== "" ? (
          <div className="flex flex-wrap items-center justify-end gap-x-gutter-sm gap-y-1 pt-0.5 font-body text-label-sm text-on-surface-variant">
            <span className="inline-flex items-center gap-1">
              <MapPin className="size-3.5 shrink-0" aria-hidden />
              {r.endereco}
            </span>
          </div>
        ) : null}
      </button>

      {aoMoverSetor ? (
        <div className="flex items-center justify-end border-t border-outline-variant/60 pt-gutter-xs">
          <button
            type="button"
            onClick={() => aoMoverSetor(r)}
            className={cn(
              "inline-flex min-h-touch items-center gap-1.5 rounded-sm px-2.5 py-2 font-body text-label-sm text-on-surface-variant lg:min-h-0 lg:px-2 lg:py-1",
              "transition-colors hover:bg-surface-container-high hover:text-on-surface",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
            )}
          >
            <ArrowRightLeft className="size-3.5" aria-hidden />
            Mover de setor
          </button>
        </div>
      ) : null}
    </Card>
  );
}
