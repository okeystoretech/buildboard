import { PageHeader } from "@/components/shell/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { Card } from "@/components/ui/card";

export default function Pagina() {
  return (
    <>
      <PageHeader titulo="Tecidos e aviamentos" descricao="Rolo, metragem, reserva por OP e alerta de reposição." />
      <Card>
        <EmptyState titulo="Em construção" descricao="Esta ferramenta ainda não foi construída. O shell, os tokens e os primitivos já estão de pé." />
      </Card>
    </>
  );
}
