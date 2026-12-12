"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { ABAS_FICHA } from "@/lib/ficha";
import { cadastrarUsuario } from "@/lib/acoes-usuarios";
import {
  FERRAMENTAS,
  FERRAMENTA_FICHA,
  PERFIS,
  nomeDeUsuario,
  type Perfil,
} from "@/lib/usuarios";

type Credenciais = { usuario: string; senha: string };

// Admin, User e "por ferramenta" sao tres casos que se excluem — com Admin
// marcado a lista de ferramentas nao quer dizer nada. Por isso radio e nao
// caixa de marcar: duas caixas deixariam marcar Admin e User ao mesmo tempo,
// e nada na tela diria qual dos dois vale.
type Escolha = Perfil | "ferramentas";

export function DialogoUsuario({
  usuarios,
  aoCadastrar,
}: {
  // Os logins ja em uso, para o nome previsto na tela ser o mesmo que a
  // Server Action vai gravar quando houver dois homonimos.
  usuarios: readonly string[];
  aoCadastrar: () => void;
}) {
  const [aberto, setAberto] = useState(false);
  const [nome, setNome] = useState("");
  const [sobrenome, setSobrenome] = useState("");
  const [escolha, setEscolha] = useState<Escolha>("ferramentas");
  const [ferramentas, setFerramentas] = useState<string[]>([]);
  const [abas, setAbas] = useState<string[]>([]);
  const [erros, setErros] = useState<string[]>([]);
  const [ocupado, setOcupado] = useState(false);
  const [credenciais, setCredenciais] = useState<Credenciais | null>(null);
  const [copiado, setCopiado] = useState(false);
  const dialogo = useRef<HTMLDialogElement>(null);

  // <dialog> nativo, como o resto do sistema: Esc, prisao de foco e inert do
  // fundo vem do navegador.
  useEffect(() => {
    const el = dialogo.current;
    if (!el) return;
    if (aberto && !el.open) el.showModal();
    if (!aberto && el.open) el.close();
  }, [aberto]);

  const abrir = () => {
    setNome("");
    setSobrenome("");
    setEscolha("ferramentas");
    setFerramentas([]);
    setAbas([]);
    setErros([]);
    setCredenciais(null);
    setCopiado(false);
    setAberto(true);
  };

  const fechar = () => {
    setAberto(false);
    // A lista so recarrega ao fechar: fechar e o momento em que a pessoa
    // terminou de copiar a senha, e recarregar antes tiraria a tela de baixo
    // dela.
    if (credenciais !== null) aoCadastrar();
  };

  const alternar = (lista: string[], chave: string) =>
    lista.includes(chave) ? lista.filter((c) => c !== chave) : [...lista, chave];

  // O login aparece enquanto se digita porque e ele que a pessoa vai usar
  // para entrar — ninguem o escolhe, e ver depois seria tarde para corrigir
  // um nome escrito errado.
  const loginPrevisto = nomeDeUsuario(nome, sobrenome, usuarios);
  const comFicha = escolha === "ferramentas" && ferramentas.includes(FERRAMENTA_FICHA);

  const cadastrar = async () => {
    setOcupado(true);
    const r = await cadastrarUsuario({
      nome,
      sobrenome,
      perfil: escolha === "ferramentas" ? null : escolha,
      ferramentas: escolha === "ferramentas" ? ferramentas : [],
      abasFicha: comFicha ? abas : [],
    });
    setOcupado(false);
    if (!r.ok) {
      setErros(r.erros);
      return;
    }
    setErros([]);
    setCredenciais({ usuario: r.usuario, senha: r.senha });
  };

  const copiar = async () => {
    if (credenciais === null) return;
    const texto = `Usuário: ${credenciais.usuario}\nSenha: ${credenciais.senha}`;
    try {
      await navigator.clipboard.writeText(texto);
      setCopiado(true);
    } catch {
      // Area de transferencia negada (http sem localhost, permissao do
      // navegador): o texto esta na tela para copiar a mao, entao a falha nao
      // perde nada — so nao mente dizendo que copiou.
      setCopiado(false);
    }
  };

  const linhaMarcavel =
    "flex items-start gap-gutter-sm px-gutter-sm py-2 min-h-touch rounded-md border border-outline-variant cursor-pointer hover:bg-surface-container-low transition-colors duration-state-change has-[:checked]:border-primary has-[:checked]:bg-secondary-container has-[:checked]:text-on-secondary-container";

  return (
    <>
      <Button onClick={abrir}>
        <UserPlus className="size-5" aria-hidden />
        Novo usuário
      </Button>

      <dialog
        ref={dialogo}
        onClose={fechar}
        aria-labelledby="dialogo-usuario-titulo"
        className="m-auto w-full max-w-2xl max-h-[85vh] overflow-auto rounded-lg bg-surface-container-lowest text-on-surface p-gutter-lg backdrop:bg-inverse-surface/40 open:flex flex-col gap-gutter-md"
      >
        {credenciais === null ? (
          <>
            <h2 id="dialogo-usuario-titulo" className="font-headline text-headline-md">
              Novo usuário
            </h2>
            <p className="font-body text-body-md text-on-surface-variant">
              O login sai do nome e a senha é sorteada: as duas aparecem para copiar quando o cadastro terminar.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
              <Field label="Nome" obrigatorio>
                {(props) => (
                  <Input
                    {...props}
                    value={nome}
                    onChange={(e) => setNome(e.target.value)}
                    placeholder="Marcos"
                    autoComplete="off"
                  />
                )}
              </Field>
              <Field label="Sobrenome" obrigatorio>
                {(props) => (
                  <Input
                    {...props}
                    value={sobrenome}
                    onChange={(e) => setSobrenome(e.target.value)}
                    placeholder="Lucas"
                    autoComplete="off"
                  />
                )}
              </Field>
            </div>

            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm rounded-md bg-surface-container-low px-gutter-md py-gutter-sm">
              <div className="flex flex-col gap-gutter-xs">
                <dt className="font-body text-label-sm text-on-surface-variant">Usuário</dt>
                <dd className="font-mono text-mono-sm">
                  {nome.trim() === "" && sobrenome.trim() === "" ? "—" : loginPrevisto}
                </dd>
              </div>
              <div className="flex flex-col gap-gutter-xs">
                <dt className="font-body text-label-sm text-on-surface-variant">Senha</dt>
                <dd className="font-body text-body-md text-on-surface-variant">
                  Sorteada no cadastro, trocável no primeiro acesso.
                </dd>
              </div>
            </dl>

            <fieldset className="flex flex-col gap-gutter-xs">
              <legend className="font-body text-label-sm text-on-surface-variant mb-gutter-xs">Perfil de acesso</legend>
              {[...PERFIS, { id: "ferramentas", nome: "Por ferramenta", descricao: "Só as ferramentas marcadas abaixo, e nelas a pessoa pode editar e excluir." }].map((p) => (
                <label key={p.id} className={linhaMarcavel}>
                  <input
                    type="radio"
                    name="perfil-usuario"
                    checked={escolha === p.id}
                    onChange={() => setEscolha(p.id as Escolha)}
                    className="mt-0.5 size-4 accent-primary"
                  />
                  <span className="flex flex-col gap-gutter-xs">
                    <span className="font-body text-label-lg">{p.nome}</span>
                    <span className="font-body text-body-sm text-on-surface-variant">{p.descricao}</span>
                  </span>
                </label>
              ))}
            </fieldset>

            {escolha !== "ferramentas" ? null : (
              <fieldset className="flex flex-col gap-gutter-xs">
                <legend className="font-body text-label-sm text-on-surface-variant mb-gutter-xs">
                  Ferramentas liberadas
                </legend>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-xs">
                  {FERRAMENTAS.map((f) => (
                    <label key={f.chave} className={linhaMarcavel}>
                      <input
                        type="checkbox"
                        checked={ferramentas.includes(f.chave)}
                        onChange={() => setFerramentas((l) => alternar(l, f.chave))}
                        className="mt-0.5 size-4 accent-primary"
                      />
                      <span className="flex flex-col gap-gutter-xs">
                        <span className="font-body text-label-lg">{f.nome}</span>
                        <span className="font-body text-body-sm text-on-surface-variant">{f.grupo}</span>
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>
            )}

            {!comFicha ? null : (
              <fieldset className="flex flex-col gap-gutter-xs">
                {/* A ficha e a unica ferramenta que se abre por dentro, e o
                    Banco de Dados nao entra: ele e gaveta da casa, nao aba. */}
                <legend className="font-body text-label-sm text-on-surface-variant mb-gutter-xs">
                  Abas da ficha técnica
                </legend>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-xs">
                  {ABAS_FICHA.map((a) => (
                    <label key={a.id} className={linhaMarcavel}>
                      <input
                        type="checkbox"
                        checked={abas.includes(a.id)}
                        onChange={() => setAbas((l) => alternar(l, a.id))}
                        className="mt-0.5 size-4 accent-primary"
                      />
                      <span className="font-body text-label-lg">{a.nome}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
            )}

            {erros.length === 0 ? null : (
              <p
                role="alert"
                className="rounded-md bg-error-container text-on-error-container px-gutter-md py-gutter-sm font-body text-body-md"
              >
                {erros.join(" ")}
              </p>
            )}

            <div className="flex justify-end gap-gutter-sm">
              <Button variant="secondary" onClick={fechar}>
                Cancelar
              </Button>
              <Button
                onClick={cadastrar}
                disabled={nome.trim() === "" || sobrenome.trim() === "" || ocupado}
                carregando={ocupado}
              >
                Cadastrar
              </Button>
            </div>
          </>
        ) : (
          <>
            <h2 id="dialogo-usuario-titulo" className="font-headline text-headline-md">
              Usuário criado
            </h2>
            <p className="font-body text-body-md text-on-surface-variant">
              Copie e mande para a pessoa. A senha não fica guardada em lugar nenhum: fechada esta janela, só trocando.
            </p>

            <dl className="flex flex-col gap-gutter-sm rounded-md bg-surface-container-low px-gutter-md py-gutter-md">
              <div className="flex flex-col gap-gutter-xs">
                <dt className="font-body text-label-sm text-on-surface-variant">Usuário</dt>
                <dd className="font-mono text-mono-md select-all">{credenciais.usuario}</dd>
              </div>
              <div className="flex flex-col gap-gutter-xs">
                <dt className="font-body text-label-sm text-on-surface-variant">Senha</dt>
                <dd className="font-mono text-mono-md select-all">{credenciais.senha}</dd>
              </div>
            </dl>

            <div className="flex justify-end gap-gutter-sm">
              <Button variant="secondary" onClick={copiar}>
                {copiado ? <Check className="size-5" aria-hidden /> : <Copy className="size-5" aria-hidden />}
                {copiado ? "Copiado" : "Copiar usuário e senha"}
              </Button>
              <Button onClick={fechar}>Concluir</Button>
            </div>
          </>
        )}
      </dialog>
    </>
  );
}
