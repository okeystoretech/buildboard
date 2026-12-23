import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { ConferenciaPedido } from "@/components/estoque/conferencia-pedido";
import { PageHeader } from "@/components/shell/page-header";
import { estiloBotao } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { acharCompra } from "@/lib/compras-db";
import { pedidoRecebido } from "@/lib/compras";
import { listarDevolucoes } from "@/lib/devolucao-db";
import { eventosDaRevisao, listarEtapasRevisao } from "@/lib/estoque-db";
import { exigirFerramentaNaPagina } from "@/lib/sessao";

// `params` e lido aqui dentro, e nao na Pagina: com cacheComponents, ler um
// valor que so existe no pedido fora de um <Suspense> impede a rota inteira de
// ser prerenderizada e a navegacao para ela deixa de ser instantanea. O
// endereco desce como promessa e so e aberto dentro da fronteira.
async function Conferencia({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  // A porta e a da ferramenta, com o href de "/estoque" e nao o desta rota: o
  // href e a chave da permissao gravada, e uma chave nova orfanaria quem ja
  // tem acesso ao Controle de Entrada.
  await exigirFerramentaNaPagina("/estoque");
  // Numa ida so: as quatro leituras nao dependem uma da outra.
  const [compra, etapas, eventos, devolucoes] = await Promise.all([
    acharCompra(id),
    listarEtapasRevisao(),
    eventosDaRevisao(id),
    listarDevolucoes(id),
  ]);
  if (compra === null) notFound();
  // Mesma regra da lista, e aqui tambem: a conferencia e do rolo que chegou.
  // Sem esta guarda o endereco colado abriria o quadro de um pedido que ainda
  // esta com o fornecedor, e a regra da lista seria so aparencia.
  if (!pedidoRecebido(compra)) {
    return (
      <EmptyState
        titulo="Este pedido ainda não foi recebido"
        descricao="A conferência abre quando o pedido chega. Marque as cores que chegaram ao anexar a nota fiscal, no Registro de Compras."
      />
    );
  }
  // O "agora" sai daqui e desce como texto: o estado do pedido depende de que
  // dia e hoje, e calculado no navegador daria um resultado no servidor e
  // outro na hidratacao.
  return (
    <ConferenciaPedido
      compra={compra}
      etapas={etapas}
      eventos={eventos}
      devolucoes={devolucoes}
      agora={new Date().toISOString()}
    />
  );
}

export default function Pagina({ params }: { params: Promise<{ id: string }> }) {
  return (
    <>
      <PageHeader
        titulo="Conferência do pedido"
        descricao="Por onde o rolo está passando, e o que a conferência da doca já registrou dele."
        acoes={
          <Link href="/estoque" className={estiloBotao({ variant: "secondary", size: "sm" })}>
            <ArrowLeft className="size-4" aria-hidden />
            Voltar
          </Link>
        }
      />

      {/* O pedido vem do Postgres, que com cacheComponents e dinamico por
          padrao: a casca da pagina sai prerenderizada e isto entra depois. */}
      <Suspense
        fallback={
          <Card>
            <EmptyState titulo="Carregando o pedido…" descricao="Buscando a compra e o fluxo de revisão no banco." />
          </Card>
        }
      >
        <Conferencia params={params} />
      </Suspense>
    </>
  );
}
