import { Suspense } from "react";
import { BotaoNovaPasta } from "@/components/ficha/botao-nova-pasta";
import { CartoesPasta } from "@/components/ficha/cartoes-pasta";
import { PageHeader } from "@/components/shell/page-header";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { listarPastas } from "@/lib/pasta-db";

async function Lista() {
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
        titulo="Ficha técnica e modelagem"
        descricao="As coleções em pastas, por marca e ano. Abra uma pasta para ver as referências e criar a próxima."
        acoes={<BotaoNovaPasta />}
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
