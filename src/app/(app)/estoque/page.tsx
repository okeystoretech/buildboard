import { Suspense } from "react";
import { PainelEstoque } from "@/components/estoque/painel-estoque";
import { PageHeader } from "@/components/shell/page-header";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { listarCompras } from "@/lib/compras-db";
import { listarDevolucoes } from "@/lib/devolucao-db";
import { listarEtapasRevisao } from "@/lib/estoque-db";
import { exigirFerramentaNaPagina } from "@/lib/sessao";

async function Lista() {
  // A porta desta ferramenta, aqui dentro porque le o cookie da sessao e
  // precisa de uma fronteira de Suspense acima. Vale para quem digita a URL.
  await exigirFerramentaNaPagina("/estoque");
  // Tudo numa ida so: as tres leituras nao dependem uma da outra, e em serie a
  // tela esperaria tres vezes pelo mesmo banco.
  const [compras, etapas, devolucoes] = await Promise.all([
    listarCompras(),
    listarEtapasRevisao(),
    listarDevolucoes(),
  ]);
  // O "agora" sai daqui e desce como texto: o estado do pedido depende de que
  // dia e hoje, e calculado no navegador daria um resultado no servidor e
  // outro na hidratacao.
  return (
    <PainelEstoque compras={compras} etapas={etapas} devolucoes={devolucoes} agora={new Date().toISOString()} />
  );
}

export default function Pagina() {
  return (
    <>
      <PageHeader
        titulo="Controle de Entrada e Avarias"
        descricao="Em que pé está cada pedido depois da compra, e por onde o rolo passa até ter saldo liberado."
      />

      {/* A lista vem do Postgres, que com cacheComponents e dinamico por
          padrao: a casca da pagina sai prerenderizada e isto entra depois. */}
      <Suspense
        fallback={
          <Card>
            <EmptyState titulo="Carregando pedidos…" descricao="Buscando as compras e o fluxo de revisão no banco." />
          </Card>
        }
      >
        <Lista />
      </Suspense>
    </>
  );
}
