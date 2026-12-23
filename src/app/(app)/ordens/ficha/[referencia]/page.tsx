import { Suspense } from "react";
import { notFound } from "next/navigation";
import { FichaPrototipo } from "@/components/ficha/ficha-prototipo";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { acharFicha, pastaDaFicha } from "@/lib/ficha-db";
import { exigirFerramentaNaPagina } from "@/lib/sessao";

type Params = Promise<{ referencia: string }>;
type Busca = Promise<{ [chave: string]: string | string[] | undefined }>;

/**
 * A ficha do lote, aberta pelo "Ir à ficha" do card (pedido de 22/12/2026).
 *
 * Atras da porta do QUADRO, e nao da ficha: quem acompanha a producao precisa
 * ver a peca mesmo sem a ferramenta Ficha tecnica. Por isso so le e imprime —
 * nenhuma aba se edita, nao ha Salvar, e a Server Action de salvar continua
 * exigindo a ferramenta da ficha.
 *
 * O Pre-custo fica de fora, e os dados dele nem descem: esconder a aba na
 * tela com as materias-primas no payload so mudaria o lugar de onde se le.
 */
async function Folha({ params, busca }: { params: Params; busca: Busca }) {
  await exigirFerramentaNaPagina("/ordens");
  const [{ referencia }, { quadro }] = await Promise.all([params, busca]);
  // A pasta junto, pela cor que ela da as faixas da ficha no papel.
  const [ficha, pasta] = await Promise.all([acharFicha(referencia), pastaDaFicha(referencia)]);
  if (!ficha) notFound();
  // Voltar cai no quadro de onde se veio. So o formato de um id: o valor vai
  // para um href, e o resto do endereco nao e desta pagina decidir.
  const deQuadro =
    typeof quadro === "string" && /^[\w-]{1,64}$/.test(quadro) ? quadro : null;
  return (
    <FichaPrototipo
      leitura
      abasPermitidas={[]}
      chave={`leitura:${ficha.referencia}`}
      inicial={{ ...ficha, materiasPrimas: [] }}
      voltarPara={deQuadro === null ? "/ordens" : `/ordens?quadro=${deQuadro}`}
      corDaPasta={pasta?.cor ?? ""}
    />
  );
}

// params e searchParams descem inteiros para dentro do Suspense: com
// cacheComponents, le-los acima da fronteira impede a casca de prerenderizar.
export default function Pagina({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: Busca;
}) {
  return (
    <Suspense
      fallback={
        <Card>
          <EmptyState
            titulo="Abrindo a ficha…"
            descricao="Buscando a especificação no banco."
          />
        </Card>
      }
    >
      <Folha params={params} busca={searchParams} />
    </Suspense>
  );
}
