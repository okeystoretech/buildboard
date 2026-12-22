"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";

type Resposta = { ok: boolean; erros?: string[] };

type Pedido<R extends Resposta> = {
  /** O que vai sumir, numa frase: "O pedido 123 e as cores dele." */
  descricao: string;
  /** A acao do servidor, ja com a senha. */
  executar: (senha: string) => Promise<R>;
};

type PedirSenha = <R extends Resposta>(pedido: Pedido<R>) => Promise<R | null>;

const Contexto = createContext<PedirSenha | null>(null);

/**
 * O passo de senha de toda exclusao do sistema (22/12/2026): um <dialog> so,
 * para todas as telas, em vez de um campo de senha copiado em cada uma.
 *
 * Quem chama recebe o resultado da acao, ou `null` se a pessoa desistiu. A
 * senha errada nao fecha o dialogo: a frase do servidor aparece e a pessoa
 * tenta de novo, sem refazer o caminho ate o botao.
 */
export function ProvedorSenhaAdmin({ children }: { children: ReactNode }) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const [pedido, setPedido] = useState<Pedido<Resposta> | null>(null);
  const [senha, setSenha] = useState("");
  const [erros, setErros] = useState<string[]>([]);
  const [ocupado, setOcupado] = useState(false);
  const resolver = useRef<((r: Resposta | null) => void) | null>(null);

  const pedir = useCallback<PedirSenha>(
    (p) =>
      new Promise((ok) => {
        // Um pedido anterior que ficou aberto e desistencia, nao promessa presa.
        resolver.current?.(null);
        resolver.current = ok as (r: Resposta | null) => void;
        setSenha("");
        setErros([]);
        setPedido(p as Pedido<Resposta>);
      }),
    [],
  );

  // <dialog> nativo, como os outros do sistema: Esc, prisao de foco e o fundo
  // inerte vem do navegador. Aberto por cima de outro dialogo, fica por cima.
  useEffect(() => {
    const el = dialogo.current;
    if (!el) return;
    if (pedido !== null && !el.open) el.showModal();
    if (pedido === null && el.open) el.close();
  }, [pedido]);

  const terminar = (r: Resposta | null) => {
    // Fecha antes de responder: o close() devolve o foco a quem abriu, e quem
    // pediu a senha tem de poder mover o foco depois disso — fechado so no
    // efeito, o foco voltava ao botao do item ja apagado e caia na pagina.
    dialogo.current?.close();
    resolver.current?.(r);
    resolver.current = null;
    setPedido(null);
  };

  const confirmar = async () => {
    if (pedido === null || senha === "") return;
    setOcupado(true);
    const r = await pedido.executar(senha);
    setOcupado(false);
    if (!r.ok) {
      setErros(r.erros ?? ["Não foi possível excluir."]);
      setSenha("");
      return;
    }
    terminar(r);
  };

  return (
    <Contexto.Provider value={pedir}>
      {children}
      <dialog
        ref={dialogo}
        onClose={() => terminar(null)}
        aria-labelledby="senha-admin-titulo"
        className="m-auto w-full max-w-sm rounded-lg bg-surface-container-lowest text-on-surface p-gutter-lg backdrop:bg-inverse-surface/40 open:flex flex-col gap-gutter-md"
      >
        <form
          className="flex flex-col gap-gutter-md"
          onSubmit={(e) => {
            e.preventDefault();
            void confirmar();
          }}
        >
          <h2 id="senha-admin-titulo" className="flex items-center gap-gutter-sm font-headline text-headline-md">
            <ShieldAlert className="size-6 text-error" aria-hidden />
            Confirmar exclusão
          </h2>
          <p className="font-body text-body-md text-on-surface-variant">
            {pedido?.descricao} Não há como desfazer.
          </p>
          <Field label="Senha de um administrador" obrigatorio>
            {(props) => (
              <Input
                {...props}
                type="password"
                value={senha}
                onChange={(e) => setSenha(e.target.value)}
                // new-password: nao e login, e impede o navegador de oferecer
                // a senha salva de quem esta na sessao.
                autoComplete="new-password"
                autoFocus
              />
            )}
          </Field>
          {erros.length === 0 ? null : (
            <p
              role="alert"
              className="rounded-md bg-error-container text-on-error-container px-gutter-md py-gutter-sm font-body text-body-md"
            >
              {erros.join(" ")}
            </p>
          )}
          <div className="flex justify-end gap-gutter-sm">
            <Button type="button" variant="secondary" onClick={() => terminar(null)} disabled={ocupado}>
              Cancelar
            </Button>
            <Button type="submit" disabled={senha === "" || ocupado} carregando={ocupado}>
              Excluir
            </Button>
          </div>
        </form>
      </dialog>
    </Contexto.Provider>
  );
}

export function useSenhaDeAdmin(): PedirSenha {
  const p = useContext(Contexto);
  if (p === null) throw new Error("useSenhaDeAdmin fora do ProvedorSenhaAdmin.");
  return p;
}
