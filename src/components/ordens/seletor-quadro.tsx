"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, ChevronDown, Plus, Settings, Trash2 } from "lucide-react";
import { useSessao } from "@/components/shell/contexto-sessao";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { apagarQuadro, criarQuadro, renomearQuadro } from "@/lib/acoes-ordens";
import type { QuadroNaTela } from "@/lib/ordens";
import { cn } from "@/lib/utils";

// Cinco quadros a vista, o resto na rolagem. Medido: cada linha ocupa 2,25rem
// (py-2 mais o corpo) e o gap-1 poe 0,25rem entre elas — 5 linhas e 4 vaos.
// Com os 19 quadros da casa, a lista inteira passava de uma tela de notebook e
// o campo "Novo quadro", que vive embaixo dela, saia da vista.
//
// shortcut: nome que nao couber numa linha quebra em duas e conta por dois,
// entao a lista mostra menos de cinco. A largura do painel foi medida para
// caber o maior nome da casa ("02 - Desenvolvimento de Produto"); se a casa
// passar a usar nomes mais longos, trocar o teto por altura medida em tempo
// de execucao, ou aceitar cortar o nome — que e pior, porque e pelo nome que
// se escolhe o quadro.
const ALTURA_CINCO = "max-h-[12.25rem]";
// ring e nao outline, pela mesma razao de botao-colunas: `outline` e
// `outline-2` caem no mesmo grupo do tailwind-merge e so o ultimo sobrevive.
const ANEL =
  "ring-offset-surface-container-lowest focus-visible:ring-2 focus-visible:ring-on-surface focus-visible:ring-offset-2";

/**
 * Qual quadro esta na tela, e a porta para criar outro.
 *
 * Trocar de quadro e navegar (`?quadro=<id>`) e nao estado da tela, ao
 * contrario do filtro: o quadro decide quais lotes o servidor busca, entao a
 * escolha tem de caber no endereco — senao recarregar a pagina ou mandar o
 * link para alguem abriria outro quadro.
 *
 * `popover` nativo e nao <dialog> modal, ao contrario do painel de filtros: o
 * Esc e o fechar-ao-clicar-fora vem do navegador do mesmo jeito, e sem prender
 * o foco a lista fica ancorada no botao em vez de no meio da tela, que e o que
 * se espera de um menu. Onde a ancoragem do CSS nao existe, o navegador centra
 * o popover — o comportamento de antes, nao um defeito novo.
 *
 * O quadro novo nasce com tres colunas (ver COLUNAS_DO_QUADRO_NOVO): quadro
 * sem coluna nao aceita OP nenhuma, e nao ha tela para consertar isso depois.
 */
