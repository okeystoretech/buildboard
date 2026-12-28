"use client";

import { Croqui } from "@/components/ficha/croqui";
import { BotaoRemover } from "@/components/ficha/folha";
import { BotaoAdicionar, CabecalhoResumo, CelulaTexto, Fixa, Formulario, Grade, Secao, Vazio } from "@/components/ficha/formulario";
import { FERRAMENTAS_IMAGENS, imagemAuxiliarVazia, type ImagemAuxiliar } from "@/lib/ficha";
import { type Rascunho } from "@/lib/rascunho";

/**
 * As Imagens auxiliares NA TELA. A caixa e a mesma da folha (paisagem): as
 * marcacoes moram em % dela, e outra proporcao na tela as tiraria do lugar no
 * papel. A legenda em preto, como na folha.
 */
export function FormularioImagens({
  rascunho,
  atualizar,
}: {
  rascunho: Rascunho;
  atualizar: (muda: (atual: Rascunho) => Rascunho) => void;
}) {
  const f = rascunho.ficha;
  const mudarImagens = (muda: (imagens: ImagemAuxiliar[]) => ImagemAuxiliar[]) =>
    atualizar((a) => ({ ...a, ficha: { ...a.ficha, imagens: muda([...a.ficha.imagens]) } }));
  const mudarImagem = (i: number, muda: (img: ImagemAuxiliar) => ImagemAuxiliar) =>
    mudarImagens((imagens) => imagens.map((img, j) => (j === i ? muda(img) : img)));

  return (
    <Formulario titulo={`${f.marca} · Imagens auxiliares de medidas · ${f.descricao} · ${f.referencia}`}>
      <CabecalhoResumo referencia={f.referencia} descricao={f.descricao} />
      <Secao titulo="Imagens auxiliares de medidas">
        {f.imagens.length === 0 ? (
          <Vazio>Nenhuma imagem auxiliar. Use “Imagem” para criar a primeira.</Vazio>
        ) : (
          <div className="grid grid-cols-1 gap-gutter-md lg:grid-cols-2">
            {f.imagens.map((img, i) => (
              <div key={i} className="flex min-w-0 flex-col gap-gutter-sm">
                <Grade className="grid-cols-[minmax(0,1fr)_3rem]">
                  <CelulaTexto
                    preto
                    rotulo={`Legenda da imagem ${i + 1}`}
                    valor={img.titulo}
                    placeholder="Ex.: detalhe do aviamento"
                    aoMudar={(v) => mudarImagem(i, (atual) => ({ ...atual, titulo: v }))}
                  />
                  <Fixa className="justify-center px-0">
                    <BotaoRemover
                      rotulo={`Remover a imagem ${i + 1}${img.titulo === "" ? "" : `, ${img.titulo}`}`}
                      onClick={() => mudarImagens((imagens) => imagens.filter((_, j) => j !== i))}
                    />
                  </Fixa>
                </Grade>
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
            ))}
          </div>
        )}
        <BotaoAdicionar onClick={() => mudarImagens((imagens) => [...imagens, imagemAuxiliarVazia()])}>Imagem</BotaoAdicionar>
      </Secao>
    </Formulario>
  );
}
