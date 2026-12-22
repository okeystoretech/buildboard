"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, ChevronLeft, ChevronRight, Printer, RefreshCw } from "lucide-react";
import { ImpressaoBalanco } from "@/components/estoque/rolos/impressao-balanco";
import { useSessao } from "@/components/shell/contexto-sessao";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/field";
import { SearchInput } from "@/components/ui/search-input";
import { aplicarAjusteBalanco, registrarContagemBalanco } from "@/lib/acoes-rolos";
import {
  LINHAS_POR_PAGINA,
  filtrarRolos,
  paginar,
  paginasVisiveis,
  totalDePaginas,
} from "@/lib/busca";
import {
  ehRoloAtivo,
  estadoDoBalanco,
  saldoDoRolo,
  type EstadoBalanco,
  type RoloNaTela,
} from "@/lib/rolos";
import { formatarMetros, textoOuTraco } from "@/lib/format";
import { cn } from "@/lib/utils";

const BADGE_BALANCO: Record<EstadoBalanco, { texto: string; classe: string }> = {
  pendente: { texto: "Pendente", classe: "bg-surface-container-high text-on-surface-variant" },
  aguardando_2a: { texto: "Aguardando 2ª contagem", classe: "bg-ambar-container text-on-ambar-container" },
  verificar: { texto: "Conferir (contagens diferentes)", classe: "bg-error-container text-on-error-container" },
  ok: { texto: "OK", classe: "bg-concluido-container text-on-concluido-container" },
  ajustar: { texto: "Ajustar saldo", classe: "bg-laranja-container text-on-laranja-container" },
};

function parseNumEstrito(v: string): { ok: true; valor: number | null } | { ok: false } {
  const limpo = v.trim().replace(",", ".");
  if (limpo === "") return { ok: true, valor: null };
  const n = Number(limpo);
  if (!Number.isFinite(n) || n < 0) return { ok: false };
  return { ok: true, valor: n };
}

function parseNum(v: string): number | null {
  const r = parseNumEstrito(v);
  return r.ok ? r.valor : null;
}

