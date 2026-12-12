"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { KeyRound, LogIn } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { resolverPrimeiroAcesso } from "@/lib/acoes-sessao";

/**
 * A pergunta do primeiro acesso: trocar a senha sorteada ou seguir com ela.
 *
 * As duas respostas pedem a senha atual — sem isso, quem encontrasse um
 * computador com a sessao aberta trocaria a senha de quem esqueceu de sair.
 */
export function PrimeiroAcesso({ nome }: { nome: string }) {
  const router = useRouter();
  const [trocando, setTrocando] = useState(false);
  const [atual, setAtual] = useState("");
  const [nova, setNova] = useState("");
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState(false);

  const responder = async (senhaNova: string) => {
    setOcupado(true);
    const r = await resolverPrimeiroAcesso(atual, senhaNova);
    setOcupado(false);
    if (!r.ok) {
      setErro(r.erros.join(" "));
      return;
    }
    router.replace("/painel");
    router.refresh();
  };

  return (
    <div className="flex flex-col gap-gutter-md">
      <p className="font-body text-body-md text-on-surface-variant">
        Bem-vindo, {nome}. Esta senha foi sorteada no seu cadastro. Deseja trocá-la agora ou continuar com ela?
      </p>

      <Field label="Senha atual" obrigatorio>
        {(props) => (
          <Input
            {...props}
            type="password"
            value={atual}
            onChange={(e) => setAtual(e.target.value)}
            autoComplete="current-password"
          />
        )}
      </Field>

      {!trocando ? null : (
        <Field label="Senha nova" obrigatorio ajuda="Pelo menos 8 caracteres.">
          {(props) => (
            <Input
              {...props}
              type="password"
              value={nova}
              onChange={(e) => setNova(e.target.value)}
              autoComplete="new-password"
            />
          )}
        </Field>
      )}

      {erro === "" ? null : (
        <p
          role="alert"
          className="rounded-md bg-error-container text-on-error-container px-gutter-md py-gutter-sm font-body text-body-md"
        >
          {erro}
        </p>
      )}

      <div className="flex flex-col gap-gutter-sm">
        {trocando ? (
          <Button onClick={() => void responder(nova)} disabled={atual === "" || nova === "" || ocupado} carregando={ocupado}>
            <KeyRound className="size-5" aria-hidden />
            Trocar a senha
          </Button>
        ) : (
          <Button onClick={() => setTrocando(true)} disabled={ocupado}>
            <KeyRound className="size-5" aria-hidden />
            Quero trocar a senha
          </Button>
        )}
        <Button variant="secondary" onClick={() => void responder("")} disabled={atual === "" || ocupado}>
          <LogIn className="size-5" aria-hidden />
          Continuar com a mesma senha
        </Button>
      </div>
    </div>
  );
}
