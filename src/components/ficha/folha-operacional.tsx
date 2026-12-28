"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, Plus } from "lucide-react";
import { AvisoVazio, BotaoRemover, CabecalhoFolha, CampoArea, ENTRADA, Faixa, VALOR, ValorImpresso } from "@/components/ficha/folha";
import { Button } from "@/components/ui/button";
import { carregarCatalogo } from "@/lib/acoes-catalogo";
import { acharLinha, sugerir, type LinhaCatalogo } from "@/lib/catalogo";
import { moverPasso, PASSO_VAZIO, type PassoOperacional } from "@/lib/ficha";
import { FormularioOperacional } from "@/components/ficha/formulario-operacional";
import { type Rascunho } from "@/lib/rascunho";
import { cn } from "@/lib/utils";

// Aba 7 da planilha: a ordem em que a peca e costurada. O numero da coluna e
// a posicao na lista, nunca um campo — gravado, dois passos poderiam alegar
// ser o 5 depois de alguem mover um deles.
const CELULA = "border border-outline-variant p-0 align-top";
const TITULO =
  "border border-outline-variant bg-surface-container px-gutter-sm py-2 font-body text-label-lg text-on-surface text-left";

// Teto dos dois campos de costura. O <textarea> impresso nao rola: o que passa
// das duas linhas some da folha sem aviso, e por isso o campo tem teto em vez
// de canto de arrastar. Medido no navegador na largura da folha (A4 deitado,
// 6mm de margem, os dois campos lado a lado = 538px cada): as duas linhas
// seguram 149 caracteres em texto corrido, 103 todo em caixa alta e 62 numa
// fila de "W".
//
// 500 por pedido do usuario (21/12/2026): area fixa com capacidade minima de
// 500 caracteres. As 10 linhas saem da mesma medicao: a 538px cabem ~74,5
// caracteres por linha em caixa mista e ~51,5 em caixa alta, entao 500 em
// maiuscula pedem 9,7 linhas. Com 10 nao ha rolagem nem corte no papel em
// nenhum dos dois casos — o que retira o `shortcut` que havia aqui, de subir
// `linhas` quando aparecesse um texto que a folha cortasse.
//
// Nao ha `overflow-hidden`: numa folha que e contrato, texto sumindo calado e
// pior que barra de rolagem. O teto e quem garante que nada se perde.
//
// 200 por pedido do usuario (23/12/2026), com o campo mais baixo: pela mesma
// medicao, 200 em caixa alta pedem 3,9 linhas de ~51,5 caracteres, e 4 linhas
// bastam sem rolagem nem corte.
export const MAXIMO_COSTURA = 200;
export const LINHAS_COSTURA = 4;

