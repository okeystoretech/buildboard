"use client";

import { Fragment } from "react";
import { TINTA_DIFERENCA, type EdicaoMolde } from "@/components/ficha/folha-medidas-molde";
import { Entrada, Fixa, Tabela, Vazio } from "@/components/ficha/formulario";
import { diferencaDoMolde, medidaDoPiloto, sinalDaDiferenca } from "@/lib/ficha";
import { formatarCm, formatarDiferencaCm, semUnidade } from "@/lib/format";
import { cn } from "@/lib/utils";

/**
 * As Medidas do Molde NA TELA, ao lado da foto (formulario-imagens.tsx).
 * Codigo, parte e piloto vem da aba Medidas e so se leem; o campo e o molde. A
 * diferenca leva o semaforo da folha.
 */
export function TabelaMedidasMolde({ edicao }: { edicao: EdicaoMolde }) {
  const { f, texto, linhas, mudarMolde } = edicao;
  return (
    <div className="flex min-w-0 flex-col gap-gutter-sm">
      {/* A mesma altura da linha "Imagem 1" ao lado, que tem o botao de remover. */}
      <h3 className="flex min-h-8 items-center font-body text-label-lg font-semibold text-on-surface">Medidas do molde</h3>
      {linhas.length === 0 ? (
        <Vazio>
          Nenhuma parte medida. As partes desta tabela são as mesmas da aba Medidas, tabela da peça pronta: crie-as lá e
          elas aparecem aqui para receber a medida do molde.
        </Vazio>
      ) : (
        <Tabela
          rotulo="Medidas do molde"
          colunas="3.75rem minmax(8rem,1fr) 5.75rem 6rem 6.25rem"
          titulos={["Cód.", "Partes medidas", "Molde", `Piloto${f.tamanhoPiloto === "" ? "" : ` (tam ${f.tamanhoPiloto})`}`, "Diferença"]}
          minimo="30rem"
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
    </div>
  );
}
