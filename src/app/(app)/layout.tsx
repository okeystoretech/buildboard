import type { ReactNode } from "react";
import { AppShell } from "@/components/shell/app-shell";
import { ProvedorBusca } from "@/components/shell/contexto-busca";

export default function LayoutApp({ children }: { children: ReactNode }) {
  return (
    <ProvedorBusca>
      <AppShell>{children}</AppShell>
    </ProvedorBusca>
  );
}
