"use client";

import { Plus } from "lucide-react";
import { AvisoVazio, BotaoRemover, CabecalhoFolha, ENTRADA, Faixa, RESULTADO, VALOR, ValorImpresso } from "@/components/ficha/folha";
import { FormularioPreCusto } from "@/components/ficha/formulario-pre-custo";
import { Button } from "@/components/ui/button";
import { interpretarDecimal, preCustoTotal, totalDaLinha } from "@/lib/ficha";
import { formatarReais, semUnidade } from "@/lib/format";
import { marcaPorNome, precoSugerido } from "@/lib/marcas";
import type { Rascunho } from "@/lib/rascunho";
import { cn } from "@/lib/utils";

// A folha nao tem vermelho: na planilha do usuario o Pre Custo inteiro e
// preto — o vermelho dela marca o que identifica a peca, e custo nao
// identifica. Os dois totais saem em negrito por serem conta, nao digitacao.
// Aba 3 da planilha. Tabela de verdade e nao a grade de celulas rotuladas do
// resto da ficha: aqui sao quatro colunas iguais em dez ou mais linhas, e com
// rotulo repetido em cada celula a folha nao caberia no A4 — alem de o leitor
// de tela passar a anunciar "Valor" quarenta vezes em vez de dizer a coluna.
const CELULA = "border border-outline-variant p-0 align-middle";

// O fator como a casa o escreve: "3,3" e "2,84", sem zero inventado no fim.
const formatarFator = (n: number | undefined) =>
  n === undefined ? "" : n.toLocaleString("pt-BR", { maximumFractionDigits: 2 });
const TITULO = "border border-outline-variant bg-surface-container px-gutter-sm py-2 font-body text-label-lg text-on-surface text-left";

/**
 * O que se muda no Pre Custo, igual para o formulario de tela e para a folha:
 * os dois escrevem o mesmo rascunho pelas mesmas funcoes.
 */
export function edicaoDoPreCusto(rascunho: Rascunho, atualizar: (muda: (atual: Rascunho) => Rascunho) => void) {
  const f = rascunho.ficha;
  const texto = (k: string) => rascunho.textos[k] ?? "";

  const mudarNome = (i: number, v: string) =>
    atualizar((a) => ({
      ...a,
      ficha: {
        ...a.ficha,
        materiasPrimas: a.ficha.materiasPrimas.map((m, j) => (j === i ? { ...m, nome: v } : m)),
      },
    }));

  // O que foi digitado e o numero interpretado andam juntos: sem guardar o
  // texto, "1," some da tela no instante em que a pessoa digita a virgula.
  const mudarNumero = (i: number, campo: "quantidade" | "valor", v: string) =>
    atualizar((a) => ({
      ...a,
      textos: { ...a.textos, [`materia${i}.${campo}`]: v },
      ficha: {
        ...a.ficha,
        materiasPrimas: a.ficha.materiasPrimas.map((m, j) =>
          j === i ? { ...m, [campo]: interpretarDecimal(v) } : m,
        ),
      },
    }));

  // Ao sair do campo o valor volta escrito do jeito da casa: "8" vira
  // "R$ 8,00". Durante a digitacao, nao — formatar a cada tecla tiraria a
  // virgula da mao de quem digita. Campo em branco fica em branco: a folha
  // impressa diz "sem resposta", nao "R$ 0,00".
  const escreverEmReais = (i: number, valor: number) => () => {
    if (texto(`materia${i}.valor`).trim() !== "") mudarNumero(i, "valor", formatarReais(valor));
  };

  // E ao voltar ao campo a unidade sai, para a pessoa digitar sobre o numero e
  // nao sobre o "R$". O valor guardado nao muda: so o texto na tela.
  const limparUnidade = (i: number) => () => {
    const atual = texto(`materia${i}.valor`);
    const limpo = semUnidade(atual);
    if (limpo !== atual) mudarNumero(i, "valor", limpo);
  };

  const adicionar = () =>
    atualizar((a) => ({
      ...a,
      ficha: { ...a.ficha, materiasPrimas: [...a.ficha.materiasPrimas, { nome: "", quantidade: 0, valor: 0 }] },
    }));

  // Os textos das linhas seguintes andam uma casa para tras junto com elas,
  // senao quem remove a linha 3 ve o que digitou nela reaparecer na 4.
  const remover = (i: number) =>
    atualizar((a) => {
      const textos = { ...a.textos };
      for (let j = i; j < a.ficha.materiasPrimas.length; j++) {
        for (const campo of ["quantidade", "valor"] as const) {
          const seguinte = textos[`materia${j + 1}.${campo}`];
          if (seguinte === undefined) delete textos[`materia${j}.${campo}`];
          else textos[`materia${j}.${campo}`] = seguinte;
        }
      }
      return {
        ...a,
        textos,
        ficha: { ...a.ficha, materiasPrimas: a.ficha.materiasPrimas.filter((_, j) => j !== i) },
      };
    });

  const total = preCustoTotal(f.materiasPrimas);
  // Derivado na hora, nunca gravado: guardado, o preco sugerido discordaria do
  // custo na primeira materia-prima que mudasse de valor.
  const sugerido = precoSugerido(total, marcaPorNome(f.marca));
  return { f, texto, mudarNome, mudarNumero, escreverEmReais, limparUnidade, adicionar, remover, total, sugerido, formatarFator };
}
export type EdicaoPreCusto = ReturnType<typeof edicaoDoPreCusto>;

