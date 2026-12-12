import { Suspense } from "react";
import { notFound } from "next/navigation";
import { FichaPrototipo } from "@/components/ficha/ficha-prototipo";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { acharFicha, pastaDaFicha } from "@/lib/ficha-db";
import { exigirFerramentaNaPagina } from "@/lib/sessao";
import type { AbaFicha } from "@/lib/ficha";

// Sem generateStaticParams: a ficha muda, e prerenderizar no build entregaria
// a versao do deploy para sempre. Alem disso exigiria DATABASE_URL no build.

async function Folha({ params }: { params: Promise<{ referencia: string }> }) {
  // A porta desta ferramenta, e de quebra as abas que esta pessoa alcanca e
  // se ela pode gravar. Vale tambem para quem digita a URL na mao.
  const sessao = await exigirFerramentaNaPagina("/ficha-tecnica");
  const { referencia } = await params;
  // Em paralelo: a ficha e a pasta de onde ela veio, que e para onde o
  // "Voltar" tem de cair. Em serie seriam duas idas ao banco uma depois da
  // outra para montar o mesmo cabecalho.
  const [ficha, pastaId] = await Promise.all([acharFicha(referencia), pastaDaFicha(referencia)]);
  if (!ficha) notFound();
  return (
    <FichaPrototipo
      abasPermitidas={sessao.abas as AbaFicha[]}
      podeEditar={sessao.podeEditar}
      chave={`ficha:${ficha.referencia}`}
      inicial={ficha}
      voltarPara={pastaId === null ? "/ficha-tecnica" : `/ficha-tecnica/pasta/${pastaId}`}
    />
  );
}

// A promessa de params desce inteira para dentro do Suspense em vez de ser
// resolvida aqui: com cacheComponents, ler params acima da fronteira e dado
// de runtime e impede a casca de prerenderizar (blocking-prerender-runtime).
export default async function Pagina({ params }: { params: Promise<{ referencia: string }> }) {
  return (
    <Suspense
      fallback={
        <Card>
          <EmptyState titulo="Abrindo a ficha…" descricao="Buscando a especificação no banco." />
        </Card>
      }
    >
      <Folha params={params} />
    </Suspense>
  );
}
