import { Suspense } from "react";
import { BotaoColunas } from "@/components/ordens/botao-colunas";
import { BotaoNovaOrdem } from "@/components/ordens/botao-nova-ordem";
import { BotaoTags } from "@/components/ordens/botao-tags";
import { QuadroOrdens } from "@/components/ordens/quadro-ordens";
import { SeletorQuadro } from "@/components/ordens/seletor-quadro";
import { PageHeader } from "@/components/shell/page-header";
import { Porta } from "@/components/shell/porta";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import {
  listarEtapas,
  listarOrdens,
  listarQuadros,
  listarTags,
  proximoNumero,
  quadroPadrao,
  referenciasParaOrdem,
} from "@/lib/ordens-db";
import type { QuadroNaTela } from "@/lib/ordens";

type Busca = Promise<{ [chave: string]: string | string[] | undefined }>;

/**
 * Qual quadro a pagina mostra: o do endereco, ou o mais antigo.
 *
 * Id invalido cai no padrao em vez de dar erro: link velho de um quadro
 * apagado abre o quadro da casa, que e o que a pessoa esperava ver ao clicar
 * em "Ordens de produção".
 */
async function escolherQuadro(busca: Busca): Promise<{ quadros: QuadroNaTela[]; atual: QuadroNaTela | null }> {
  const [quadros, padrao] = await Promise.all([listarQuadros(), quadroPadrao()]);
  const pedido = (await busca).quadro;
  const id = typeof pedido === "string" ? pedido : null;
  return { quadros, atual: quadros.find((q) => q.id === id) ?? padrao };
}

async function Quadro({ busca }: { busca: Busca }) {
  const { atual } = await escolherQuadro(busca);
  // So acontece com o banco sem quadro nenhum, que a migracao nao deixa: e a
  // saida honesta em vez de um `!` que estoura no primeiro acesso.
  if (atual === null) {
    return (
      <Card>
        <EmptyState titulo="Nenhum quadro" descricao="O sistema está sem quadro de produção." />
      </Card>
    );
  }

  const [ordens, etapas, tags, referencias, proximo] = await Promise.all([
    listarOrdens(atual.id),
    listarEtapas(atual.id),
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

export default function Pagina({ searchParams }: { searchParams: Busca }) {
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
                <Acoes busca={searchParams} />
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
            <Quadro busca={searchParams} />
          </Suspense>
        </>
      </Porta>
    </Suspense>
  );
}

async function Acoes({ busca }: { busca: Busca }) {
  const { quadros, atual } = await escolherQuadro(busca);
  if (atual === null) return null;

  const [referencias, etapas, tags, proximo] = await Promise.all([
    referenciasParaOrdem(),
    listarEtapas(atual.id),
    listarTags(),
    proximoNumero(),
  ]);
  return (
    <div className="flex items-center gap-gutter-sm">
      <SeletorQuadro quadros={quadros} atual={atual} />
      <BotaoTags tags={tags} />
      <BotaoColunas quadroId={atual.id} etapas={etapas} />
      <BotaoNovaOrdem referencias={referencias} etapas={etapas} proximo={proximo} />
    </div>
  );
}