export function FolhaPreCusto({
  rascunho,
  atualizar,
}: {
  rascunho: Rascunho;
  atualizar: (muda: (atual: Rascunho) => Rascunho) => void;
}) {
  const edicao = edicaoDoPreCusto(rascunho, atualizar);
  const { f, texto, mudarNome, mudarNumero, escreverEmReais, limparUnidade, adicionar, remover, total, sugerido } = edicao;

  return (
    <>
      <FormularioPreCusto edicao={edicao} />
      {/* A folha so existe no papel; na tela a aba e o formulario acima. */}
      <div className="hidden print:contents">
      <CabecalhoFolha marca={f.marca} ficha={f} />

      <section className="flex flex-col border border-outline-variant">
        <Faixa>Matérias-primas</Faixa>
        {f.materiasPrimas.length === 0 ? (
          <AvisoVazio>
            Nenhuma matéria-prima listada. O total da peça sai da soma destas linhas.
          </AvisoVazio>
        ) : (
          <div className="overflow-x-auto papel:overflow-visible">
            <table className="w-full border-collapse">
              <caption className="sr-only">
                Matérias-primas do pré-custo: quantidade, valor unitário e total por linha
              </caption>
              <thead>
                <tr>
                  <th scope="col" className={TITULO}>
                    Matéria-prima
                  </th>
                  <th scope="col" className={cn(TITULO, "w-[9rem]")}>
                    Quantidade
                  </th>
                  <th scope="col" className={cn(TITULO, "w-[9rem]")}>
                    Valor
                  </th>
                  <th scope="col" className={cn(TITULO, "w-[9rem]")}>
                    Total
                  </th>
                  <th scope="col" className="nao-imprime w-10 border border-outline-variant bg-surface-container">
                    <span className="sr-only">Remover</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {f.materiasPrimas.map((materia, i) => (
                  <tr key={i}>
                    <td className={CELULA}>
                      <input
                        type="text"
                        value={materia.nome}
                        placeholder="Ex.: entretela"
                        aria-label={`Matéria-prima da linha ${i + 1}`}
                        onChange={(e) => mudarNome(i, e.target.value)}
                        className={cn(ENTRADA, VALOR, "print:hidden")}
                      />
                      <ValorImpresso valor={materia.nome} className={VALOR} />
                    </td>
                    <td className={CELULA}>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={texto(`materia${i}.quantidade`)}
                        placeholder="Ex.: 1,74"
                        aria-label={`Quantidade da linha ${i + 1}`}
                        onChange={(e) => mudarNumero(i, "quantidade", e.target.value)}
                        className={cn(ENTRADA, VALOR, "text-right tabular-nums", "print:hidden")}
                      />
                      <ValorImpresso valor={texto(`materia${i}.quantidade`)} className={cn(VALOR, "text-right tabular-nums")} />
                    </td>
                    <td className={CELULA}>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={texto(`materia${i}.valor`)}
                        placeholder="Ex.: R$ 8,00"
                        aria-label={`Valor unitário da linha ${i + 1}, em reais`}
                        onChange={(e) => mudarNumero(i, "valor", e.target.value)}
                        onFocus={limparUnidade(i)}
                        onBlur={escreverEmReais(i, materia.valor)}
                        className={cn(ENTRADA, VALOR, "text-right tabular-nums", "print:hidden")}
                      />
                      <ValorImpresso valor={texto(`materia${i}.valor`)} className={cn(VALOR, "text-right tabular-nums")} />
                    </td>
                    {/* Saida, nao entrada: o total e quantidade vezes valor, e
                        um input aqui convidaria a digitar por cima da conta. */}
                    <td className={cn(CELULA, "px-gutter-sm py-2 text-right")}>
                      <output className={cn("font-body text-body-md tabular-nums", VALOR, RESULTADO)}>
                        {formatarReais(totalDaLinha(materia))}
                      </output>
                    </td>
                    <td className="nao-imprime border border-outline-variant text-center">
                      <BotaoRemover rotulo={`Remover a linha ${i + 1}${materia.nome === "" ? "" : `, ${materia.nome}`}`} onClick={() => remover(i)} />
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <th scope="row" colSpan={3} className={cn(TITULO, "text-right")}>
                    Pré Custo Total
                  </th>
                  <td className={cn(CELULA, "px-gutter-sm py-2 text-right bg-surface-container-lowest")}>
                    <output className={cn("font-body text-body-md tabular-nums", VALOR, RESULTADO)}>
                      {formatarReais(total)}
                    </output>
                  </td>
                  <td className="nao-imprime border border-outline-variant" />
                </tr>
                {sugerido === null ? null : (
                  <>
                    <tr>
                      <th scope="row" colSpan={3} className={cn(TITULO, "text-right font-normal")}>
                        Atacado sugerido{" "}
                        <span className="text-on-surface-variant tabular-nums">(custo × {formatarFator(marcaPorNome(f.marca)?.atacado)})</span>
                      </th>
                      <td className={cn(CELULA, "px-gutter-sm py-2 text-right bg-surface-container-lowest")}>
                        <output className={cn("font-body text-body-md tabular-nums", VALOR, RESULTADO)}>
                          {formatarReais(sugerido.atacado)}
                        </output>
                      </td>
                      <td className="nao-imprime border border-outline-variant" />
                    </tr>
                    <tr>
                      <th scope="row" colSpan={3} className={cn(TITULO, "text-right font-normal")}>
                        Varejo sugerido{" "}
                        <span className="text-on-surface-variant tabular-nums">(custo × {formatarFator(marcaPorNome(f.marca)?.varejo)})</span>
                      </th>
                      <td className={cn(CELULA, "px-gutter-sm py-2 text-right bg-surface-container-lowest")}>
                        <output className={cn("font-body text-body-md tabular-nums", VALOR, RESULTADO)}>
                          {formatarReais(sugerido.varejo)}
                        </output>
                      </td>
                      <td className="nao-imprime border border-outline-variant" />
                    </tr>
                  </>
                )}
              </tfoot>
            </table>
          </div>
        )}
        <div className="nao-imprime border-t border-outline-variant bg-surface-container-low px-gutter-sm py-gutter-sm">
          <Button variant="secondary" size="sm" onClick={adicionar}>
            <Plus className="size-[18px]" aria-hidden />
            Matéria-prima
          </Button>
        </div>
      </section>
      </div>
    </>
  );
}
