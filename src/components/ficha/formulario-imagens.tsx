"use client";

import { Fragment } from "react";
import { Croqui } from "@/components/ficha/croqui";
import { BotaoRemover } from "@/components/ficha/folha";
import { BotaoAdicionar, CabecalhoResumo, Formulario, Secao, Vazio } from "@/components/ficha/formulario";
import { TabelaMedidasMolde } from "@/components/ficha/formulario-medidas-molde";
import type { EdicaoMolde } from "@/components/ficha/folha-medidas-molde";
import { FERRAMENTAS_IMAGENS, imagemAuxiliarVazia, type ImagemAuxiliar } from "@/lib/ficha";
import { type Rascunho } from "@/lib/rascunho";

/**
 * As Imagens auxiliares NA TELA, com a tabela do molde ao lado da primeira
 * (29/12/2026). A caixa e a mesma da folha (paisagem): as marcacoes moram em %
 * dela, e outra proporcao na tela as tiraria do lugar no papel.
 */
export function FormularioImagens({
  rascunho,
  atualizar,
  molde,
}: {
  rascunho: Rascunho;
  atualizar: (muda: (atual: Rascunho) => Rascunho) => void;
  molde: EdicaoMolde;
}) {
  const f = rascunho.ficha;
  const mudarImagens = (muda: (imagens: ImagemAuxiliar[]) => ImagemAuxiliar[]) =>
    atualizar((a) => ({ ...a, ficha: { ...a.ficha, imagens: muda([...a.ficha.imagens]) } }));
  const mudarImagem = (i: number, muda: (img: ImagemAuxiliar) => ImagemAuxiliar) =>
    mudarImagens((imagens) => imagens.map((img, j) => (j === i ? muda(img) : img)));

  return (
    <Formulario titulo={`${f.marca} · Imagens e Medidas do Molde · ${f.descricao} · ${f.referencia}`}>
      <CabecalhoResumo ficha={f} />
      <Secao titulo="Imagens e medidas do molde">
        {/* Lado a lado so onde a tabela cabe sem rolar; antes disso, ela desce. */}
        <div className="grid grid-cols-1 gap-gutter-md xl:grid-cols-2">
          {f.imagens.length === 0 ? (
            <>
              <Vazio>Nenhuma imagem auxiliar. Use “Imagem” para criar a primeira.</Vazio>
              <TabelaMedidasMolde edicao={molde} />
            </>
          ) : null}
          {f.imagens.map((img, i) => (
            <Fragment key={i}>
              <div className="flex min-w-0 flex-col gap-gutter-sm">
                {/* Sem legenda desde 28/12/2026 (pedido da casa): fica so o numero. A
                    legenda continua no dado; bloco sem imagem nem nota e linha em branco
                    e nao e gravado. */}
                <div className="flex items-center justify-between gap-gutter-sm">
                  <h3 className="font-body text-label-lg font-semibold text-on-surface">Imagem {i + 1}</h3>
                  <BotaoRemover
                    rotulo={`Remover a imagem ${i + 1}`}
                    onClick={() => mudarImagens((imagens) => imagens.filter((_, j) => j !== i))}
                  />
                </div>
                <div className="border border-outline-variant [&_.croqui-caixa]:w-full">
                  <Croqui
                    croqui={img.imagem}
                    marcacoes={img.marcacoes}
                    rotulo={`imagem ${i + 1}`}
                    aoTrocarImagem={(c) => mudarImagem(i, (atual) => ({ ...atual, imagem: c }))}
                    aoMudarMarcacoes={(m) => mudarImagem(i, (atual) => ({ ...atual, marcacoes: m }))}
                    ferramentas={FERRAMENTAS_IMAGENS}
                  />
                </div>
              </div>
              {i === 0 ? <TabelaMedidasMolde edicao={molde} /> : null}
            </Fragment>
          ))}
        </div>
        <BotaoAdicionar onClick={() => mudarImagens((imagens) => [...imagens, imagemAuxiliarVazia()])}>Imagem</BotaoAdicionar>
      </Secao>
    </Formulario>
  );
}
