"use client";

import { useRouter } from "next/navigation";
import { useSenhaDeAdmin } from "@/components/shell/contexto-senha-admin";
import { useSessao } from "@/components/shell/contexto-sessao";
import { useEffect, useRef, useState } from "react";
import { KeyRound, Trash2 } from "lucide-react";
import { Credenciais } from "@/components/configuracoes/credenciais";
import { DialogoUsuario } from "@/components/configuracoes/dialogo-usuario";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { redefinirSenhaDeUsuario, removerUsuario } from "@/lib/acoes-usuarios";
import { resumoDoAcesso, type ResumoUsuario } from "@/lib/usuarios";

export function ListaUsuarios({ usuarios }: { usuarios: readonly ResumoUsuario[] }) {
  const router = useRouter();
  const pedirSenha = useSenhaDeAdmin();
  const { podeExcluir } = useSessao();
  // Dois passos para excluir, como no card da ficha: o primeiro clique arma,
  // o segundo apaga. Sem isso um toque errado tira o acesso de alguem.
  const [armado, setArmado] = useState<string | null>(null);

  // A senha nova, mostrada uma vez so. Dialogo proprio e nao um aviso na
  // linha: a senha tem de ser copiada antes de sumir, e um texto no meio da
  // lista se perde no primeiro clique fora.
  const [nova, setNova] = useState<{ usuario: string; senha: string } | null>(null);
  const [redefinindo, setRedefinindo] = useState<string | null>(null);
  const dialogo = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const el = dialogo.current;
    if (!el) return;
    if (nova !== null && !el.open) el.showModal();
    if (nova === null && el.open) el.close();
  }, [nova]);

  const redefinir = async (id: string) => {
    // Dois passos, como a exclusao: redefinir derruba a senha de quem esta
    // trabalhando e fecha a sessao dele no mesmo instante.
    if (redefinindo !== id) {
      setRedefinindo(id);
      return;
    }
    setRedefinindo(null);
    const r = await redefinirSenhaDeUsuario(id);
    if (r.ok) setNova({ usuario: r.usuario, senha: r.senha });
  };

  const excluir = async (id: string) => {
    if (armado !== id) {
      setArmado(id);
      return;
    }
    const r = await pedirSenha({
      descricao: "A pessoa sai do cadastro e perde o acesso na hora.",
      executar: (senha) => removerUsuario(id, senha),
    });
    setArmado(null);
    if (r !== null) router.refresh();
  };

  return (
    <div className="flex flex-col gap-gutter-md">
      {/* Administrar quem entra e de quem exclui, nao de quem edita: quem
          cadastra gente cadastra um Admin e vira Admin. O servidor recusa de
          qualquer jeito, isto so nao oferece o caminho. */}
      <div className="flex justify-end">
        {!podeExcluir ? null : <DialogoUsuario usuarios={usuarios.map((u) => u.usuario)} aoCadastrar={() => router.refresh()} />}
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
                {!podeExcluir ? null : (
                <span className="flex flex-wrap gap-gutter-sm">
                <Button
                  variant={redefinindo === u.id ? "primary" : "secondary"}
                  size="sm"
                  onClick={() => void redefinir(u.id)}
                  onBlur={() => setRedefinindo(null)}
                >
                  <KeyRound className="size-[18px]" aria-hidden />
                  {redefinindo === u.id ? "Confirmar nova senha" : "Redefinir senha"}
                </Button>
                <Button
                  variant={armado === u.id ? "danger" : "secondary"}
                  size="sm"
                  onClick={() => void excluir(u.id)}
                  onBlur={() => setArmado(null)}
                >
                  <Trash2 className="size-[18px]" aria-hidden />
                  {armado === u.id ? "Confirmar exclusão" : "Excluir"}
                </Button>
                </span>
                )}
              </Card>
            </li>
          ))}
        </ul>
      )}

      <dialog
        ref={dialogo}
        onClose={() => setNova(null)}
        aria-labelledby="dialogo-usuario-titulo"
        className="m-auto w-full max-w-md rounded-lg bg-surface-container-lowest text-on-surface p-gutter-lg backdrop:bg-inverse-surface/40 open:flex flex-col gap-gutter-md"
      >
        {nova === null ? null : (
          <Credenciais
            titulo="Senha redefinida"
            usuario={nova.usuario}
            senha={nova.senha}
            aoFechar={() => {
              setNova(null);
              router.refresh();
            }}
          />
        )}
      </dialog>
    </div>
  );
}
