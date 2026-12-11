"use client";

import { Plus, X } from "lucide-react";
import { Croqui } from "@/components/ficha/croqui";
import { CabecalhoFolha, CampoTexto, Faixa, GRADE_FIO } from "@/components/ficha/folha";
import { Button } from "@/components/ui/button";
import type { FichaTecnica } from "@/lib/ficha";
import { cn } from "@/lib/utils";

// Aba 2 da planilha. A legenda numerada e o desenho tecnico sao uma coisa so:
// o numero da linha e a chamada escrita sobre o recorte no desenho, e e por
// ele que a costureira acha a peca. Por isso os dois ficam lado a lado, como
// na planilha, e nenhum dos dois sozinho fecha a aba.
export function FolhaDescritivo({
  f,
  mudar,
}: {
  f: FichaTecnica;
  mudar: <K extends keyof FichaTecnica>(campo: K, valor: FichaTecnica[K]) => void;
}) {
  // O numero novo continua de onde o desenho parou, em vez de ser o tamanho da
  // lista: tirar a parte 7 nao pode fazer a proxima nascer 7 de novo e passar
  // a apontar para o recorte errado.
  // shortcut: o numero nao e editavel na tela; se alguem precisar renumerar
  // para bater com um CAD refeito, virar campo com a conferencia de repetido
  // que o schema ja faz.
  const adicionar = () =>
    mudar("partesMolde", [
      ...f.partesMolde,
      { numero: Math.max(0, ...f.partesMolde.map((p) => p.numero)) + 1, nome: "" },
    ]);

  const renomear = (numero: number, nome: string) =>
    mudar(
      "partesMolde",
      f.partesMolde.map((p) => (p.numero === numero ? { ...p, nome } : p)),
    );

  const remover = (numero: number) =>
    mudar(
      "partesMolde",
      f.partesMolde.filter((p) => p.numero !== numero),
    );

  return (
    <>
      <CabecalhoFolha
        marca={f.marca}
        aba="Descritivo do Molde"
        descricao={f.descricao}
        referencia={f.referencia}
        identificaNoPapel
      />

      {/* Mesma divisao da planilha: a legenda estreita a esquerda e o desenho
          ocupando o resto da folha. */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(16rem,22rem)_1fr] print:grid-cols-[18rem_1fr] gap-gutter-md print:gap-px items-start print:items-stretch print:flex-1 print:min-h-0">
        <section className="flex flex-col border border-outline-variant">
          <Faixa>Partes</Faixa>
          {f.partesMolde.length === 0 ? (
            <p className="border-t border-outline-variant px-gutter-sm py-gutter-md font-body text-body-md text-on-surface-variant">
              Nenhuma parte listada. Cada linha vira uma chamada numerada no desenho.
            </p>
          ) : (
            <ol className={cn("grid grid-cols-1", GRADE_FIO, "border-t border-outline-variant")}>
              {f.partesMolde.map((parte) => (
                <li key={parte.numero} className="relative bg-surface-container-lowest">
                  <CampoTexto
                    rotulo={String(parte.numero)}
                    rotuloEstreito
                    valor={parte.nome}
                    placeholder="BUSTO CENTRAL 4X"
                    aoMudar={(v) => renomear(parte.numero, v)}
                  />
                  <Button
                    variant="icon"
                    size="icon"
                    className="nao-imprime absolute right-1 top-1/2 -translate-y-1/2 w-8 h-8"
                    onClick={() => remover(parte.numero)}
                    aria-label={`Remover a parte ${parte.numero}${parte.nome === "" ? "" : `, ${parte.nome}`}`}
                  >
                    <X className="size-[16px]" aria-hidden />
                  </Button>
                </li>
              ))}
            </ol>
          )}
          <div className="nao-imprime border-t border-outline-variant bg-surface-container-low px-gutter-sm py-gutter-sm">
            <Button variant="secondary" size="sm" onClick={adicionar}>
              <Plus className="size-[18px]" aria-hidden />
              Parte
            </Button>
          </div>
        </section>

        <section className="flex flex-col border border-outline-variant">
          <Faixa>Desenho do molde</Faixa>
          <div className="flex-1 border-t border-outline-variant print:grid print:min-h-0">
            {/* Sem aoMudarMarcacoes: quem anota o molde e o CAD que gerou o
                desenho, nao a prova. O envio e o mesmo do croqui. */}
            <Croqui
              croqui={f.molde}
              rotulo="desenho do molde"
              aoTrocarImagem={(c) => mudar("molde", c)}
            />
          </div>
        </section>
      </div>
    </>
  );
}
