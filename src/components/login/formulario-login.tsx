"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Check, Copy, LogIn, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { criarPrimeiroAdmin, entrar } from "@/lib/acoes-sessao";

/**
 * A porta. Duas telas no mesmo lugar, porque e o mesmo momento: entrar, e —
 * so enquanto nao existe ninguem — criar o primeiro acesso.
 *
 * Sem a segunda, um sistema recem-instalado ficaria trancado por fora: nao ha
 * usuario para entrar, e so quem entra pode cadastrar usuario.
 *
 * O <h1> da tela nasce aqui e nao na pagina: sao tres momentos com tres
 * titulos, e a pagina nao sabe qual deles esta aberto.
 */
export function FormularioLogin({ vazio }: { vazio: boolean }) {
  const router = useRouter();
  const [usuario, setUsuario] = useState("");
  const [senha, setSenha] = useState("");
  const [nome, setNome] = useState("");
  const [sobrenome, setSobrenome] = useState("");
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [novo, setNovo] = useState<{ usuario: string; senha: string } | null>(null);
  const [copiado, setCopiado] = useState(false);

  const autenticar = async () => {
    setOcupado(true);
    const r = await entrar(usuario, senha);
    setOcupado(false);
    if (!r.ok) {
      setErro(r.erro);
      return;
    }
    // O primeiro acesso pergunta sobre a senha antes de qualquer tela.
    router.replace(r.precisaTrocarSenha ? "/primeiro-acesso" : "/");
    router.refresh();
  };

  const criarAdmin = async () => {
    setOcupado(true);
    const r = await criarPrimeiroAdmin(nome, sobrenome);
    setOcupado(false);
    if (!r.ok) {
      setErro(r.erros.join(" "));
      return;
    }
    setErro("");
    setNovo({ usuario: r.usuario, senha: r.senha });
    setUsuario(r.usuario);
  };

  const copiar = async () => {
    if (novo === null) return;
    try {
      await navigator.clipboard.writeText(`Usuário: ${novo.usuario}\nSenha: ${novo.senha}`);
      setCopiado(true);
    } catch {
      // Sem área de transferência o texto continua na tela para copiar a mão.
      setCopiado(false);
    }
  };

  const aviso =
    erro === "" ? null : (
      <p
        role="alert"
        className="rounded-md bg-error-container text-on-error-container px-gutter-md py-gutter-sm font-body text-body-md"
      >
        {erro}
      </p>
    );

  if (novo !== null) {
    return (
      <div className="flex flex-col gap-gutter-md">
        <h1 className="font-headline text-headline-lg">Guarde a senha</h1>
        <p className="font-body text-body-md text-on-surface-variant">
          Primeiro acesso criado. Guarde a senha: ela não fica gravada em lugar nenhum, e já dá para entrar com ela
          aqui embaixo.
        </p>
        <dl className="flex flex-col gap-gutter-sm rounded-md bg-surface-container-low px-gutter-md py-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <dt className="font-body text-label-sm text-on-surface-variant">Usuário</dt>
            <dd className="font-mono text-mono-md select-all">{novo.usuario}</dd>
          </div>
          <div className="flex flex-col gap-gutter-xs">
            <dt className="font-body text-label-sm text-on-surface-variant">Senha</dt>
            <dd className="font-mono text-mono-md select-all">{novo.senha}</dd>
          </div>
        </dl>
        <Button variant="secondary" onClick={copiar}>
          {copiado ? <Check className="size-5" aria-hidden /> : <Copy className="size-5" aria-hidden />}
          {copiado ? "Copiado" : "Copiar usuário e senha"}
        </Button>
        <Button onClick={() => setNovo(null)}>Entrar agora</Button>
      </div>
    );
  }

  if (vazio) {
    return (
      <div className="flex flex-col gap-gutter-md">
        <h1 className="font-headline text-headline-lg">Primeiro acesso</h1>
        <p className="font-body text-body-md text-on-surface-variant">
          Ninguém cadastrado ainda. Crie o primeiro acesso, que nasce como Admin: o login sai do nome e a senha é
          sorteada.
        </p>
        <Field label="Nome" obrigatorio>
          {(props) => <Input {...props} value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Joana" />}
        </Field>
        <Field label="Sobrenome" obrigatorio>
          {(props) => (
            <Input {...props} value={sobrenome} onChange={(e) => setSobrenome(e.target.value)} placeholder="Silva" />
          )}
        </Field>
        {aviso}
        <Button
          onClick={criarAdmin}
          disabled={nome.trim() === "" || sobrenome.trim() === "" || ocupado}
          carregando={ocupado}
        >
          <UserPlus className="size-5" aria-hidden />
          Criar primeiro acesso
        </Button>
      </div>
    );
  }

  return (
    <form
      className="flex flex-col gap-gutter-md"
      onSubmit={(e) => {
        e.preventDefault();
        void autenticar();
      }}
    >
      <h1 className="font-headline text-headline-lg">Entrar</h1>
      <Field label="Usuário" obrigatorio ajuda="Como foi entregue a você, com o #BB no fim.">
        {(props) => (
          <Input
            {...props}
            value={usuario}
            onChange={(e) => setUsuario(e.target.value)}
            // Nome de exemplo, de ninguem da casa: a sugestao fica a vista de
            // quem passa pela tela de entrada.
            placeholder="JoanaSilva#BB"
            autoComplete="username"
            onKeyDown={(e) => {
              // Enter no usuario e "proximo campo", nao "entrar": com a senha
              // vazia o envio nao vai a lugar nenhum.
              if (e.key !== "Enter") return;
              e.preventDefault();
              const campo = e.currentTarget.form?.elements.namedItem("senha");
              if (campo instanceof HTMLInputElement) campo.focus();
            }}
          />
        )}
      </Field>
      <Field label="Senha" obrigatorio>
        {(props) => (
          <Input
            {...props}
            type="password"
            name="senha"
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
            autoComplete="current-password"
          />
        )}
      </Field>
      {aviso}
      <Button type="submit" disabled={usuario.trim() === "" || senha === "" || ocupado} carregando={ocupado}>
        <LogIn className="size-5" aria-hidden />
        Entrar
      </Button>
    </form>
  );
}
