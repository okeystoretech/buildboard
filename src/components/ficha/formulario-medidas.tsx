"use client";

import { Fragment } from "react";
import { BotaoRemover } from "@/components/ficha/folha";
import type { EdicaoMedidas } from "@/components/ficha/folha-medidas";
import { BotaoAdicionar, CabecalhoResumo, Entrada, Fixa, Formulario, Secao, Tabela, Vazio } from "@/components/ficha/formulario";
import { sugerir } from "@/lib/catalogo";
import { GRUPOS_MEDIDA, TABELAS_MEDIDA, type MedidaPeca } from "@/lib/ficha";

/** As Medidas NA TELA: as quatro tabelas da folha. Tudo em preto, como nela. */
export function FormularioMedidas({ edicao }: { edicao: EdicaoMedidas }) {
  const { f, texto, codigos, pedirCodigos, mudarMedida, escolherCodigo, mudarNumero, escreverEmCm, limparUnidade, adicionar, remover } =
    edicao;
  const naTolerancia = (m: MedidaPeca, cm: number) => ({ ...m, toleranciaCm: cm === 0 ? null : cm });
  const noTamanho = (tamanho: string) => (m: MedidaPeca, cm: number) => ({ ...m, valores: { ...m.valores, [tamanho]: cm } });

  return (
    <Formulario titulo={`${f.marca} · Medidas · ${f.descricao} · ${f.referencia}`}>
      <CabecalhoResumo referencia={f.referencia} descricao={f.descricao} />
      {f.grade.length > 0 ? null : (
        <Secao titulo="Grade">
          <Vazio>
            A grade da peça está vazia. As colunas de medida são os tamanhos da grade — preencha a grade na Ficha Protótipo
            e elas aparecem aqui.
          </Vazio>
        </Secao>
      )}

      {GRUPOS_MEDIDA.map((grupo) => {
        const tabela = TABELAS_MEDIDA[grupo];
        // O indice real vai junto: a lista e uma so para as quatro tabelas.
        const linhas = f.medidas.map((medida, i) => ({ medida, i })).filter((l) => l.medida.grupo === grupo);
        const colunas = [
          ...(tabela.codigo ? ["5rem"] : []),
          "minmax(12rem,1fr)",
          ...(tabela.tolerancia ? ["7rem"] : []),
          ...f.grade.map(() => "6.5rem"),
          "3rem",
        ];
        const titulos = [
          ...(tabela.codigo ? ["Cód."] : []),
          "Partes medidas",
          ...(tabela.tolerancia ? ["Tole. ±"] : []),
          ...f.grade.map((t) => `Tam ${t}`),
          "",
        ];
        const minimo = `${(tabela.codigo ? 5 : 0) + 12 + (tabela.tolerancia ? 7 : 0) + 6.5 * f.grade.length + 3}rem`;
        return (
          <Secao key={grupo} titulo={tabela.titulo}>
            {linhas.length === 0 ? (
              <Vazio>Nenhuma medida nesta tabela.</Vazio>
            ) : (
              <Tabela rotulo={tabela.titulo} colunas={colunas.join(" ")} titulos={titulos} minimo={minimo}>
                {linhas.map(({ medida, i }) => (
                  <Fragment key={i}>
                    {!tabela.codigo ? null : (
                      <span className="contents">
                        <Entrada
                          preto
                          className="tabular-nums"
                          aria-label={`Código da linha ${i + 1}`}
                          list={`form-codigos-medida-${i}`}
                          value={medida.codigo}
                          placeholder="Ex.: 01"
                          onFocus={pedirCodigos}
                          onChange={(e) => escolherCodigo(i, e.target.value)}
                        />
                        <datalist id={`form-codigos-medida-${i}`}>
                          {sugerir(codigos, medida.codigo, "codigo").map((l) => (
                            <option key={l.id} value={l.valores.codigo}>
                              {l.valores.nome}
                            </option>
                          ))}
                        </datalist>
                      </span>
                    )}
                    <Entrada
                      preto
                      aria-label={`Parte medida da linha ${i + 1}`}
                      value={medida.nome}
                      placeholder="Ex.: largura do ombro"
                      onChange={(e) => mudarMedida(i, (m) => ({ ...m, nome: e.target.value }))}
                    />
                    {!tabela.tolerancia ? null : (
                      // Vazio e o "X" da planilha: medida sem tolerancia.
                      <Entrada
                        preto
                        className="text-right tabular-nums"
                        inputMode="decimal"
                        aria-label={`Tolerância da linha ${i + 1}, em centímetros`}
                        value={texto(`medida${i}.tolerancia`)}
                        placeholder="Ex.: 0,5 cm"
                        onChange={(e) => mudarNumero(i, "tolerancia", e.target.value, naTolerancia)}
                        onFocus={limparUnidade(i, "tolerancia", naTolerancia)}
                        onBlur={escreverEmCm(i, "tolerancia", medida.toleranciaCm, naTolerancia)}
                      />
                    )}
                    {f.grade.map((tamanho) => (
                      <Entrada
                        key={tamanho}
                        preto
                        className="text-right tabular-nums"
                        inputMode="decimal"
                        aria-label={`Medida da linha ${i + 1} no tamanho ${tamanho}, em centímetros`}
                        value={texto(`medida${i}.tam.${tamanho}`)}
                        placeholder="Ex.: 18 cm"
                        onChange={(e) => mudarNumero(i, `tam.${tamanho}`, e.target.value, noTamanho(tamanho))}
                        onFocus={limparUnidade(i, `tam.${tamanho}`, noTamanho(tamanho))}
                        onBlur={escreverEmCm(i, `tam.${tamanho}`, medida.valores[tamanho], noTamanho(tamanho))}
                      />
                    ))}
                    <Fixa className="justify-center px-0">
                      <BotaoRemover
                        rotulo={`Remover a linha ${i + 1}${medida.nome === "" ? "" : `, ${medida.nome}`}`}
                        onClick={() => remover(i)}
                      />
                    </Fixa>
                  </Fragment>
                ))}
              </Tabela>
            )}
            {grupo !== "pronta" ? null : (
              <p className="font-body text-body-sm text-on-surface-variant">
                As margens de tolerância valem para a circunferência total. Ex.: circunferência da cintura de 66 cm com ±
                1 cm é liberada com 65 cm ou 67 cm na circunferência total.
              </p>
            )}
            <BotaoAdicionar onClick={() => adicionar(grupo)}>Medida</BotaoAdicionar>
          </Secao>
        );
      })}
    </Formulario>
  );
}
