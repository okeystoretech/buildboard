import Link from "next/link";
import { Plus } from "lucide-react";
import { Button, estiloBotao } from "@/components/ui/button";
import { useSessao } from "@/components/shell/contexto-sessao";

// Sem estado: o numero da proxima referencia vem da pagina, que o leu do
// banco. Ano cheio nao abre ficha — o botao fica desabilitado dizendo por que,
// em vez de levar a uma tela de erro.
export function BotaoNovaReferencia({ pastaId, proxima }: { pastaId: string; proxima: string | null }) {
  const { podeEditar } = useSessao();
  if (proxima === null) {
    return (
      <Button size="sm" disabled title="As 500 referências do ano já foram usadas">
        Ano cheio
      </Button>
    );
  }

  // Quem so le nao recebe o caminho que termina em recusa do servidor.
  if (!podeEditar) return null;

  return (
    <Link href={`/ficha-tecnica/pasta/${pastaId}/nova`} className={estiloBotao({ size: "sm" })}>
      <Plus className="size-[18px]" aria-hidden />
      Nova referência {proxima}
    </Link>
  );
}
