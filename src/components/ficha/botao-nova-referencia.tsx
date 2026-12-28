import Link from "next/link";
import { Plus } from "lucide-react";
import { Button, estiloBotao } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// Sem estado: o numero da proxima referencia vem da pagina, que o leu do
// banco. Ano cheio nao abre ficha — o botao fica desabilitado dizendo por que,
// em vez de levar a uma tela de erro.
export function BotaoNovaReferencia({ pastaId, proxima }: { pastaId: string; proxima: string | null }) {
  if (proxima === null) {
    return (
      <Button size="sm" disabled title="As 500 referências do ano já foram usadas">
        Ano cheio
      </Button>
    );
  }

  return (
    // O tamanho dos "+" da casa, mas cheio no marinho do primario (28/12/2026):
    // e a acao principal da pasta. Os ! porque o tailwind-merge nao conhece os
    // tokens e nao tiraria o fio e a tinta da variante.
    <Link
      href={`/ficha-tecnica/pasta/${pastaId}/nova`}
      className={cn(
        estiloBotao({ variant: "adicionar" }),
        "!border-primary !bg-primary !text-on-primary hover:!border-primary-container hover:!bg-primary-container hover:!text-on-primary-container",
      )}
    >
      <Plus className="size-4" aria-hidden />
      Nova referência {proxima}
    </Link>
  );
}
