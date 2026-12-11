import { Suspense } from "react";
import { BotaoNovaFicha } from "@/components/ficha/botao-nova-ficha";
import { CartoesFicha } from "@/components/ficha/cartoes-ficha";
import { PageHeader } from "@/components/shell/page-header";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { listarResumos } from "@/lib/ficha-db";

async function Lista() {
  const fichas = await listarResumos();

  if (fichas.length === 0) {
    return (
      <Card>
        <EmptyState
          titulo="Nenhuma ficha ainda"
          descricao="A primeira ficha começa pelo protótipo: referência, grade, croqui e consumo de tecido."
          acao={<BotaoNovaFicha />}
        />
      </Card>
    );
  }
  return <CartoesFicha fichas={fichas} />;
}

export default function Pagina() {
  return (
    <>
      <PageHeader
        titulo="Ficha técnica e modelagem"
        descricao="A especificação que faz a peça existir igual em todas as etapas. Abra uma ficha para ver o protótipo completo."
        acoes={<BotaoNovaFicha />}
      />

      {/* A lista vem do Postgres, que com cacheComponents e dinamico por
          padrao: a casca da pagina sai prerenderizada e isto entra em seguida. */}
      <Suspense
        fallback={
          <Card>
            <EmptyState titulo="Carregando fichas…" descricao="Buscando a coleção no banco." />
          </Card>
        }
      >
        <Lista />
      </Suspense>
    </>
  );
}
