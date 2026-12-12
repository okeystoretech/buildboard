import type { ReactNode } from "react";
import { exigirFerramentaNaPagina } from "@/lib/sessao";

/**
 * A porta de uma ferramenta, como componente.
 *
 * Existe por causa do cacheComponents: ler o cookie no corpo da pagina
 * prenderia a rota inteira atras do pedido e o build para. Dentro de um
 * <Suspense>, so o conteudo espera — e, como ele e filho da porta, so aparece
 * depois que ela abriu.
 */
export async function Porta({ ferramenta, children }: { ferramenta: string; children: ReactNode }) {
  await exigirFerramentaNaPagina(ferramenta);
  return <>{children}</>;
}
