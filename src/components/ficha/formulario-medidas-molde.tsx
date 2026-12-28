"use client";

import { Fragment } from "react";
import { TINTA_DIFERENCA, type EdicaoMolde } from "@/components/ficha/folha-medidas-molde";
import { CabecalhoResumo, Entrada, Fixa, Formulario, Secao, Tabela, Vazio } from "@/components/ficha/formulario";
import { diferencaDoMolde, medidaDoPiloto, sinalDaDiferenca } from "@/lib/ficha";
import { formatarCm, formatarDiferencaCm, semUnidade } from "@/lib/format";
import { cn } from "@/lib/utils";

/**
 * As Medidas do Molde NA TELA. Codigo, parte e piloto vem da aba Medidas e so
 * se leem; o campo e o molde. A diferenca leva o semaforo da folha.
 */
export function FormularioMedidasMolde({ edicao }: { edicao: EdicaoMolde }) {
  const { f, texto, linhas, mudarMolde } = edicao;
  return (
    <Formulario titulo={`${f.marca} · Medidas do Molde · ${f.descricao} · ${f.referencia}`}>
      <CabecalhoResumo referencia={f.referencia} descricao={f.descricao} />
      <Secao titulo="Medidas do molde">
        {linhas.length === 0 ? (
          <Vazio>
            Nenhuma parte medida. As partes desta folha são as mesmas da aba Medidas, tabela da peça pronta — crie-as lá e
            elas aparecem aqui para receber a medida do molde.
          </Vazio>
        ) : (
          <Tabela
            rotulo="Medidas do molde"
            colunas="5rem minmax(12rem,1fr) 8rem 8rem 8rem"
            titulos={["Cód.", "Partes medidas", "Molde", `Piloto${f.tamanhoPiloto === "" ? "" : ` (tam ${f.tamanhoPiloto})`}`, "Diferença"]}
            minimo="41rem"
          >
            {linhas.map(({ medida, i }) => {
              const diferenca = diferencaDoMolde(medida, f.tamanhoPiloto);
              return (
                <Fragment key={i}>
                  <Fixa className="tabular-nums">{medida.codigo}</Fixa>
                  <Fixa>{medida.nome}</Fixa>
                  <Entrada
                    preto
                    className="text-right tabular-nums"
                    inputMode="decimal"
                    aria-label={`Medida no molde de ${medida.nome === "" ? `linha ${i + 1}` : medida.nome}, em centímetros`}
                    value={texto(`medida${i}.molde`)}
                    placeholder="Ex.: 18,2 cm"
                    onChange={(e) => mudarMolde(i, e.target.value)}
                    onFocus={() => {
                      const atual = texto(`medida${i}.molde`);
                      const limpo = semUnidade(atual);
                      if (limpo !== atual) mudarMolde(i, limpo);
                    }}
                    onBlur={() => {
                      if (texto(`medida${i}.molde`).trim() !== "" && medida.moldeCm !== null) mudarMolde(i, formatarCm(medida.moldeCm));
                    }}
                  />
                  <Fixa className="justify-end tabular-nums">
                    <output>{formatarCm(medidaDoPiloto(medida, f.tamanhoPiloto))}</output>
                  </Fixa>
                  <Fixa className={cn("justify-end font-semibold tabular-nums", TINTA_DIFERENCA[sinalDaDiferenca(diferenca)])}>
                    <output>{formatarDiferencaCm(diferenca)}</output>
                  </Fixa>
                </Fragment>
              );
            })}
          </Tabela>
        )}
      </Secao>
    </Formulario>
  );
}
