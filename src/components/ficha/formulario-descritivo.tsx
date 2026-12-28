"use client";

import { Fragment } from "react";
import { CirclePlus, Eraser, Undo2 } from "lucide-react";
import { Croqui } from "@/components/ficha/croqui";
import { BotaoRemover } from "@/components/ficha/folha";
import type { EdicaoDescritivo } from "@/components/ficha/folha-descritivo";
import { CabecalhoResumo, Entrada, Fixa, focarDepois, Formulario, Secao, Tabela, Vazio } from "@/components/ficha/formulario";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * O Descritivo do Molde NA TELA: a lista das partes ao lado do desenho, como
 * na folha. O nome da parte em vermelho, como na folha.
 */
export function FormularioDescritivo({ edicao }: { edicao: EdicaoDescritivo }) {
  const { f, mudar, colocando, setColocando, selecao, setSelecao, anteriores, trocar, remover, desfazer, apagarSeta } = edicao;
  const { selecionada, clicar, aguardandoSeta, chamadas } = edicao;
  return (
    <Formulario titulo={`${f.marca} · Descritivo do Molde · ${f.descricao} · ${f.referencia}`}>
      <CabecalhoResumo ficha={f} />
      <Secao titulo="Descritivo do molde">
        <div className="grid grid-cols-1 items-start gap-gutter-md lg:grid-cols-[minmax(16rem,22rem)_1fr]">
          <div className="flex min-w-0 flex-col gap-gutter-sm">
            <h3 className="font-body text-label-lg font-semibold text-on-surface">Partes</h3>
            {f.partesMolde.length === 0 ? (
              <Vazio>
                Nenhuma parte listada. Use “Adicionar descrição” sobre o desenho: cada chamada criada lá vira uma linha
                aqui, já numerada.
              </Vazio>
            ) : (
              <Tabela rotulo="Partes" colunas="3rem minmax(0,1fr) 3rem" titulos={["Nº", "Parte", ""]} minimo="0">
                {f.partesMolde.map((parte, i) => {
                  const marcada = parte.numero === selecao?.numero;
                  return (
                    <Fragment key={parte.numero}>
                      {/* Focar a linha acende a chamada no desenho, e clicar na
                          chamada acende a linha. */}
                      <Fixa
                        className={cn(
                          "justify-center tabular-nums",
                          marcada && "font-semibold text-primary ring-2 ring-inset ring-primary",
                        )}
                      >
                        {parte.numero}
                      </Fixa>
                      <Entrada
                        aria-label={`Parte ${parte.numero}`}
                        value={parte.nome}
                        placeholder="Ex.: frente central 2x"
                        onFocus={() => setSelecao({ numero: parte.numero, alvo: "circulo" })}
                        onChange={(e) => trocar(parte.numero, { nome: e.target.value })}
                      />
                      <Fixa className="justify-center px-0">
                        <BotaoRemover
                          rotulo={`Remover a parte ${parte.numero}${parte.nome === "" ? "" : `, ${parte.nome}`}`}
                          onClick={(e) => {
                            const acima = f.partesMolde[Math.max(i - 1, 0)]?.numero;
                            remover(parte.numero);
                            if (acima !== undefined && acima !== parte.numero) focarDepois(e, `input[aria-label="Parte ${acima}"]`);
                          }}
                        />
                      </Fixa>
                    </Fragment>
                  );
                })}
              </Tabela>
            )}
          </div>

          <div className="flex min-w-0 flex-col gap-gutter-sm">
            <h3 className="font-body text-label-lg font-semibold text-on-surface">Desenho do molde</h3>
            <p role="status" className="font-body text-label-sm text-on-surface-variant">
              {f.molde === null
                ? "Anexe o desenho para numerar as partes sobre ele."
                : colocando
                  ? "Clique sobre a peça para criar a chamada: o número sai sozinho, o texto vai na lista ao lado e o próximo clique vira a seta."
                  : aguardandoSeta
                    ? `Clique onde a seta da chamada ${selecionada?.numero} deve apontar.`
                    : selecao?.alvo === "seta"
                      ? `Seta ${selecao.numero} selecionada. Delete apaga; depois é só clicar no vazio para refazê-la.`
                      : selecionada === null
                        ? "Clique numa chamada para escolhê-la. Ctrl+Z desfaz."
                        : `Chamada ${selecionada.numero} selecionada.`}
            </p>
            <div className="border border-outline-variant [&_.croqui-caixa]:w-full">
              <Croqui
                croqui={f.molde}
                rotulo="desenho do molde"
                aoTrocarImagem={(c) => mudar("molde", c)}
                chamadas={(proporcao) => chamadas("tela", proporcao)}
                aoClicarNaImagem={f.molde === null ? undefined : clicar}
                acoes={
                  <>
                    <Button
                      variant={colocando ? "primary" : "secondary"}
                      size="icon"
                      title="Adicionar descrição"
                      aria-pressed={colocando}
                      disabled={f.molde === null}
                      onClick={() => {
                        setColocando(!colocando);
                        setSelecao(null);
                      }}
                    >
                      <CirclePlus className="size-[18px]" aria-hidden />
                      <span className="sr-only">Adicionar descrição</span>
                    </Button>
                    {selecionada?.seta == null ? null : (
                      <Button
                        variant="secondary"
                        size="icon"
                        title={`Apagar seta ${selecionada.numero}`}
                        onClick={() => apagarSeta(selecionada.numero)}
                      >
                        <Eraser className="size-[18px]" aria-hidden />
                        <span className="sr-only">Apagar seta {selecionada.numero}</span>
                      </Button>
                    )}
                    <Button
                      variant="secondary"
                      size="icon"
                      title="Desfazer (Ctrl+Z)"
                      disabled={anteriores.length === 0}
                      onClick={desfazer}
                      aria-keyshortcuts="Control+Z"
                    >
                      <Undo2 className="size-[18px]" aria-hidden />
                      <span className="sr-only">Desfazer</span>
                    </Button>
                  </>
                }
              />
            </div>
          </div>
        </div>
      </Secao>
    </Formulario>
  );
}
