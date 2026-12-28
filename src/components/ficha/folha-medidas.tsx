"use client";

import { useRef, useState } from "react";
import { Plus } from "lucide-react";
import { AvisoVazio, BotaoRemover, CabecalhoFolha, ENTRADA, Faixa, VALOR, ValorImpresso } from "@/components/ficha/folha";
import { Button } from "@/components/ui/button";
import { acharLinha, sugerir, type LinhaCatalogo } from "@/lib/catalogo";
import { carregarCatalogo } from "@/lib/acoes-catalogo";
import {
  GRUPOS_MEDIDA,
  TABELAS_MEDIDA,
  interpretarDecimal,
  medidaVazia,
  type GrupoMedida,
  type MedidaPeca,
} from "@/lib/ficha";
import { formatarCm, semUnidade } from "@/lib/format";
import { type Rascunho, textosSemMedida } from "@/lib/rascunho";
import { FormularioMedidas } from "@/components/ficha/formulario-medidas";
import { cn } from "@/lib/utils";

// Aba 5 da planilha. Quatro tabelas na mesma folha, todas da mesma forma: uma
// parte, uma tolerancia e um valor por tamanho da grade. Tabela de verdade e
// nao a grade de celulas rotuladas do resto da ficha, pelo mesmo motivo do
// Pre Custo: com o rotulo repetido em cada celula nada caberia no A4, e o
// leitor de tela anunciaria "TAM 38" quinze vezes em vez de dizer a coluna.
const CELULA = "border border-outline-variant p-0 align-middle";
const TITULO =
  "border border-outline-variant bg-surface-container px-gutter-sm py-2 font-body text-label-lg text-on-surface text-left";

