import { PageHeader } from "@/components/shell/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { Card } from "@/components/ui/card";

export default function Pagina() {
  return (
    <>
      <PageHeader titulo="Qualidade e revisão" descricao="Não conformidade, retrabalho e liberação de lote." />
      <Card>
        <EmptyState titulo="Em construção" descricao="Esta ferramenta ainda não foi construída. O shell, os tokens e os primitivos já estão de pé." />
      </Card>
    </>
  );
}
