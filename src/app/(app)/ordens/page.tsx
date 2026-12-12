import { PageHeader } from "@/components/shell/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { Card } from "@/components/ui/card";
import { Suspense } from "react";
import { Porta } from "@/components/shell/porta";

export default function Pagina() {
  // A porta desta ferramenta, dentro de um <Suspense> porque ela le o cookie
  // da sessao: fora de uma fronteira, a rota inteira ficaria presa ao pedido.
  // Quem digita a URL de uma ferramenta que nao alcanca e mandado de volta.
  return (
    <Suspense fallback={null}>
      <Porta ferramenta="/ordens">
        <>
          <PageHeader titulo="Ordens de produção" descricao="Quadro por etapa: corte, costura, acabamento e revisão, com o atraso em primeiro lugar." />
          <Card>
            <EmptyState titulo="Em construção" descricao="Esta ferramenta ainda não foi construída. O shell, os tokens e os primitivos já estão de pé." />
          </Card>
        </>
      </Porta>
    </Suspense>
  );
}
