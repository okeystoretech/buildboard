"use client";

import { Fragment } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import { BotaoRemover } from "@/components/ficha/folha";
import { LINHAS_COSTURA, MAXIMO_COSTURA, type EdicaoOperacional } from "@/components/ficha/folha-operacional";
import {
  BotaoAdicionar,
  CabecalhoResumo,
  CelulaArea,
  ENTRADA_CELULA,
  Entrada,
  Fixa,
  focarDepois,
  Formulario,
  Grade,
  Secao,
  Tabela,
  Vazio,
} from "@/components/ficha/formulario";
import { sugerir } from "@/lib/catalogo";
import { PASSO_VAZIO } from "@/lib/ficha";
import { cn } from "@/lib/utils";

// Subir e descer no mesmo traje do "x" de excluir: so o icone, sem moldura.
const SETA =
  "inline-flex size-8 shrink-0 items-center justify-center rounded-sm text-on-surface-variant transition-colors hover:text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary disabled:pointer-events-none disabled:opacity-40 [@media(pointer:coarse)]:size-11";

/** A Ficha Operacional NA TELA. Tudo em preto, como na folha. */
export function FormularioOperacional({ edicao }: { edicao: EdicaoOperacional }) {
  const { f, mudarFicha, mudarPasso, mover, operacoes, pedirOperacoes, escolherOperacao } = edicao;
  return (
    <Formulario titulo={`${f.marca} · Ficha Operacional · ${f.descricao} · ${f.referencia}`}>
      <CabecalhoResumo referencia={f.referencia} descricao={f.descricao} />
      <Secao titulo="Costura">
        <Grade className="grid-cols-1 lg:grid-cols-2">
          <CelulaArea
            preto
            rotulo="Margem de costura"
            linhas={LINHAS_COSTURA}
            maximo={MAXIMO_COSTURA}
            valor={f.margemCostura}
            aoMudar={(v) => mudarFicha((ficha) => ({ ...ficha, margemCostura: v }))}
          />
          <CelulaArea
            preto
            rotulo="Observação"
            linhas={LINHAS_COSTURA}
            maximo={MAXIMO_COSTURA}
            valor={f.observacaoCostura}
            aoMudar={(v) => mudarFicha((ficha) => ({ ...ficha, observacaoCostura: v }))}
          />
        </Grade>
      </Secao>

      <Secao titulo="Sequência operacional">
        {f.passos.length === 0 ? (
          <Vazio>Nenhum passo na sequência. Use “Passo” para criar o primeiro.</Vazio>
        ) : (
          <Tabela
            rotulo="Sequência operacional"
            colunas="3.5rem minmax(0,2fr) 10rem minmax(0,3fr) 7.5rem"
            titulos={["Nº", "Operação", "Máquina", "Informações de costura", ""]}
            minimo="48rem"
          >
            {f.passos.map((passo, i) => {
              const nome = `${i + 1}${passo.operacao === "" ? "" : `, ${passo.operacao}`}`;
              return (
                <Fragment key={i}>
                  {/* O numero e a posicao na lista: nao e campo. */}
                  <Fixa className="justify-center tabular-nums">{i + 1}</Fixa>
                  <span className="contents">
                    <Entrada
                      preto
                      aria-label={`Operação do passo ${i + 1}`}
                      list={`form-operacoes-${i}`}
                      value={passo.operacao}
                      placeholder="Ex.: fechar laterais"
                      onFocus={pedirOperacoes}
                      onChange={(e) => escolherOperacao(i, e.target.value)}
                    />
                    <datalist id={`form-operacoes-${i}`}>
                      {sugerir(operacoes, passo.operacao, "operacao").map((l) => (
                        <option key={l.id} value={l.valores.operacao} />
                      ))}
                    </datalist>
                  </span>
                  <Entrada
                    preto
                    aria-label={`Máquina do passo ${i + 1}`}
                    value={passo.maquina}
                    placeholder="Ex.: reta"
                    onChange={(e) => mudarPasso(i, (p) => ({ ...p, maquina: e.target.value }))}
                  />
                  {/* A instrucao cresce com o texto: o span invisivel empilhado
                      da a altura, e o campo preenche o que ele abriu. */}
                  <div className="grid bg-surface-container-lowest">
                    <span
                      aria-hidden
                      className="invisible col-start-1 row-start-1 whitespace-pre-wrap break-words px-gutter-md py-1.5 font-body text-body-md"
                    >
                      {passo.informacao === "" ? " " : `${passo.informacao} `}
                    </span>
                    <textarea
                      rows={1}
                      value={passo.informacao}
                      placeholder="Ex.: margem de 0,8 cm"
                      aria-label={`Informação de costura do passo ${i + 1}`}
                      onChange={(e) => mudarPasso(i, (p) => ({ ...p, informacao: e.target.value }))}
                      className={cn(ENTRADA_CELULA, "text-on-surface col-start-1 row-start-1 resize-none overflow-hidden")}
                    />
                  </div>
                  <Fixa className="justify-center gap-0 px-0">
                    {/* Sem arrastar: dois botoes fazem a mesma reordenacao e
                        funcionam no teclado. */}
                    <button
                      type="button"
                      className={SETA}
                      title={`Subir o passo ${nome}`}
                      disabled={i === 0}
                      onClick={() => mover(i, i - 1)}
                      aria-label={`Subir o passo ${nome}`}
                    >
                      <ArrowUp className="size-[18px]" aria-hidden />
                    </button>
                    <button
                      type="button"
                      className={SETA}
                      title={`Descer o passo ${nome}`}
                      disabled={i === f.passos.length - 1}
                      onClick={() => mover(i, i + 1)}
                      aria-label={`Descer o passo ${nome}`}
                    >
                      <ArrowDown className="size-[18px]" aria-hidden />
                    </button>
                    <BotaoRemover
                      rotulo={`Remover o passo ${nome}`}
                      onClick={(e) => {
                        mudarFicha((ficha) => ({ ...ficha, passos: ficha.passos.filter((_, j) => j !== i) }));
                        focarDepois(e, `input[aria-label="Operação do passo ${Math.max(i, 1)}"]`);
                      }}
                    />
                  </Fixa>
                </Fragment>
              );
            })}
          </Tabela>
        )}
        <BotaoAdicionar onClick={() => mudarFicha((ficha) => ({ ...ficha, passos: [...ficha.passos, { ...PASSO_VAZIO }] }))}>
          Passo
        </BotaoAdicionar>
      </Secao>
    </Formulario>
  );
}
