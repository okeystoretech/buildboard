import { Suspense } from "react";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { BotaoEditarPasta } from "@/components/ficha/botao-editar-pasta";
import { BotaoNovaReferencia } from "@/components/ficha/botao-nova-referencia";
import { CartoesFicha } from "@/components/ficha/cartoes-ficha";
import { PageHeader } from "@/components/shell/page-header";
import { estiloBotao } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { listarResumos } from "@/lib/ficha-db";
import { listarPastas, pastaPorId, proximaReferencia } from "@/lib/pasta-db";
import { exigirFerramentaNaPagina } from "@/lib/sessao";

async function Conteudo({ params }: { params: Promise<{ id: string }> }) {
  // A porta desta ferramenta, dentro do Suspense porque le o cookie.
  await exigirFerramentaNaPagina("/ficha-tecnica");
  const { id } = await params;
  const pasta = await pastaPorId(id);
  if (!pasta) notFound();

  // As tres leituras de uma vez: a lista da pasta, o proximo numero livre do
  // ano e as outras pastas, que o menu do card usa como destino.
  const [fichas, proxima, pastas] = await Promise.all([
    listarResumos(pasta.id),
    proximaReferencia(pasta.ano),
    listarPastas(),
  ]);

  return (
    <>
      <PageHeader
        titulo={pasta.nome}
        descricao={`${pasta.marca} · ${pasta.ano} · ${fichas.length} referência(s). A numeração vai de 001 a 500 e é do ano, compartilhada pelas pastas de ${pasta.ano}.`}
        acoes={
          <>
            <Link href="/ficha-tecnica" className={estiloBotao({ variant: "secondary", size: "sm" })}>
              <ArrowLeft className="size-[18px]" aria-hidden />
              Pastas
            </Link>
            <BotaoEditarPasta
              id={pasta.id}
              pasta={{ nome: pasta.nome, marca: pasta.marca, ano: pasta.ano }}
              fichas={fichas.length}
            />
            <BotaoNovaReferencia pastaId={pasta.id} proxima={proxima} />
          </>
        }
      />

      {fichas.length === 0 ? (
        <Card>
          <EmptyState
            titulo="Pasta vazia"
            descricao={`A primeira ficha desta pasta começa pelo protótipo: ${
              proxima === null ? "o ano já usou as 500 referências." : `a referência ${proxima} está livre.`
            }`}
            acao={<BotaoNovaReferencia pastaId={pasta.id} proxima={proxima} />}
          />
        </Card>
      ) : (
        <CartoesFicha fichas={fichas} pastaAtual={pasta.id} pastas={pastas} />
      )}
    </>
  );
}

export default function Pagina({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense
      fallback={
        <Card>
          <EmptyState titulo="Abrindo a pasta…" descricao="Buscando as referências no banco." />
        </Card>
      }
    >
      <Conteudo params={params} />
    </Suspense>
  );
}
