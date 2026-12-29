"use client";

import { Fragment } from "react";
import { Plus } from "lucide-react";
import { Croqui } from "@/components/ficha/croqui";
import { AvisoVazio, CabecalhoFolha, Faixa } from "@/components/ficha/folha";
import { Button } from "@/components/ui/button";
import { completudeDoMolde, emBranco, FERRAMENTAS_IMAGENS, imagemAuxiliarVazia, type ImagemAuxiliar } from "@/lib/ficha";
import { edicaoDoMolde, TabelaDoMolde } from "@/components/ficha/folha-medidas-molde";
import { FormularioImagens } from "@/components/ficha/formulario-imagens";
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
//
// Desde 29/12/2026 a aba 6, "Medidas do Molde", mora aqui: a tabela sai ao
// lado da primeira foto, que e onde a medida se ve.
export function FolhaImagens({
  rascunho,
  atualizar,
}: {
  rascunho: Rascunho;
  atualizar: (muda: (atual: Rascunho) => Rascunho) => void;
}) {
  const f = rascunho.ficha;
  const molde = edicaoDoMolde(rascunho, atualizar);
  // O papel so leva a metade preenchida. As duas em branco e a folha para
  // preencher a mao: ai sai inteira.
  const semMolde = completudeDoMolde(f) === "vazia";
  const semImagens = f.imagens.every((img) => emBranco(img));
  const tabela = <TabelaDoMolde edicao={molde} className={cn("self-start", semMolde && !semImagens && "print:hidden")} />;

  const mudarImagem = (i: number, muda: (img: ImagemAuxiliar) => ImagemAuxiliar) =>
    atualizar((a) => ({
      ...a,
      ficha: { ...a.ficha, imagens: a.ficha.imagens.map((img, j) => (j === i ? muda(img) : img)) },
    }));

  return (
    <>
      <FormularioImagens rascunho={rascunho} atualizar={atualizar} molde={molde} />
      <div className="hidden print:contents">
      <CabecalhoFolha marca={f.marca} ficha={f} />

      {f.imagens.length > 0 ? null : (
        <AvisoVazio className="border">
          Nenhuma imagem auxiliar. Use “Imagem” para criar a primeira.
        </AvisoVazio>
      )}
      {/* Duas colunas, como na planilha: uma por linha desperdicaria metade da
          largura do A4 deitado e dobraria o numero de paginas. */}
      <div className={cn("grid grid-cols-1 gap-gutter-md papel:gap-px", !(semImagens && !semMolde) && "lg:grid-cols-2 papel:grid-cols-2")}>
        {f.imagens.length === 0 ? tabela : null}
        {f.imagens.map((img, i) => (
          <Fragment key={i}>
            {/* A imagem nao se parte na virada da pagina: metade da foto numa
                folha e a legenda noutra nao diz nada a quem confere a peca. */}
            <section
              className={cn(
                "flex flex-col border border-outline-variant papel:break-inside-avoid",
                emBranco(img) && !semMolde && "print:hidden",
              )}
            >
              <Faixa>
                <span>Imagem {i + 1}</span>
              </Faixa>

              <Croqui
                croqui={img.imagem}
                marcacoes={img.marcacoes}
                rotulo={`imagem ${i + 1}`}
                aoTrocarImagem={(c) => mudarImagem(i, (atual) => ({ ...atual, imagem: c }))}
                aoMudarMarcacoes={(m) => mudarImagem(i, (atual) => ({ ...atual, marcacoes: m }))}
                ferramentas={FERRAMENTAS_IMAGENS}
              />
            </section>
            {i === 0 ? tabela : null}
          </Fragment>
        ))}
      </div>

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
      </div>
    </>
  );
}
