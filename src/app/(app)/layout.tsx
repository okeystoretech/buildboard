import type { ReactNode } from "react";
import { AppShell } from "@/components/shell/app-shell";
import { ProvedorBusca } from "@/components/shell/contexto-busca";
import { ProvedorSenhaAdmin } from "@/components/shell/contexto-senha-admin";
import { ProvedorSessao } from "@/components/shell/contexto-sessao";
import { atrasadasDaTela, sessaoDaTela } from "@/lib/sessao";

// A sessao desce como promessa, sem await: com cacheComponents, esperar o
// cookie aqui prenderia o layout inteiro — inclusive {children} — atras da
// leitura, e nada mais sairia prerenderizado. Quem precisa do nome ou das
// ferramentas chama useSessao dentro de um <Suspense>, e so essa parte espera.
//
// Isto decide o que a pessoa VE. O que ela PODE fazer e conferido de novo em
// cada Server Action e em cada pagina, que sao endpoints proprios e nao
// passam por aqui.
export default function LayoutApp({ children }: { children: ReactNode }) {
  return (
    <ProvedorSessao sessao={sessaoDaTela()}>
      <ProvedorBusca>
        <ProvedorSenhaAdmin>
          <AppShell atrasadas={atrasadasDaTela()}>{children}</AppShell>
        </ProvedorSenhaAdmin>
      </ProvedorBusca>
    </ProvedorSessao>
  );
}