export function FolhaMedidas({
  rascunho,
  atualizar,
}: {
  rascunho: Rascunho;
  atualizar: (muda: (atual: Rascunho) => Rascunho) => void;
}) {
  const edicao = useEdicaoMedidas(rascunho, atualizar);
  const { f, texto, codigos, pedirCodigos, mudarMedida, escolherCodigo, mudarNumero, escreverEmCm, limparUnidade, adicionar, remover } = edicao;

  return (
    <>
      <FormularioMedidas edicao={edicao} />
      <div className="hidden print:contents">
        <CabecalhoFolha marca={f.marca} ficha={f} />

        {/* A coluna de medida e um tamanho da grade. Sem grade nao ha o que
            medir, e uma tabela de uma coluna so nao explica o que falta. */}
        {f.grade.length > 0 ? null : (
          <AvisoVazio className="border">
            A grade da peça está vazia. As colunas de medida são os tamanhos da grade — preencha a grade na Ficha
            Protótipo e elas aparecem aqui.
          </AvisoVazio>
        )}

        {GRUPOS_MEDIDA.map((grupo) => {
          const tabela = TABELAS_MEDIDA[grupo];
          // O indice real na lista vai junto: a lista e uma so para as quatro
          // tabelas, e remover pelo indice de dentro do grupo apagaria a linha
          // errada.
          const linhas = f.medidas.map((medida, i) => ({ medida, i })).filter((l) => l.medida.grupo === grupo);
          const colunas = (tabela.codigo ? 1 : 0) + 1 + (tabela.tolerancia ? 1 : 0) + f.grade.length;
          // Coluna de tolerancia sem uma tolerancia sequer: no papel sao 7rem de
          // celulas em branco atravessando a tabela, e a nota de rodape que
          // explica como le-la deixa de ter o que explicar. Na tela ela fica, que
          // e onde se digita. O colSpan da nota continua contando a coluna: o
          // navegador corta o que passa do fim da linha.
          const semTolerancia =
            tabela.tolerancia && linhas.every((l) => l.medida.toleranciaCm === null);

          return (
            // Tabela sem linha nao imprime: no papel ela gasta 2,1cm — mais que
            // tres linhas de medida de verdade — para dizer que esta vazia, e a
            // folha de Medidas nao tem essa folga. Na tela ela fica, porque e
            // dali que sai o botao de criar a primeira linha. Mesma regra da
            // celula vazia da Base, que tambem nao vai para a folha.
            <section
              key={grupo}
              className={cn("flex flex-col border border-outline-variant", linhas.length === 0 && "print:hidden")}
            >
              <Faixa>{tabela.titulo}</Faixa>
              {linhas.length === 0 ? (
                <AvisoVazio>
                  Nenhuma medida nesta tabela.
                </AvisoVazio>
              ) : (
                <div className="overflow-x-auto papel:overflow-visible">
                  <table className="w-full border-collapse">
                    <caption className="sr-only">
                      {tabela.titulo}: medida de cada parte em centímetros, por tamanho da grade
                    </caption>
                    <thead>
                      <tr>
                        {!tabela.codigo ? null : (
                          <th scope="col" className={cn(TITULO, "w-[5rem]")}>
                            Cód.
                          </th>
                        )}
                        <th scope="col" className={TITULO}>
                          Partes medidas
                        </th>
                        {!tabela.tolerancia ? null : (
                          <th scope="col" className={cn(TITULO, "w-[7rem]", semTolerancia && "print:hidden")}>
                            Tole. ±
                          </th>
                        )}
                        {f.grade.map((tamanho) => (
                          <th key={tamanho} scope="col" className={cn(TITULO, "w-[7rem] text-right")}>
                            Tam {tamanho}
                          </th>
                        ))}
                        <th scope="col" className="nao-imprime w-10 border border-outline-variant bg-surface-container">
                          <span className="sr-only">Remover</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {linhas.map(({ medida, i }) => (
                        <tr key={i}>
                          {!tabela.codigo ? null : (
                            <td className={CELULA}>
                              <input
                                type="text"
                                value={medida.codigo}
                                placeholder="Ex.: 01"
                                aria-label={`Código da linha ${i + 1}`}
                                list={`codigos-medida-${i}`}
                                onFocus={pedirCodigos}
                                onChange={(e) => escolherCodigo(i, e.target.value)}
                                className={cn(ENTRADA, VALOR, "tabular-nums", "print:hidden")}
                              />
                              <ValorImpresso valor={medida.codigo} className={cn(VALOR, "tabular-nums")} />
                              {/* O nome vai no corpo da opcao: codigo sozinho
                                  nao diz que medida e, e quem digita "18" nao
                                  tem como escolher entre dois 18 sem ele.
                                  <datalist> e do navegador — nao sai no papel
                                  nem pede CSS. */}
                              <datalist id={`codigos-medida-${i}`}>
                                {sugerir(codigos, medida.codigo, "codigo").map((l) => (
                                  <option key={l.id} value={l.valores.codigo}>
                                    {l.valores.nome}
                                  </option>
                                ))}
                              </datalist>
                            </td>
                          )}
                          <td className={CELULA}>
                            <input
                              type="text"
                              value={medida.nome}
                              placeholder="Ex.: largura do ombro"
                              aria-label={`Parte medida da linha ${i + 1}`}
                              onChange={(e) => mudarMedida(i, (m) => ({ ...m, nome: e.target.value }))}
                              className={cn(ENTRADA, VALOR, "print:hidden")}
                            />
                            <ValorImpresso valor={medida.nome} className={VALOR} />
                          </td>
                          {!tabela.tolerancia ? null : (
                            <td className={cn(CELULA, semTolerancia && "print:hidden")}>
                              {/* Vazio e o "X" da planilha: medida sem tolerancia.
                                  Por isso zero vira nulo em vez de ficar como
                                  zero, que significaria exigir a medida exata. */}
                              <input
                                type="text"
                                inputMode="decimal"
                                value={texto(`medida${i}.tolerancia`)}
                                placeholder="Ex.: 0,5 cm"
                                aria-label={`Tolerância da linha ${i + 1}, em centímetros`}
                                onChange={(e) =>
                                  mudarNumero(i, "tolerancia", e.target.value, (m, cm) => ({
                                    ...m,
                                    toleranciaCm: cm === 0 ? null : cm,
                                  }))
                                }
                                onFocus={limparUnidade(i, "tolerancia", (m, cm) => ({
                                  ...m,
                                  toleranciaCm: cm === 0 ? null : cm,
                                }))}
                                onBlur={escreverEmCm(i, "tolerancia", medida.toleranciaCm, (m, cm) => ({
                                  ...m,
                                  toleranciaCm: cm === 0 ? null : cm,
                                }))}
                                className={cn(ENTRADA, VALOR, "text-right tabular-nums", "print:hidden")}
                              />
                              <ValorImpresso valor={texto(`medida${i}.tolerancia`)} className={cn(VALOR, "text-right tabular-nums")} />
                            </td>
                          )}
                          {f.grade.map((tamanho) => (
                            <td key={tamanho} className={CELULA}>
                              <input
                                type="text"
                                inputMode="decimal"
                                value={texto(`medida${i}.tam.${tamanho}`)}
                                placeholder="Ex.: 18 cm"
                                aria-label={`Medida da linha ${i + 1} no tamanho ${tamanho}, em centímetros`}
                                onChange={(e) =>
                                  mudarNumero(i, `tam.${tamanho}`, e.target.value, (m, cm) => ({
                                    ...m,
                                    valores: { ...m.valores, [tamanho]: cm },
                                  }))
                                }
                                onFocus={limparUnidade(i, `tam.${tamanho}`, (m, cm) => ({
                                  ...m,
                                  valores: { ...m.valores, [tamanho]: cm },
                                }))}
                                onBlur={escreverEmCm(i, `tam.${tamanho}`, medida.valores[tamanho], (m, cm) => ({
                                  ...m,
                                  valores: { ...m.valores, [tamanho]: cm },
                                }))}
                                className={cn(ENTRADA, VALOR, "text-right tabular-nums", "print:hidden")}
                              />
                              <ValorImpresso valor={texto(`medida${i}.tam.${tamanho}`)} className={cn(VALOR, "text-right tabular-nums")} />
                            </td>
                          ))}
                          <td className="nao-imprime border border-outline-variant text-center">
                            <BotaoRemover rotulo={`Remover a linha ${i + 1}${medida.nome === "" ? "" : `, ${medida.nome}`}`} onClick={() => remover(i)} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    {/* A nota da planilha sai na folha: e ela que diz como ler a
                        tolerancia, e quem mede na faccao le o papel, nao a tela. */}
                    {grupo !== "pronta" ? null : (
                      <tfoot>
                        <tr>
                          <td
                            colSpan={colunas}
                            className={cn(
                              "border border-outline-variant px-gutter-sm py-2 font-body text-body-sm text-on-surface-variant",
                              semTolerancia && "print:hidden",
                            )}
                          >
                            As margens de tolerância valem para a circunferência total. Ex.: circunferência da cintura de
                            66 cm com ± 1 cm é liberada com 65 cm ou 67 cm na circunferência total.
                          </td>
                          <td className="nao-imprime border border-outline-variant" />
                        </tr>
                      </tfoot>
                    )}
                  </table>
                </div>
              )}
              <div className="nao-imprime border-t border-outline-variant bg-surface-container-low px-gutter-sm py-gutter-sm">
                <Button variant="secondary" size="sm" onClick={() => adicionar(grupo)}>
                  <Plus className="size-[18px]" aria-hidden />
                  Medida
                </Button>
              </div>
            </section>
          );
        })}
      </div>
    </>
  );
}

// A edicao da aba, que a folha e o formulario da tela dividem.
export function useEdicaoMedidas(rascunho: Rascunho, atualizar: (muda: (atual: Rascunho) => Rascunho) => void) {
  const f = rascunho.ficha;
  const texto = (k: string) => rascunho.textos[k] ?? "";

  // Os codigos de medida da casa, para sugerir enquanto se digita. Chegam no
  // primeiro foco e nao na abertura da ficha, como na Operacional: quem nao
  // mexe nesta aba nao paga a leitura. Leitura que falha deixa a lista vazia e
  // o campo segue texto livre — sugestao e atalho, nao porta de entrada.
  const [codigos, setCodigos] = useState<readonly LinhaCatalogo[]>([]);
  const [pedido, setPedido] = useState(false);
  // Codigo tem um a tres digitos: da para digitar um inteiro antes de a lista
  // chegar, e ai o nome nao entrava e parecia que a sugestao nao funcionava.
  // Fica guardado o que a pessoa digitou enquanto nao havia lista, e e so
  // essa linha que se completa depois — nunca por cima do que ela escreveu.
  const pendente = useRef<{ i: number; codigo: string } | null>(null);
  const pedirCodigos = () => {
    if (pedido) return;
    setPedido(true);
    void carregarCatalogo("codigos-de-medidas").then((lidas) => {
      setCodigos(lidas);
      const p = pendente.current;
      pendente.current = null;
      if (p === null) return;
      const achada = acharLinha(lidas, p.codigo, "codigo");
      if (achada === undefined) return;
      mudarMedida(p.i, (m) => (m.codigo !== p.codigo || m.nome !== "" ? m : { ...m, nome: achada.valores.nome ?? m.nome }));
    }, () => setCodigos([]));
  };

  const mudarMedida = (i: number, muda: (m: MedidaPeca) => MedidaPeca) =>
    atualizar((a) => ({
      ...a,
      ficha: { ...a.ficha, medidas: a.ficha.medidas.map((m, j) => (j === i ? muda(m) : m)) },
    }));

  // Escolher um codigo traz o nome da medida junto: e o que o catalogo sabe
  // da linha. Tolerancia e os valores por tamanho ficam como estao — sao desta
  // peca, nao do codigo. Com <datalist> escolher e digitar chegam pelo mesmo
  // evento, entao digitar o codigo exato preenche igual, pelo teclado.
  const escolherCodigo = (i: number, valor: string) => {
    const achada = acharLinha(codigos, valor, "codigo");
    if (codigos.length === 0) pendente.current = { i, codigo: valor };
    mudarMedida(i, (m) =>
      achada === undefined ? { ...m, codigo: valor } : { ...m, codigo: achada.valores.codigo ?? valor, nome: achada.valores.nome ?? m.nome },
    );
  };

  // O texto digitado e o numero interpretado andam juntos: a tela le o texto,
  // para "4," nao voltar como "4" no meio da digitacao, e a ficha guarda o
  // numero. Uma funcao so para os tres campos numericos da linha — tolerancia,
  // tamanho e molde — porque so muda onde o numero cai.
  const mudarNumero = (
    i: number,
    chave: string,
    valor: string,
    muda: (m: MedidaPeca, cm: number) => MedidaPeca,
  ) =>
    atualizar((a) => ({
      ...a,
      textos: { ...a.textos, [`medida${i}.${chave}`]: valor },
      ficha: {
        ...a.ficha,
        medidas: a.ficha.medidas.map((m, j) => (j === i ? muda(m, interpretarDecimal(valor)) : m)),
      },
    }));

  // Ao sair do campo a medida volta escrita com a unidade: "18" vira "18 cm".
  // So no blur, e so com valor: formatar a cada tecla tiraria a virgula da mao
  // de quem digita, e campo em branco continua em branco — e o "X" da planilha.
  const escreverEmCm = (
    i: number,
    chave: string,
    cm: number | null | undefined,
    muda: (m: MedidaPeca, cm: number) => MedidaPeca,
  ) => () => {
    if (texto(`medida${i}.${chave}`).trim() !== "" && cm !== null && cm !== undefined && cm > 0) {
      mudarNumero(i, chave, formatarCm(cm), muda);
    }
  };

  // E ao voltar ao campo a unidade sai, para a pessoa digitar sobre o numero e
  // nao sobre o "cm". So o texto na tela muda; a medida guardada nao.
  const limparUnidade = (
    i: number,
    chave: string,
    muda: (m: MedidaPeca, cm: number) => MedidaPeca,
  ) => () => {
    const atual = texto(`medida${i}.${chave}`);
    const limpo = semUnidade(atual);
    if (limpo !== atual) mudarNumero(i, chave, limpo, muda);
  };

  const adicionar = (grupo: GrupoMedida) =>
    atualizar((a) => ({ ...a, ficha: { ...a.ficha, medidas: [...a.ficha.medidas, { ...medidaVazia(), grupo }] } }));

  // Os textos das linhas seguintes andam uma casa para tras junto com elas,
  // senao quem remove a linha 3 ve a medida que digitou nela reaparecer na 4.
  const remover = (i: number) =>
    atualizar((a) => ({
      ...a,
      textos: textosSemMedida(a.textos, i),
      ficha: { ...a.ficha, medidas: a.ficha.medidas.filter((_, j) => j !== i) },
    }));

  return { f, texto, codigos, pedirCodigos, mudarMedida, escolherCodigo, mudarNumero, escreverEmCm, limparUnidade, adicionar, remover };
}

export type EdicaoMedidas = ReturnType<typeof useEdicaoMedidas>;
