"use client";

import { useRouter } from "next/navigation";
import { useSessao } from "@/components/shell/contexto-sessao";
import { useState } from "react";
import { Trash2 } from "lucide-react";
import { DialogoUsuario } from "@/components/configuracoes/dialogo-usuario";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { removerUsuario } from "@/lib/acoes-usuarios";
import { resumoDoAcesso, type ResumoUsuario } from "@/lib/usuarios";

export function ListaUsuarios({ usuarios }: { usuarios: readonly ResumoUsuario[] }) {
  const router = useRouter();
  const { podeEditar } = useSessao();
  // Dois passos para excluir, como no card da ficha: o primeiro clique arma,
  // o segundo apaga. Sem isso um toque errado tira o acesso de alguem.
  const [armado, setArmado] = useState<string | null>(null);

  const excluir = async (id: string) => {
    if (armado !== id) {
      setArmado(id);
      return;
    }
    await removerUsuario(id);
    setArmado(null);
    router.refresh();
  };

  return (
    <div className="flex flex-col gap-gutter-md">
      {/* Cadastrar e excluir gente so quem pode editar; o servidor recusa
          de qualquer jeito, isto so nao oferece o caminho. */}
      <div className="flex justify-end">
        {!podeEditar ? null : <DialogoUsuario usuarios={usuarios.map((u) => u.usuario)} aoCadastrar={() => router.refresh()} />}
      </div>

      {usuarios.length === 0 ? (
        <Card>
          <EmptyState
            titulo="Nenhum usuário cadastrado"
            descricao="Cadastre quem usa o sistema e escolha as ferramentas de cada um."
          />
        </Card>
      ) : (
        <ul className="flex flex-col gap-gutter-sm">
          {usuarios.map((u) => (
            <li key={u.id}>
              <Card className="flex flex-wrap items-center justify-between gap-gutter-md">
                <span className="flex flex-col gap-gutter-xs">
                  <span className="font-body text-label-lg">
                    {u.nome} {u.sobrenome}
                  </span>
                  <span className="font-mono text-mono-sm text-on-surface-variant">{u.usuario}</span>
                  <span className="font-body text-body-sm text-on-surface-variant">{resumoDoAcesso(u)}</span>
                </span>
                {!podeEditar ? null : (
                <Button
                  variant={armado === u.id ? "primary" : "secondary"}
                  size="sm"
                  onClick={() => void excluir(u.id)}
                  onBlur={() => setArmado(null)}
                >
                  <Trash2 className="size-[18px]" aria-hidden />
                  {armado === u.id ? "Confirmar exclusão" : "Excluir"}
                </Button>
                )}
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