export function PainelBalanco({
  rolos,
  anoBalanco,
}: {
  rolos: readonly RoloNaTela[];
  anoBalanco: number;
}) {
  const router = useRouter();
  const { nome } = useSessao();
  const [termo, setTermo] = useState("");
  const [pagina, setPagina] = useState(1);
  const [rascunhos, setRascunhos] = useState<Record<string, { c1: string; c2: string }>>({});
  const [salvandoId, setSalvandoId] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [imprimindo, setImprimindo] = useState(false);

  const ativos = useMemo(
    () => filtrarRolos(rolos.filter(ehRoloAtivo), termo),
    [rolos, termo],
  );

  const assinatura = `${ativos.length}|${ativos.length === 0 ? "" : ativos[0].id}`;
  const [anterior, setAnterior] = useState(assinatura);
  if (anterior !== assinatura) {
    setAnterior(assinatura);
    setPagina(1);
  }
  const paginas = totalDePaginas(ativos.length, LINHAS_POR_PAGINA);
  const atual = Math.min(Math.max(1, pagina), paginas);
  const visiveis = paginar(ativos, atual, LINHAS_POR_PAGINA);

  const lerCampos = (r: RoloNaTela) => {
    const rasc = rascunhos[r.id];
    if (rasc) return rasc;
    return {
      c1: r.contagemAtual?.contagem1M !== null && r.contagemAtual?.contagem1M !== undefined
        ? String(r.contagemAtual.contagem1M).replace(".", ",")
        : "",
      c2: r.contagemAtual?.contagem2M !== null && r.contagemAtual?.contagem2M !== undefined
        ? String(r.contagemAtual.contagem2M).replace(".", ",")
        : "",
    };
  };

  const editar = (r: RoloNaTela, campo: "c1" | "c2", valor: string) => {
    const atual = lerCampos(r);
    setRascunhos((prev) => ({ ...prev, [r.id]: { ...atual, [campo]: valor } }));
  };

  const limparRascunho = (id: string) => {
    setRascunhos((prev) => {
      if (!(id in prev)) return prev;
      const copia = { ...prev };
      delete copia[id];
      return copia;
    });
  };

  const salvarContagem = async (r: RoloNaTela) => {
    setErro(null);
    const { c1, c2 } = lerCampos(r);
    const p1 = parseNumEstrito(c1);
    const p2 = parseNumEstrito(c2);
    if (!p1.ok || !p2.ok) {
      setErro(`Informe valores numéricos maiores ou iguais a zero para o rolo ${r.cpf}.`);
      return;
    }
    setSalvandoId(r.id);
    const res = await registrarContagemBalanco(r.id, {
      referenciaAno: anoBalanco,
      contagem1M: p1.valor,
      responsavel1: r.contagemAtual?.responsavel1 || nome,
      contagem2M: p2.valor,
      responsavel2: p2.valor !== null ? nome : "",
    });
    setSalvandoId(null);
    if (res.ok) {
      limparRascunho(r.id);
      router.refresh();
    } else {
      setErro(res.erros.join(" · "));
    }
  };

  const ajustar = async (r: RoloNaTela) => {
    setErro(null);
    setSalvandoId(r.id);
    const res = await aplicarAjusteBalanco(r.id, anoBalanco);
    setSalvandoId(null);
    if (res.ok) {
      limparRascunho(r.id);
      router.refresh();
    } else {
      setErro(res.erros.join(" · "));
    }
  };

  return (
    <div className="space-y-4">
      <div className="min-w-0">
        <h2 className="font-headline text-title-md text-on-surface">Balanço {anoBalanco}</h2>
        <p className="font-body text-body-sm text-on-surface-variant">
          Contagem dupla por rolo ativo. Quando a 1ª e a 2ª contagem coincidem e divergem do sistema, aplique o
          ajuste auditado.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-gutter-md">
        <SearchInput
          rotulo="Filtrar rolos no balanço"
          value={termo}
          onChange={(e) => setTermo(e.target.value)}
          placeholder="Buscar por CPF, artigo, cor, fornecedor, NF ou endereço"
          className="w-full sm:w-[28rem]"
        />
        <Button
          variant="secondary"
          size="md"
          onClick={() => setImprimindo(true)}
          disabled={ativos.length === 0}
          className="w-full sm:w-auto"
        >
          <Printer className="size-4" aria-hidden />
          Imprimir lista de conferência
        </Button>
      </div>

      {imprimindo ? (
        <ImpressaoBalanco
          anoBalanco={anoBalanco}
          termo={termo}
          rolos={ativos}
          aoFechar={() => setImprimindo(false)}
        />
      ) : null}

      {erro ? (
        <div
          role="alert"
          className="rounded-md border border-error bg-error-container px-4 py-3 font-body text-body-sm text-on-error-container"
        >
          {erro}
        </div>
      ) : null}

      {ativos.length === 0 ? (
        <Card>
          <EmptyState
            titulo="Nenhum rolo ativo para balanço"
            descricao="Cadastre rolos na aba Estoque ou limpe o filtro."
          />
        </Card>
      ) : (
        <Card className="flex flex-col gap-gutter-md p-gutter-md sm:p-gutter-lg">
          <div className="overflow-x-auto rounded-md border border-outline-variant">
            <table className="w-full min-w-[52rem] border-collapse font-body text-label-lg tabular text-on-surface">
              <caption className="sr-only">Balanço {anoBalanco} dos rolos ativos em estoque</caption>
              <thead>
                <tr>
                  <th
                    scope="col"
                    className="whitespace-nowrap bg-surface-container px-gutter-md py-gutter-sm text-left font-semibold text-on-surface-variant"
                  >
                    Rolo (CPF)
                  </th>
                  <th
                    scope="col"
                    className="whitespace-nowrap border-l border-outline-variant bg-surface-container px-gutter-md py-gutter-sm text-left font-semibold text-on-surface-variant"
                  >
                    Endereço
                  </th>
                  <th
                    scope="col"
                    className="whitespace-nowrap border-l border-outline-variant bg-surface-container px-gutter-md py-gutter-sm text-left font-semibold text-on-surface-variant"
                  >
                    Tecido e cor
                  </th>
                  <th
                    scope="col"
                    className="whitespace-nowrap border-l border-outline-variant bg-surface-container px-gutter-md py-gutter-sm text-right font-semibold text-on-surface-variant"
                  >
                    Saldo no sistema
                  </th>
                  <th
                    scope="col"
                    className="whitespace-nowrap border-l border-outline-variant bg-surface-container px-gutter-md py-gutter-sm text-left font-semibold text-on-surface-variant"
                  >
                    1ª contagem (metros)
                  </th>
                  <th
                    scope="col"
                    className="whitespace-nowrap border-l border-outline-variant bg-surface-container px-gutter-md py-gutter-sm text-left font-semibold text-on-surface-variant"
                  >
                    2ª contagem (metros)
                  </th>
                  <th
                    scope="col"
                    className="whitespace-nowrap border-l border-outline-variant bg-surface-container px-gutter-md py-gutter-sm text-left font-semibold text-on-surface-variant"
                  >
                    Status
                  </th>
                  <th
                    scope="col"
                    className="whitespace-nowrap border-l border-outline-variant bg-surface-container px-gutter-md py-gutter-sm text-right font-semibold text-on-surface-variant"
                  >
                    Ações
                  </th>
                </tr>
              </thead>
              <tbody>
                {visiveis.map((r) => {
                  const saldo = saldoDoRolo(r);
                  const campos = lerCampos(r);
                  const temRascunho = r.id in rascunhos;
                  const estado = estadoDoBalanco(saldo, parseNum(campos.c1), parseNum(campos.c2));
                  const estadoPersistido = estadoDoBalanco(
                    saldo,
                    r.contagemAtual?.contagem1M ?? null,
                    r.contagemAtual?.contagem2M ?? null,
                  );
                  const badge = BADGE_BALANCO[estado];
                  const ocupado = salvandoId === r.id;

                  return (
                    <tr
                      key={r.id}
                      className="transition-colors duration-state-change hover:bg-surface-container-low"
                    >
                      <td className="whitespace-nowrap border-t border-outline-variant px-gutter-md py-3 align-middle font-mono text-mono-sm font-semibold text-primary tabular">
                        {r.cpf}
                      </td>
                      <td className="whitespace-nowrap border-l border-t border-outline-variant px-gutter-md py-3 align-middle font-mono text-mono-sm text-on-surface">
                        {textoOuTraco(r.endereco)}
                      </td>
                      <td className="border-l border-t border-outline-variant px-gutter-md py-3 align-middle">
                        <span className="block font-body text-body-sm text-on-surface">{r.artigo}</span>
                        <span className="block font-body text-label-sm text-on-surface-variant">
                          {textoOuTraco(r.corFornecedor)}
                        </span>
                      </td>
                      <td className="border-l border-t border-outline-variant px-gutter-md py-3 text-right align-middle font-body font-semibold text-on-surface tabular whitespace-nowrap">
                        {formatarMetros(saldo)}
                      </td>
                      <td className="border-l border-t border-outline-variant px-gutter-md py-3 align-middle">
                        <Input
                          type="text"
                          inputMode="decimal"
                          aria-label={`1ª contagem do rolo ${r.cpf}`}
                          value={campos.c1}
                          onChange={(e) => editar(r, "c1", e.target.value)}
                          placeholder="0,00"
                          className="w-24 tabular"
                        />
                      </td>
                      <td className="border-l border-t border-outline-variant px-gutter-md py-3 align-middle">
                        <Input
                          type="text"
                          inputMode="decimal"
                          aria-label={`2ª contagem do rolo ${r.cpf}`}
                          value={campos.c2}
                          onChange={(e) => editar(r, "c2", e.target.value)}
                          placeholder="0,00"
                          className="w-24 tabular"
                        />
                      </td>
                      <td className="border-l border-t border-outline-variant px-gutter-md py-3 align-middle">
                        <span
                          className={cn(
                            "inline-flex items-center whitespace-nowrap rounded-sm px-2 py-0.5 font-body text-label-sm",
                            badge.classe,
                          )}
                        >
                          {badge.texto}
                        </span>
                      </td>
                      <td className="whitespace-nowrap border-l border-t border-outline-variant px-gutter-md py-3 text-right align-middle">
                        <div className="inline-flex items-center gap-1.5">
                          <Button
                            variant="secondary"
                            size="sm"
                            carregando={ocupado}
                            onClick={() => salvarContagem(r)}
                          >
                            <Check className="size-4" aria-hidden />
                            Salvar
                          </Button>
                          {estadoPersistido === "ajustar" && !temRascunho ? (
                            <Button
                              variant="primary"
                              size="sm"
                              carregando={ocupado}
                              onClick={() => ajustar(r)}
                            >
                              <RefreshCw className="size-4" aria-hidden />
                              Ajustar
                            </Button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {paginas > 1 ? (
            <nav
              aria-label="Paginação: Balanço de estoque"
              className="flex items-center justify-center gap-gutter-md"
            >
              <Button
                variant="icon"
                size="icon"
                aria-label="Página anterior"
                disabled={atual === 1}
                onClick={() => setPagina(atual - 1)}
              >
                <ChevronLeft className="size-5" aria-hidden />
              </Button>
              <span aria-live="polite" className="sr-only">
                Página {atual} de {paginas}
              </span>
              <ol className="flex items-center gap-1">
                {paginasVisiveis(atual, paginas).map((n, i) =>
                  n === null ? (
                    <li
                      key={`corte-${i}`}
                      aria-hidden
                      className="px-1 font-body text-body-sm text-on-surface-variant"
                    >
                      …
                    </li>
                  ) : (
                    <li key={n}>
                      <Button
                        variant={n === atual ? "secondary" : "ghost"}
                        size="icon"
                        aria-label={`Página ${n}`}
                        aria-current={n === atual ? "page" : undefined}
                        onClick={() => setPagina(n)}
                        className={cn("tabular w-auto min-w-10 px-gutter-sm justify-center", n === atual && "font-medium")}
                      >
                        {n}
                      </Button>
                    </li>
                  ),
                )}
              </ol>
              <Button
                variant="icon"
                size="icon"
                aria-label="Próxima página"
                disabled={atual === paginas}
                onClick={() => setPagina(atual + 1)}
              >
                <ChevronRight className="size-5" aria-hidden />
              </Button>
            </nav>
          ) : null}
        </Card>
      )}
    </div>
  );
}
