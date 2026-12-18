import { Suspense } from "react";
import { PainelEstoque } from "@/components/estoque/painel-estoque";
import { PageHeader } from "@/components/shell/page-header";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import {
  listarComprasParaEntrada,
  listarOrdensParaBaixa,
  listarRolos,
  proximoNumeroCpf,
} from "@/lib/estoque-db";
import { exigirFerramentaNaPagina } from "@/lib/sessao";

async function Conteudo() {
  // A porta desta ferramenta, dentro do Suspense porque le o cookie da sessao.
  await exigirFerramentaNaPagina("/estoque");
  const anoBalanco = new Date().getFullYear();

  const [rolos, compras, ordens, proximoCpf] = await Promise.all([
    listarRolos(anoBalanco),
    listarComprasParaEntrada(),
    listarOrdensParaBaixa(),
    proximoNumeroCpf(),
  ]);

  return (
    <PainelEstoque
      rolos={rolos}
      compras={compras}
      ordens={ordens}
      proximoCpf={proximoCpf}
      anoBalanco={anoBalanco}
    />
  );
}

export default function Pagina() {
  return (
    <>
      <PageHeader
        titulo="Tecidos e aviamentos"
        descricao="Controle de rolos por CPF, revisão de qualidade, baixas de produção e balanço."
      />

      <Suspense
        fallback={
          <Card>
            <EmptyState titulo="Carregando estoque…" descricao="Buscando os rolos de tecido no banco." />
          </Card>
        }
      >
        <Conteudo />
      </Suspense>
    </>
  );
}
