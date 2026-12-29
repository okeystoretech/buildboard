"use client";

import { useEffect, useRef, useState } from "react";
import { Database, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SearchInput } from "@/components/ui/search-input";
import { TabelaCatalogo } from "@/components/ficha/tabela-catalogo";
import {
  VISTAS_CATALOGO,
  vistaPorId,
  type LinhaCatalogo,
} from "@/lib/catalogo";
import { carregarCatalogo } from "@/lib/acoes-catalogo";
import { normalizar } from "@/lib/busca";
import { cn } from "@/lib/utils";

// Gaveta e nao aba: consultar o preco do ziper e para preencher um campo da
// ficha. Numa nona aba a ficha sai da tela e a aba em que a pessoa estava se
// perde; aqui o Esc devolve exatamente onde ela parou. E por nao ser aba, o
// catalogo fica fora do dialogo de impressao e fora do estado de
// preenchimento — ele nao e dado da peca.
export function GavetaCatalogo() {
  const [aberta, setAberta] = useState(false);
  const [vistaId, setVistaId] = useState<string>(VISTAS_CATALOGO[0].id);
  const [linhas, setLinhas] = useState<LinhaCatalogo[] | null>(null);
  const [termo, setTermo] = useState("");
  const [recarga, setRecarga] = useState(0);
  const [falhou, setFalhou] = useState(false);
  const dialogo = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const el = dialogo.current;
    if (!el) return;
    if (aberta && !el.open) el.showModal();
    if (!aberta && el.open) el.close();
  }, [aberta]);

  // As 664 linhas do catalogo nao viajam com a ficha: a tabela escolhida e
  // pedida ao abrir a gaveta, e de novo depois de cada edicao.
  // Quem limpa a lista e quem troca de tabela, nao este efeito: depois de uma
  // edicao a tabela antiga fica na tela enquanto a nova chega, em vez de
  // piscar "Carregando" a cada linha salva.
  useEffect(() => {
    if (!aberta) return;
    let valendo = true;
    void carregarCatalogo(vistaId).then(
      (lidas) => {
        if (valendo) setLinhas(lidas);
      },
      // Sem isto, banco fora do ar deixa "Carregando" na tela para sempre, e
      // quem consulta nao sabe se a tabela esta vazia ou se nada chegou.
      () => {
        if (valendo) setFalhou(true);
      },
    );
    return () => {
      valendo = false;
    };
  }, [aberta, vistaId, recarga]);

  const vista = vistaPorId(vistaId) ?? VISTAS_CATALOGO[0];
  const alvo = normalizar(termo);
  const encontradas = (linhas ?? []).filter(
    (l) =>
      alvo === "" ||
      Object.values(l.valores).some((v) => normalizar(v).includes(alvo)),
  );

  return (
    <>
      {/* Token proprio (catalogo), verde fora da paleta terra: o botao nao e uma aba da ficha e nao
          pode se passar por uma. */}
      <Button
        onClick={() => {
          setLinhas(null);
          setFalhou(false);
          setAberta(true);
        }}
        size="compacto"
        className="bg-catalogo-container text-on-catalogo-container hover:bg-catalogo hover:text-on-catalogo"
      >
        <Database className="size-4" aria-hidden />
        <span className="max-sm:sr-only">Banco de Dados</span>
      </Button>

      <dialog
        ref={dialogo}
        onClose={() => setAberta(false)}
        aria-labelledby="titulo-catalogo"
        className="nao-imprime m-auto w-[min(96vw,1400px)] h-[min(92vh,900px)] rounded-lg bg-surface-container-lowest text-on-surface p-0 backdrop:bg-inverse-surface/50 open:flex flex-col"
      >
        <header className="flex items-start justify-between gap-gutter-md p-gutter-lg pb-gutter-sm">
          <div className="flex flex-col gap-gutter-xs min-w-0">
            <h2 id="titulo-catalogo" className="font-headline text-headline-md">
              Banco de Dados
            </h2>
            <p className="font-body text-body-sm text-on-surface-variant">
              {vista.descricao}
            </p>
          </div>
          <Button
            variant="icon"
            size="icon"
            aria-label="Fechar o banco de dados"
            onClick={() => setAberta(false)}
          >
            <X className="size-5" aria-hidden />
          </Button>
        </header>

        {/* As oito tabelas ficam sempre a um clique, inclusive dentro de uma
            delas: trocar de tabela nao pode custar fechar e abrir a gaveta. */}
        <nav
          aria-label="Tabelas do banco de dados"
          className="flex flex-wrap gap-1 px-gutter-lg"
        >
          {VISTAS_CATALOGO.map((v) => (
            <button
              key={v.id}
              type="button"
              aria-current={v.id === vistaId ? "true" : undefined}
              onClick={() => {
                // A aba de agora nao recarrega: limpar a lista sem trocar de
                // vista deixava "Carregando…" para sempre (o efeito nao roda).
                if (v.id === vistaId) return;
                setLinhas(null);
                setFalhou(false);
                setVistaId(v.id);
                setTermo("");
              }}
              className={cn(
                "px-gutter-md py-2 min-h-touch rounded-t-md border-b-2 font-body text-label-lg",
                "transition-colors duration-state-change ease-state-change",
                v.id === vistaId
                  ? "border-catalogo bg-catalogo-container text-on-catalogo-container"
                  : "border-transparent text-on-surface-variant hover:bg-surface-container-low",
              )}
            >
              {v.nome}
            </button>
          ))}
        </nav>

        <div className="flex flex-col gap-gutter-sm min-h-0 flex-1 border-t border-outline-variant p-gutter-lg pt-gutter-md">
          <SearchInput
            rotulo={`Buscar em ${vista.nome}`}
            value={termo}
            onChange={(e) => setTermo(e.target.value)}
            placeholder={`Buscar em ${vista.nome.toLowerCase()}`}
          />

          {falhou ? (
            <p role="alert" className="font-body text-body-md text-error">
              Não foi possível carregar {vista.nome.toLowerCase()}. Feche e abra
              o banco de dados para tentar de novo.
            </p>
          ) : linhas === null ? (
            <p
              role="status"
              className="font-body text-body-md text-on-surface-variant"
            >
              Carregando {vista.nome.toLowerCase()}…
            </p>
          ) : (
            <TabelaCatalogo
              vista={vista}
              linhas={encontradas}
              aoMudar={() => setRecarga((n) => n + 1)}
            />
          )}
        </div>
      </dialog>
    </>
  );
}
