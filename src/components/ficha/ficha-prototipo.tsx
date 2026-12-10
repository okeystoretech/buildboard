import { PageHeader } from "@/components/shell/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { Card } from "@/components/ui/card";

export default function Pagina() {
  return (
    <>
      <PageHeader titulo="Ficha técnica e modelagem" descricao="Especificação da peça: grade, medidas, consumo de tecido e aviamentos." />
      <Card>
        <EmptyState titulo="Em construção" descricao="A ferramenta nasce aqui, assim que os campos da ficha e as regras de impressão chegarem." />
      </Card>
    </>
  );
}
