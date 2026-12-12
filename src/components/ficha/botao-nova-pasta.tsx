"use client";

import { useRouter } from "next/navigation";
import { FolderPlus } from "lucide-react";
import { DialogoPasta } from "@/components/ficha/dialogo-pasta";
import { criarPasta } from "@/lib/acoes-pasta";
import { useSessao } from "@/components/shell/contexto-sessao";

export function BotaoNovaPasta() {
  const { podeEditar } = useSessao();
  const router = useRouter();

  // Quem so le nao recebe o caminho que termina em recusa do servidor.
  if (!podeEditar) return null;

  return (
    <DialogoPasta
      rotulo="Nova pasta"
      icone={FolderPlus}
      titulo="Nova pasta"
      descricao="A pasta é a coleção de uma marca num ano. É dentro dela que as fichas nascem, e dela vêm a marca do cabeçalho e o ano da referência."
      confirmar="Criar pasta"
      inicial={null}
      aoConfirmar={async (dados) => {
        const r = await criarPasta(dados);
        if (r.ok) router.push(`/ficha-tecnica/pasta/${r.id}`);
        return r;
      }}
    />
  );
}
