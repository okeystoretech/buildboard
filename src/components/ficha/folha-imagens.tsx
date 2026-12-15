"use client";

import { Plus, X } from "lucide-react";
import { Croqui } from "@/components/ficha/croqui";
import { CabecalhoFolha, ENTRADA, Faixa, VALOR, ValorImpresso } from "@/components/ficha/folha";
import { Button } from "@/components/ui/button";
import { FERRAMENTAS_IMAGENS, imagemAuxiliarVazia, type ImagemAuxiliar } from "@/lib/ficha";
import { type Rascunho } from "@/lib/rascunho";
import { cn } from "@/lib/utils";

// Aba 8 da planilha, "Imagens auxiliares de medidas": a foto do aviamento ou
// da textura com uma caixa de texto marcando o detalhe. E a mesma anotacao do
// croqui, entao e o mesmo componente — duplica-lo traria junto o upload, o
// arraste, a colagem e o desenho da marcacao.
//
// O que muda e so o conjunto de ferramentas. Aqui a foto e de uma peca real e
// o que se marca e o caminho de uma medida sobre ela: a ponta da seta nao diz
// nada e o traco e tudo, entao entram a linha reta e o rabisco e sai a seta.
export function FolhaImagens({
  rascunho,
  atualizar,
}: {
  rascunho: Rascunho;
  atualizar: (muda: (atual: Rascunho) => Rascunho) => void;
}) {
  const f = rascunho.ficha;

  const mudarImagem = (i: number, muda: (img: ImagemAuxiliar) => ImagemAuxiliar) =>
    atualizar((a) => ({
      ...a,
      ficha: { ...a.ficha, imagens: a.ficha.imagens.map((img, j) => (j === i ? muda(img) : img)) },
    }));

  return (
    <>
      <CabecalhoFolha
        marca={f.marca}
        aba="Imagens auxiliares de medidas"
        descricao={f.descricao}
        referencia={f.referencia}
        identificaNoPapel
      />

      {f.imagens.length === 0 ? (
        <p className="nao-imprime border border-outline-variant px-gutter-sm py-gutter-md font-body text-body-md text-on-surface-variant">
          Nenhuma imagem auxiliar. Use “Imagem” para criar a primeira.
        </p>
      ) : (
        // Duas por folha, como na planilha: uma por linha desperdicaria metade
        // da largura do A4 deitado e dobraria o numero de paginas.
        <div className="grid grid-cols-1 gap-gutter-md lg:grid-cols-2 print:grid-cols-2 print:gap-px">
          {f.imagens.map((img, i) => (
            // A imagem nao se parte na virada da pagina: metade da foto numa
            // folha e a legenda noutra nao diz nada a quem confere a peca.
            <section
              key={i}
              className="flex flex-col border border-outline-variant print:break-inside-avoid"
            >
              <Faixa>
                <span className="flex items-center justify-between gap-gutter-sm">
                  <span>Imagem {i + 1}</span>
                  <Button
                    variant="icon"
                    size="icon"
                    className="nao-imprime w-7 h-7"
                    onClick={() =>
                      atualizar((a) => ({
                        ...a,
                        ficha: { ...a.ficha, imagens: a.ficha.imagens.filter((_, j) => j !== i) },
                      }))
                    }
                    aria-label={`Remover a imagem ${i + 1}${img.titulo === "" ? "" : `, ${img.titulo}`}`}
                  >
                    <X className="size-[16px]" aria-hidden />
                  </Button>
                </span>
              </Faixa>

              {/* A legenda vem acima da foto: e ela que diz o que procurar nela,
                  e quem le o papel le de cima para baixo. */}
              <label className="sr-only" htmlFor={`imagem-titulo-${i}`}>
                Legenda da imagem {i + 1}
              </label>
              <input
                id={`imagem-titulo-${i}`}
                type="text"
                value={img.titulo}
                placeholder="Ex.: detalhe do aviamento"
                onChange={(e) => mudarImagem(i, (atual) => ({ ...atual, titulo: e.target.value }))}
                className={cn(ENTRADA, VALOR, "border-y border-outline-variant", "print:hidden")}
              />
              <ValorImpresso valor={img.titulo} className={cn(VALOR, "border-y border-outline-variant")} />

              <Croqui
                croqui={img.imagem}
                marcacoes={img.marcacoes}
                rotulo={`imagem ${i + 1}`}
                aoTrocarImagem={(c) => mudarImagem(i, (atual) => ({ ...atual, imagem: c }))}
                aoMudarMarcacoes={(m) => mudarImagem(i, (atual) => ({ ...atual, marcacoes: m }))}
                ferramentas={FERRAMENTAS_IMAGENS}
              />
            </section>
          ))}
        </div>
      )}

      <div className="nao-imprime">
        <Button
          variant="secondary"
          size="sm"
          onClick={() =>
            atualizar((a) => ({ ...a, ficha: { ...a.ficha, imagens: [...a.ficha.imagens, imagemAuxiliarVazia()] } }))
          }
        >
          <Plus className="size-[18px]" aria-hidden />
          Imagem
        </Button>
      </div>
    </>
  );
}
