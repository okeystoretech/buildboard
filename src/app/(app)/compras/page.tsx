import { Suspense } from "react";
import { ListaCompras } from "@/components/compras/lista-compras";
import { PageHeader } from "@/components/shell/page-header";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { listarCompras } from "@/lib/compras-db";
import { exigirFerramentaNaPagina } from "@/lib/sessao";

async function Lista() {
  // A porta desta ferramenta, aqui dentro porque le o cookie da sessao e
  // precisa de uma fronteira de Suspense acima. Vale para quem digita a URL.
  await exigirFerramentaNaPagina("/compras");
  // A permissao nao desce por prop: a lista a le do useSessao, como a de
  // usuarios. Duas fontes para a mesma regra acabam discordando.
  return <ListaCompras compras={await listarCompras()} />;
}

export default function Pagina() {
  return (
    <>
      <PageHeader
        titulo="Registro de compras"
        descricao="O que foi comprado de cada fornecedor, por cor, e em que pé está a chegada."
      />

      {/* A lista vem do Postgres, que com cacheComponents e dinamico por
          padrao: a casca da pagina sai prerenderizada e isto entra depois. */}
      <Suspense
        fallback={
          <Card>
            <EmptyState titulo="Carregando pedidos…" descricao="Buscando as compras no banco." />
          </Card>
        }
      >
        <Lista />
      </Suspense>
    </>
  );
}
