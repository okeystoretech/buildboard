import { Suspense } from "react";
import { PainelGestaoEstoque } from "@/components/estoque/rolos/painel-gestao-estoque";
import { PageHeader } from "@/components/shell/page-header";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { listarFornecedores } from "@/lib/compras-db";
import {
  listarOrdensParaBaixa,
  listarRolos,
  listarSetoresEstoque,
  proximoNumeroCpf,
} from "@/lib/rolos-db";
import { exigirFerramentaNaPagina } from "@/lib/sessao";

async function Conteudo() {
  await exigirFerramentaNaPagina("/estoque-tecidos");
  const anoBalanco = new Date().getFullYear();
  const [rolos, setores, fornecedoresCadastro, ordensParaBaixa, proximoCpf] = await Promise.all([
    listarRolos(anoBalanco),
    listarSetoresEstoque(),
    listarFornecedores(),
    listarOrdensParaBaixa(),
    proximoNumeroCpf(),
  ]);
  const fornecedores = fornecedoresCadastro.map((f) => f.nome);

  return (
    <PainelGestaoEstoque
      rolos={rolos}
      setores={setores}
      fornecedores={fornecedores}
      ordensParaBaixa={ordensParaBaixa}
      proximoCpf={proximoCpf}
      anoBalanco={anoBalanco}
    />
  );
}

export default function Pagina() {
  return (
    <>
      <PageHeader
        titulo="Gestão de Estoque de Tecidos"
        descricao="Gerência de rolos recebidos após conferência, localização por setor via QR Code e balanço anual."
      />

      <Suspense
        fallback={
          <Card>
            <EmptyState
              titulo="Carregando estoque de tecidos…"
              descricao="Buscando os rolos, setores e dados do balanço no banco."
            />
          </Card>
        }
      >
        <Conteudo />
      </Suspense>
    </>
  );
}
