import { Suspense } from "react";
import { ListaUsuarios } from "@/components/configuracoes/lista-usuarios";
import { PageHeader } from "@/components/shell/page-header";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { listarUsuarios } from "@/lib/usuarios-db";

async function Lista() {
  return <ListaUsuarios usuarios={await listarUsuarios()} />;
}

export default function Pagina() {
  return (
    <>
      <PageHeader
        titulo="Configurações e equipe"
        descricao="Quem usa o sistema e o que cada um alcança. O login sai do nome e a senha é sorteada no cadastro."
      />

      {/* A lista vem do Postgres, que com cacheComponents e dinamico por
          padrao: a casca da pagina sai prerenderizada e isto entra depois. */}
      <Suspense
        fallback={
          <Card>
            <EmptyState titulo="Carregando usuários…" descricao="Buscando a equipe no banco." />
          </Card>
        }
      >
        <Lista />
      </Suspense>
    </>
  );
}
