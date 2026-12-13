import { Suspense } from "react";
import { BotaoColunas } from "@/components/ordens/botao-colunas";
import { BotaoNovaOrdem } from "@/components/ordens/botao-nova-ordem";
import { BotaoTags } from "@/components/ordens/botao-tags";
import { QuadroOrdens } from "@/components/ordens/quadro-ordens";
import { PageHeader } from "@/components/shell/page-header";
import { Porta } from "@/components/shell/porta";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { listarEtapas, listarOrdens, listarTags, proximoNumero, referenciasParaOrdem } from "@/lib/ordens-db";

async function Quadro() {
  const [ordens, etapas, tags, referencias, proximo] = await Promise.all([
    listarOrdens(),
    listarEtapas(),
    listarTags(),
    referenciasParaOrdem(),
    proximoNumero(),
  ]);

  if (ordens.length === 0) {
    return (
      <Card>
        <EmptyState
          titulo="Nenhuma ordem no quadro"
          descricao="A ordem de produção é o lote andando pelo chão de fábrica: uma peça da ficha técnica, uma quantidade e uma etapa."
          acao={<BotaoNovaOrdem referencias={referencias} etapas={etapas} proximo={proximo} />}
        />
      </Card>
    );
  }

  // O "agora" sai daqui e desce como texto: calculado no navegador, o tempo na
  // coluna daria um numero no servidor e outro na hidratacao.
  return <QuadroOrdens ordens={ordens} etapas={etapas} tags={tags} agora={new Date().toISOString()} />;
}

export default function Pagina() {
  // A porta desta ferramenta, dentro de um <Suspense> porque ela le o cookie
  // da sessao: fora de uma fronteira, a rota inteira ficaria presa ao pedido.
  // Quem digita a URL de uma ferramenta que nao alcanca e mandado de volta.
  return (
    <Suspense fallback={null}>
      <Porta ferramenta="/ordens">
        <>
          <PageHeader
            titulo="Ordens de produção"
            descricao="O quadro por etapa, com a entrega mais próxima em cima de cada coluna."
            acoes={
              <Suspense fallback={null}>
                <Acoes />
              </Suspense>
            }
          />

          {/* O quadro vem do Postgres, que com cacheComponents e dinamico por
              padrao: a casca da pagina sai prerenderizada e isto entra depois. */}
          <Suspense
            fallback={
              <Card>
                <EmptyState titulo="Carregando o quadro…" descricao="Buscando as ordens no banco." />
              </Card>
            }
          >
            <Quadro />
          </Suspense>
        </>
      </Porta>
    </Suspense>
  );
}

async function Acoes() {
  const [referencias, etapas, tags, proximo] = await Promise.all([
    referenciasParaOrdem(),
    listarEtapas(),
    listarTags(),
    proximoNumero(),
  ]);
  return (
    <div className="flex items-center gap-gutter-sm">
      <BotaoTags tags={tags} />
      <BotaoColunas etapas={etapas} />
      <BotaoNovaOrdem referencias={referencias} etapas={etapas} proximo={proximo} />
    </div>
  );
}