export function SeletorQuadro({ quadros, atual }: { quadros: readonly QuadroNaTela[]; atual: QuadroNaTela }) {
  const router = useRouter();
  const { podeExcluir } = useSessao();
  const painel = useRef<HTMLDivElement>(null);
  const [aberto, setAberto] = useState(false);
  const [nome, setNome] = useState("");
  const [erros, setErros] = useState<string[]>([]);
  const [ocupado, setOcupado] = useState(false);

  // Qual quadro esta aberto na engrenagem, e o passo de apagar dentro dela.
  const [editando, setEditando] = useState<string | null>(null);
  const [nomeEditado, setNomeEditado] = useState("");
  const [apagando, setApagando] = useState(false);
  const [senha, setSenha] = useState("");

  const limpar = () => {
    setEditando(null);
    setApagando(false);
    setSenha("");
    setErros([]);
  };

  const fechar = () => painel.current?.hidePopover();

  // Uma porta so para renomear e apagar: as duas recusam do mesmo jeito.
  const executar = async (acao: () => Promise<{ ok: boolean; erros?: string[] }>, depois?: () => void) => {
    setOcupado(true);
    const r = await acao();
    setOcupado(false);
    if (!r.ok) {
      setErros(r.erros ?? ["Não foi possível salvar."]);
      return;
    }
    limpar();
    depois?.();
    router.refresh();
  };

  const ir = (id: string) => {
    fechar();
    if (id !== atual.id) router.push(`/ordens?quadro=${encodeURIComponent(id)}`);
  };

  const criar = async () => {
    setOcupado(true);
    const r = await criarQuadro(nome);
    setOcupado(false);
    if (!r.ok) {
      setErros(r.erros);
      return;
    }
    setNome("");
    setErros([]);
    fechar();
    // Direto para o quadro recem-criado: criar e ficar olhando o anterior
    // faria parecer que nada aconteceu.
    router.push(`/ordens?quadro=${encodeURIComponent(r.id)}`);
    router.refresh();
  };

  const emEdicao = quadros.find((q) => q.id === editando) ?? null;

  return (
    <>
      <Button
        variant="secondary"
        popoverTarget="painel-quadros"
        aria-expanded={aberto}
        aria-haspopup="dialog"
        // Ancora e id fixos: so existe um seletor por tela. Dois na mesma
        // pagina disputariam a ancora, e o segundo abriria sob o primeiro.
        className="[anchor-name:--seletor-quadro]"
      >
        {atual.nome}
        <ChevronDown className="size-[18px]" aria-hidden />
      </Button>

      <div
        ref={painel}
        id="painel-quadros"
        popover="auto"
        // O estado so acompanha o que o navegador ja decidiu: quem abre e
        // fecha e o popover, e daqui sai apenas o aria-expanded do botao e a
        // limpeza do formulario a cada abertura.
        onToggle={(e) => {
          const abrindo = e.newState === "open";
          setAberto(abrindo);
          if (abrindo) {
            limpar();
            setNome("");
            // Com 19 quadros e cinco a vista, o atual costuma nascer fora da
            // rolagem: abrir e nao achar o visto em lugar nenhum da a
            // impressao de que nenhum quadro esta escolhido.
            painel.current?.querySelector('[aria-current="true"]')?.scrollIntoView({ block: "nearest" });
          }
        }}
        aria-label="Quadros"
        className={cn(
          "w-80 flex-col gap-gutter-md rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-md text-on-surface shadow-lg open:flex",
          "[position-anchor:--seletor-quadro] [top:anchor(bottom)] [left:anchor(left)] [margin:0.25rem_0_0_0]",
        )}
      >
        {erros.length === 0 ? null : (
          <ul
            role="alert"
            className="flex flex-col gap-1 rounded-md bg-error-container px-gutter-md py-gutter-sm font-body text-body-sm text-on-error-container"
          >
            {erros.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        )}

        <ul className={cn("flex flex-col gap-1 overflow-y-auto", ALTURA_CINCO)}>
          {quadros.map((q) => (
            <li
              key={q.id}
              className={cn(
                "flex items-center rounded-sm",
                q.id === atual.id ? "bg-secondary-container text-on-secondary-container" : "hover:bg-surface-container",
              )}
            >
              {/* Dois botoes irmaos e nao um dentro do outro: botao dentro de
                  botao nao e HTML valido, e o leitor de tela le so um deles. */}
              <button
                type="button"
                aria-current={q.id === atual.id ? "true" : undefined}
                onClick={() => ir(q.id)}
                className={cn(
                  "flex min-w-0 flex-1 items-center gap-gutter-xs rounded-sm px-gutter-sm py-2 text-left font-body text-body-md",
                  ANEL,
                )}
              >
                <Check className={cn("size-[16px] shrink-0", q.id === atual.id ? "" : "invisible")} aria-hidden />
                {q.nome}
              </button>
              <button
                type="button"
                aria-label={`Configurar ${q.nome}`}
                aria-expanded={editando === q.id}
                onClick={() => {
                  const mesmo = editando === q.id;
                  limpar();
                  if (mesmo) return;
                  setEditando(q.id);
                  setNomeEditado(q.nome);
                }}
                className={cn("shrink-0 rounded-sm p-2 text-on-surface-variant hover:text-on-surface", ANEL)}
              >
                <Settings className="size-[16px]" aria-hidden />
              </button>
            </li>
          ))}
        </ul>

        {emEdicao === null ? null : (
          <div className="flex flex-col gap-gutter-sm rounded-sm bg-surface-container-low p-gutter-sm">
            {apagando ? (
              <>
                <p className="font-body text-body-sm text-on-surface-variant">
                  Apagar <strong className="text-on-surface">{emEdicao.nome}</strong> e as colunas dele. Isto não tem
                  volta. Digite sua senha para confirmar.
                </p>
                <Field label="Sua senha">
                  {(props) => (
                    <Input
                      {...props}
                      type="password"
                      value={senha}
                      autoFocus
                      // new-password e nao current-password, como no dialogo
                      // da pasta: nao e um login. Com current-password o
                      // Chrome oferece a senha salva e derrama o usuario no
                      // campo de busca do topo, que e o texto mais proximo.
                      autoComplete="new-password"
                      onChange={(e) => setSenha(e.target.value)}
                    />
                  )}
                </Field>
                <div className="flex items-center gap-gutter-xs">
                  <Button
                    size="sm"
                    variant="secondary"
                    className="text-error hover:bg-error-container hover:text-on-error-container"
                    disabled={ocupado || senha === ""}
                    onClick={() =>
                      void executar(
                        () => apagarQuadro(emEdicao.id, senha),
                        // Apagado o que estava na tela, ficar nele mostraria um
                        // quadro que nao existe mais.
                        () => {
                          if (emEdicao.id === atual.id) router.push("/ordens");
                        },
                      )
                    }
                  >
                    Apagar quadro
                  </Button>
                  <Button size="sm" variant="secondary" onClick={() => { setApagando(false); setSenha(""); }}>
                    Cancelar
                  </Button>
                </div>
              </>
            ) : (
              <>
                <Field label={`Nome de "${emEdicao.nome}"`}>
                  {(props) => (
                    <Input
                      {...props}
                      value={nomeEditado}
                      maxLength={40}
                      autoFocus
                      onChange={(e) => setNomeEditado(e.target.value)}
                    />
                  )}
                </Field>
                <div className="flex items-center gap-gutter-xs">
                  <Button
                    size="sm"
                    disabled={ocupado || nomeEditado.trim() === "" || nomeEditado === emEdicao.nome}
                    onClick={() => void executar(() => renomearQuadro(emEdicao.id, nomeEditado))}
                  >
                    Salvar
                  </Button>
                  <Button size="sm" variant="secondary" onClick={limpar}>
                    Cancelar
                  </Button>
                </div>
                {podeExcluir ? (
                  <Button
                    size="sm"
                    variant="secondary"
                    className="mr-auto text-error hover:bg-error-container hover:text-on-error-container"
                    aria-label={`Excluir ${emEdicao.nome}`}
                    onClick={() => {
                      setErros([]);
                      setApagando(true);
                    }}
                  >
                    <Trash2 className="size-[16px]" aria-hidden />
                    Excluir quadro
                  </Button>
                ) : null}
              </>
            )}
          </div>
        )}

        {/* Criar quadro e edicao, e quem decide e o servidor (exigirEdicao),
            como em "Nova coluna": a tela nao esconde o campo, ela mostra a
            recusa. */}
        <div className="flex items-end gap-gutter-sm border-t border-outline-variant pt-gutter-md">
          <Field label="Novo quadro" className="min-w-0 flex-1">
            {(props) => (
              <Input
                {...props}
                value={nome}
                maxLength={40}
                placeholder="Ex.: Acabamento"
                onChange={(e) => setNome(e.target.value)}
              />
            )}
          </Field>
          <Button size="sm" disabled={ocupado || nome.trim() === ""} onClick={() => void criar()}>
            <Plus className="size-[18px]" aria-hidden />
            Criar
          </Button>
        </div>
      </div>
    </>
  );
}
