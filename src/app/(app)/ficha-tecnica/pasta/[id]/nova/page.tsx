import { Suspense } from "react";
import { notFound } from "next/navigation";
import { FichaPrototipo } from "@/components/ficha/ficha-prototipo";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { rascunhoDaPasta } from "@/lib/ficha";
import { marcaPorNome } from "@/lib/marcas";
import { pastaPorId, proximaReferencia } from "@/lib/pasta-db";
import { exigirFerramentaNaPagina } from "@/lib/sessao";
import type { AbaFicha } from "@/lib/ficha";

// Sem generateStaticParams: a pasta vem do banco, e a referencia que a ficha
// recebe depende do que ja foi usado no ano — prerenderizar entregaria um
// numero velho.
async function Nova({ params }: { params: Promise<{ id: string }> }) {
  // A porta desta ferramenta, e de quebra as abas que esta pessoa alcanca e
  // se ela pode gravar. Vale tambem para quem digita a URL na mao.
  const sessao = await exigirFerramentaNaPagina("/ficha-tecnica");
  const { id } = await params;
  const pasta = await pastaPorId(id);
  if (!pasta) notFound();

  const marca = marcaPorNome(pasta.marca);
  if (!marca) notFound();

  const referencia = await proximaReferencia(pasta.ano);
  if (referencia === null) {
    return (
      <Card>
        <EmptyState
          titulo={`${pasta.ano} chegou às 500 referências`}
          descricao="A numeração do ano acabou. Para abrir outra ficha, exclua uma referência que não seja mais usada ou crie a pasta no ano seguinte."
        />
      </Card>
    );
  }

  // A chave do rascunho e por pasta: duas pastas abertas em abas diferentes
  // guardam rascunhos separados, em vez de uma abrir com a ficha da outra.
  return (
    <FichaPrototipo
      abasPermitidas={sessao.abas as AbaFicha[]}
      podeEditar={sessao.podeEditar}
      chave={`rascunho:pasta:${pasta.id}`}
      inicial={rascunhoDaPasta(marca, referencia)}
      pastaId={pasta.id}
      voltarPara={`/ficha-tecnica/pasta/${pasta.id}`}
    />
  );
}

// A promessa de params desce inteira para dentro do Suspense em vez de ser
// resolvida aqui: com cacheComponents, ler params acima da fronteira e dado
// de runtime e impede a casca de prerenderizar (blocking-prerender-runtime).
export default async function Pagina({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense
      fallback={
        <Card>
          <EmptyState titulo="Abrindo a ficha…" descricao="Buscando a próxima referência livre do ano." />
        </Card>
      }
    >
      <Nova params={params} />
    </Suspense>
  );
}
