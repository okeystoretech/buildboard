import { Suspense } from "react";
import { QuadroOrdens } from "@/components/ordens/quadro-ordens";
import { PageHeader } from "@/components/shell/page-header";
import { Porta } from "@/components/shell/porta";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import {
  listarEtapas,
  listarOrdens,
  listarQuadros,
  listarTags,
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
  const { quadros, atual } = await escolherQuadro(busca);
  // So acontece com o banco sem quadro nenhum, que a migracao nao deixa: e a
  // saida honesta em vez de um `!` que estoura no primeiro acesso.
  if (atual === null) {
    return (
      <Card>
        <EmptyState titulo="Nenhum quadro" descricao="O sistema está sem quadro de produção." />
      </Card>
    );
  }

  const [ordens, etapas, tags, referencias] = await Promise.all([
    listarOrdens(atual.id),
    listarEtapas(atual.id),
    listarTags(),
    // As fichas que o "+" de cada coluna oferece: uma leitura para o quadro
    // todo, nao uma por coluna.
    referenciasParaOrdem(),
  ]);

  // Quadro vazio tambem desenha: a barra de acoes mora dentro do quadro, e sem
  // ela nao havia como trocar de quadro nem criar coluna justamente nos
  // quadros que ainda nao receberam lote — que e a maioria deles.
  // O "agora" sai daqui e desce como texto: calculado no navegador, o tempo na
  // coluna daria um numero no servidor e outro na hidratacao.
  return (
    <QuadroOrdens
      ordens={ordens}
      quadros={quadros}
      quadroAtual={atual}
      etapas={etapas}
      tags={tags}
      referencias={referencias}
      agora={new Date().toISOString()}
    />
  );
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
