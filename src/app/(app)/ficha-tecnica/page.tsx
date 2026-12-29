import { Suspense } from "react";
import { BotaoNovaPasta } from "@/components/ficha/botao-nova-pasta";
import { CartoesPasta } from "@/components/ficha/cartoes-pasta";
import { PageHeader } from "@/components/shell/page-header";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { listarPastas } from "@/lib/pasta-db";
import { exigirFerramentaNaPagina } from "@/lib/sessao";

async function Lista() {
  // A porta desta ferramenta, dentro do Suspense porque le o cookie.
  await exigirFerramentaNaPagina("/ficha-tecnica");
  const pastas = await listarPastas();

  if (pastas.length === 0) {
    return (
      <Card>
        <EmptyState
          titulo="Nenhuma pasta ainda"
          descricao="A pasta é a coleção de uma marca num ano, e é dentro dela que as fichas nascem."
          acao={<BotaoNovaPasta />}
        />
      </Card>
    );
  }
  return <CartoesPasta pastas={pastas} />;
}

export default function Pagina() {
  return (
    <>
      <PageHeader
        titulo="Ficha Técnica"
        descricao="Uma pasta por coleção, em cada marca. Ao salvar, a ficha vai para a pasta com o nome do campo Coleção, criada na hora se ainda não existir."
        // O botao so aparece para quem pode editar, e saber isso e ler a
        // sessao: por isso ele tambem mora atras de uma fronteira.
        acoes={
          <Suspense fallback={null}>
            <BotaoNovaPasta />
          </Suspense>
        }
      />

      {/* A lista vem do Postgres, que com cacheComponents e dinamico por
          padrao: a casca da pagina sai prerenderizada e isto entra em seguida. */}
      <Suspense
        fallback={
          <Card>
            <EmptyState titulo="Carregando pastas…" descricao="Buscando as coleções no banco." />
          </Card>
        }
      >
        <Lista />
      </Suspense>
    </>
  );
}