export function FolhaOperacional({
  rascunho,
  atualizar,
}: {
  rascunho: Rascunho;
  atualizar: (muda: (atual: Rascunho) => Rascunho) => void;
}) {
  const edicao = useEdicaoOperacional(rascunho, atualizar);
  const { f, mudarFicha, mudarPasso, mover, operacoes, pedirOperacoes, escolherOperacao } = edicao;
  const semObservacao = f.observacaoCostura.trim() === "";

  return (
    <>
      <FormularioOperacional edicao={edicao} />
      <div className="hidden print:contents">
        <CabecalhoFolha marca={f.marca} ficha={f} />

        {/* Os dois textos valem para a sequencia inteira, e a faccao le a
            margem antes do primeiro passo: por isso vem acima da tabela, como
            na planilha, e nao numa nota de rodape. */}
        <div
          className={cn(
            "grid grid-cols-1 border border-outline-variant lg:grid-cols-2 papel:grid-cols-2 papel:gap-px",
            // Sem observacao a margem fica com a linha inteira, em vez de metade
            // dela ao lado de um quadro em branco — e o texto da margem, que e
            // longo, para de quebrar em duas linhas.
            semObservacao && "print:grid-cols-1",
          )}
        >
          <section className="flex flex-col">
            <Faixa>Margem de costura</Faixa>
            <CampoArea
              rotulo="Margem de costura"
              valor={f.margemCostura}
              linhas={LINHAS_COSTURA}
              maximo={MAXIMO_COSTURA}
              className={cn(VALOR, "resize-none border-t border-outline-variant")}
              aoMudar={(v) => mudarFicha((ficha) => ({ ...ficha, margemCostura: v }))}
            />
          </section>
          <section className={cn("flex flex-col", semObservacao && "print:hidden")}>
            <Faixa>Observação</Faixa>
            <CampoArea
              rotulo="Observação da costura"
              valor={f.observacaoCostura}
              linhas={LINHAS_COSTURA}
              maximo={MAXIMO_COSTURA}
              className={cn(VALOR, "resize-none border-t border-outline-variant")}
              aoMudar={(v) => mudarFicha((ficha) => ({ ...ficha, observacaoCostura: v }))}
            />
          </section>
        </div>

        {/* flui-no-papel: 29 passos nao cabem numa folha, entao esta secao
            atravessa a quebra de pagina em vez de ser empurrada inteira para a
            proxima. Quem guarda a leitura e o papel:break-inside-avoid de cada
            <tr>, que impede um passo de nascer numa pagina e terminar na
            outra. */}
        <section className="flui-no-papel flex flex-col border border-outline-variant">
          <Faixa>Sequência operacional</Faixa>
          {f.passos.length === 0 ? (
            <AvisoVazio>
              Nenhum passo na sequência. Use “Passo” para criar o primeiro.
            </AvisoVazio>
          ) : (
            <div className="overflow-x-auto papel:overflow-visible">
              <table className="w-full border-collapse">
                <caption className="sr-only">
                  Sequência operacional: cada passo com a máquina e a informação de costura, na ordem em que a peça é
                  costurada
                </caption>
                <thead>
                  <tr>
                    <th scope="col" className={cn(TITULO, "w-[3.5rem] text-right")}>
                      Nº
                    </th>
                    <th scope="col" className={cn(TITULO, "w-[22rem]")}>
                      Operação
                    </th>
                    <th scope="col" className={cn(TITULO, "w-[8rem]")}>
                      Máquina
                    </th>
                    <th scope="col" className={TITULO}>
                      Informações de costura
                    </th>
                    <th scope="col" className="nao-imprime w-24 border border-outline-variant bg-surface-container">
                      <span className="sr-only">Mover e remover</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {f.passos.map((passo, i) => (
                    // Esta e a unica folha que passa de uma pagina: 27 passos
                    // nao cabem em 19,8cm. Sem isto o passo que cai na virada
                    // sai partido ao meio, com a operacao numa folha e a
                    // informacao de costura na outra.
                    <tr key={i} className="papel:break-inside-avoid">
                      {/* O numero e derivado da posicao: e a unica fonte da ordem,
                          e por isso nao e campo nem entra no banco. */}
                      <th
                        scope="row"
                        className={cn(CELULA, "px-gutter-sm py-2 text-right font-body text-body-md tabular-nums", VALOR)}
                      >
                        {i + 1}
                      </th>
                      <td className={CELULA}>
                        <input
                          type="text"
                          value={passo.operacao}
                          placeholder="Ex.: fechar laterais"
                          aria-label={`Operação do passo ${i + 1}`}
                          list={`operacoes-${i}`}
                          onFocus={pedirOperacoes}
                          onChange={(e) => escolherOperacao(i, e.target.value)}
                          className={cn(ENTRADA, VALOR, "print:hidden")}
                        />
                        <ValorImpresso valor={passo.operacao} className={VALOR} />
                        {/* <datalist> e do navegador: traz teclado, leitor de
                            tela e o teclado do celular sem CSS nenhum. O limite
                            de tres vem da lista que mandamos, nao do navegador. */}
                        <datalist id={`operacoes-${i}`}>
                          {sugerir(operacoes, passo.operacao, "operacao").map((l) => (
                            <option key={l.id} value={l.valores.operacao} />
                          ))}
                        </datalist>
                      </td>
                      <td className={CELULA}>
                        <input
                          type="text"
                          value={passo.maquina}
                          placeholder="Ex.: reta"
                          aria-label={`Máquina do passo ${i + 1}`}
                          onChange={(e) => mudarPasso(i, (p) => ({ ...p, maquina: e.target.value }))}
                          className={cn(ENTRADA, VALOR, "print:hidden")}
                        />
                        <ValorImpresso valor={passo.maquina} className={VALOR} />
                      </td>
                      <td className={CELULA}>
                        {/* A instrucao e longa e tem de sair inteira no papel: um
                            campo de altura fixa cortaria o resto em silencio, e e
                            esta a coluna que a costureira le. O span invisivel
                            empilhado da a altura do texto a celula, e o campo
                            preenche o que ele abriu. */}
                        <div className="grid">
                          <span
                            aria-hidden
                            className="col-start-1 row-start-1 invisible whitespace-pre-wrap px-gutter-sm py-2 font-body text-body-md"
                          >
                            {passo.informacao === "" ? " " : `${passo.informacao} `}
                          </span>
                          <textarea
                            rows={1}
                            value={passo.informacao}
                            placeholder="Ex.: margem de 0,8 cm"
                            aria-label={`Informação de costura do passo ${i + 1}`}
                            onChange={(e) => mudarPasso(i, (p) => ({ ...p, informacao: e.target.value }))}
                            className={cn(ENTRADA, VALOR, "col-start-1 row-start-1 min-h-0 resize-none overflow-hidden")}
                          />
                        </div>
                      </td>
                      <td className="nao-imprime border border-outline-variant">
                        <div className="flex items-center justify-center">
                          {/* Sem arrastar: dois botoes fazem a mesma reordenacao,
                              funcionam no teclado sem codigo a mais e nao tem como
                              soltar o passo no lugar errado. */}
                          <Button
                            variant="icon"
                            size="icon"
                            className="w-8 h-8"
                            disabled={i === 0}
                            onClick={() => mover(i, i - 1)}
                            aria-label={`Subir o passo ${i + 1}${passo.operacao === "" ? "" : `, ${passo.operacao}`}`}
                          >
                            <ArrowUp className="size-[16px]" aria-hidden />
                          </Button>
                          <Button
                            variant="icon"
                            size="icon"
                            className="w-8 h-8"
                            disabled={i === f.passos.length - 1}
                            onClick={() => mover(i, i + 1)}
                            aria-label={`Descer o passo ${i + 1}${passo.operacao === "" ? "" : `, ${passo.operacao}`}`}
                          >
                            <ArrowDown className="size-[16px]" aria-hidden />
                          </Button>
                          <BotaoRemover rotulo={`Remover o passo ${i + 1}${passo.operacao === "" ? "" : `, ${passo.operacao}`}`} onClick={() =>
                              mudarFicha((ficha) => ({ ...ficha, passos: ficha.passos.filter((_, j) => j !== i) }))
                            } />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="nao-imprime border-t border-outline-variant bg-surface-container-low px-gutter-sm py-gutter-sm">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => mudarFicha((ficha) => ({ ...ficha, passos: [...ficha.passos, { ...PASSO_VAZIO }] }))}
            >
              <Plus className="size-[18px]" aria-hidden />
              Passo
            </Button>
          </div>
        </section>
      </div>
    </>
  );
}

// A edicao da aba, que a folha e o formulario da tela dividem.
export function useEdicaoOperacional(rascunho: Rascunho, atualizar: (muda: (atual: Rascunho) => Rascunho) => void) {
  const f = rascunho.ficha;

  const mudarFicha = (muda: (atual: typeof f) => typeof f) =>
    atualizar((a) => ({ ...a, ficha: muda(a.ficha) }));

  const mudarPasso = (i: number, muda: (p: PassoOperacional) => PassoOperacional) =>
    mudarFicha((ficha) => ({ ...ficha, passos: ficha.passos.map((p, j) => (j === i ? muda(p) : p)) }));

  const mover = (de: number, para: number) =>
    mudarFicha((ficha) => ({ ...ficha, passos: moverPasso(ficha.passos, de, para) }));

  // As operacoes da casa, para sugerir enquanto se digita. Chegam no primeiro
  // foco e nao na abertura da ficha: quem nao mexe nesta aba nao paga a
  // leitura, que e a mesma regra da gaveta do catalogo. Se a leitura falhar, a
  // lista fica vazia e o campo continua sendo texto livre — sugestao e atalho,
  // nao porta de entrada.
  const [operacoes, setOperacoes] = useState<readonly LinhaCatalogo[]>([]);
  const [pedido, setPedido] = useState(false);
  const pedirOperacoes = () => {
    if (pedido) return;
    setPedido(true);
    void carregarCatalogo("operacional").then(setOperacoes, () => setOperacoes([]));
  };

  // Escolher uma sugestao preenche a linha inteira — operacao, maquina e
  // instrucao —, que e o que o catalogo sabe do passo. Com <datalist> escolher
  // e digitar chegam pelo mesmo evento, entao digitar o nome exato de uma
  // operacao do catalogo preenche igual: e o mesmo pedido, pelo teclado.
  const escolherOperacao = (i: number, valor: string) => {
    const achada = acharLinha(operacoes, valor, "operacao");
    mudarPasso(i, (p) =>
      achada === undefined
        ? { ...p, operacao: valor }
        : {
            ...p,
            operacao: achada.valores.operacao ?? valor,
            maquina: achada.valores.maquina ?? p.maquina,
            informacao: achada.valores.informacao ?? p.informacao,
          },
    );
  };

  return { f, mudarFicha, mudarPasso, mover, operacoes, pedirOperacoes, escolherOperacao };
}

export type EdicaoOperacional = ReturnType<typeof useEdicaoOperacional>;
