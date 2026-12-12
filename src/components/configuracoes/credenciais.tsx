"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * O usuario e a senha entregues uma vez so.
 *
 * O mesmo painel serve o cadastro novo e a redefinicao: nos dois casos a senha
 * em claro existe por esta tela e mais nada — o banco so tem o hash. Um
 * componente so porque dois iguais acabariam divergindo justamente no aviso
 * de que a senha nao volta.
 */
export function Credenciais({
  titulo,
  usuario,
  senha,
  aoFechar,
}: {
  titulo: string;
  usuario: string;
  senha: string;
  aoFechar: () => void;
}) {
  const [copiado, setCopiado] = useState(false);

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(`Usuário: ${usuario}\nSenha: ${senha}`);
      setCopiado(true);
    } catch {
      // Area de transferencia negada (permissao do navegador): o texto esta na
      // tela para copiar a mao, entao a falha nao perde nada — so nao mente
      // dizendo que copiou.
      setCopiado(false);
    }
  };

  return (
    <>
      <h2 id="dialogo-usuario-titulo" className="font-headline text-headline-md">
        {titulo}
      </h2>
      <p className="font-body text-body-md text-on-surface-variant">
        Copie e mande para a pessoa. A senha não fica guardada em lugar nenhum: fechada esta janela, só redefinindo.
      </p>

      <dl className="flex flex-col gap-gutter-sm rounded-md bg-surface-container-low px-gutter-md py-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <dt className="font-body text-label-sm text-on-surface-variant">Usuário</dt>
          <dd className="font-mono text-mono-md select-all">{usuario}</dd>
        </div>
        <div className="flex flex-col gap-gutter-xs">
          <dt className="font-body text-label-sm text-on-surface-variant">Senha</dt>
          <dd className="font-mono text-mono-md select-all">{senha}</dd>
        </div>
      </dl>

      <div className="flex justify-end gap-gutter-sm">
        <Button variant="secondary" onClick={copiar}>
          {copiado ? <Check className="size-5" aria-hidden /> : <Copy className="size-5" aria-hidden />}
          {copiado ? "Copiado" : "Copiar usuário e senha"}
        </Button>
        <Button onClick={aoFechar}>Concluir</Button>
      </div>
    </>
  );
}
