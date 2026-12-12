"use client";

import { useRouter } from "next/navigation";
import { Pencil } from "lucide-react";
import { DialogoPasta, type DadosPasta } from "@/components/ficha/dialogo-pasta";
import { editarPasta } from "@/lib/acoes-pasta";
import { useSessao } from "@/components/shell/contexto-sessao";

// Trocar a marca da pasta troca a marca de toda ficha dentro dela — e o que a
// folha imprime e a cor que ela leva. O aviso esta no texto do dialogo porque
// quem renomeia uma pasta nao espera mexer em ficha nenhuma.
export function BotaoEditarPasta({ id, pasta }: { id: string; pasta: DadosPasta }) {
  const { podeEditar } = useSessao();
  const router = useRouter();

  // Quem so le nao recebe o caminho que termina em recusa do servidor.
  if (!podeEditar) return null;

  return (
    <DialogoPasta
      rotulo="Editar pasta"
      icone={Pencil}
      variant="secondary"
      size="icon"
      titulo="Editar pasta"
      descricao="Trocar a marca muda a marca de todas as fichas desta pasta, inclusive o que sai impresso. O ano vale para as próximas referências: as que já existem guardam o número com que foram criadas."
      confirmar="Salvar pasta"
      inicial={pasta}
      aoConfirmar={async (dados) => {
        const r = await editarPasta(id, dados);
        if (r.ok) router.refresh();
        return r;
      }}
    />
  );
}
