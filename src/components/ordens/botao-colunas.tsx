"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import { useSessao } from "@/components/shell/contexto-sessao";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { apagarEtapa, criarEtapa, renomearEtapa } from "@/lib/acoes-ordens";
import { CORES_ETAPA, corDaEtapa, type EtapaOrdem } from "@/lib/ordens";
import { cn } from "@/lib/utils";

const SELECT =
  "bg-surface-container-lowest text-on-surface border border-outline-variant rounded-sm px-3 py-2 min-h-touch font-body text-body-md";

// Coluna e cor se escolhem do mesmo jeito: pilula com o ponto da cor, em
// grade que quebra a linha. Uma forma so para as duas listas — eram linha
// larga e pilula na mesma tela, e isso fazia parecer duas coisas diferentes.
const PILULA = "flex items-center gap-2 rounded-full px-3 py-1.5 font-body text-label-sm";
// ring e nao outline: `outline` (o estilo) e `outline-2` (a largura) caem no
// mesmo grupo do tailwind-merge, que fica so com o ultimo — o contorno saia
// com largura 2px e estilo none, invisivel.
const ANEL = "ring-offset-surface-container-lowest focus-visible:ring-2 focus-visible:ring-on-surface focus-visible:ring-offset-2";
const ESCOLHIDA = "ring-2 ring-primary ring-offset-2";

/**
 * As colunas do quadro: criar, renomear e apagar.
 *
 * Tres regras da tela, todas vindas do servidor e repetidas aqui so para nao
 * oferecer caminho que termina em erro:
 *  - a ultima coluna encerra o lote, entao coluna nova entra antes dela;
 *  - a ultima nao se apaga, senao o quadro fica sem fim de fluxo;
 *  - apagar pede para onde vao os lotes, e cada um deixa evento no historico.
 */
export function BotaoColunas({ etapas }: { etapas: readonly EtapaOrdem[] }) {
  const router = useRouter();
  const { podeExcluir } = useSessao();
  const dialogo = useRef<HTMLDialogElement>(null);
  const [aberto, setAberto] = useState(false);
  const [erros, setErros] = useState<string[]>([]);
  const [ocupado, setOcupado] = useState(false);

  // Qual pilula esta aberta para edicao, e o texto sendo digitado nela.
  const [editando, setEditando] = useState<string | null>(null);
  const [rotulo, setRotulo] = useState("");
  // O passo de apagar, dentro do mesmo painel: para onde vao os lotes.
  const [apagando, setApagando] = useState(false);
  const [destino, setDestino] = useState("");

  const [nova, setNova] = useState("");
  const [cor, setCor] = useState<string>(CORES_ETAPA[0].id);

  // Mesmo <dialog> nativo do resto do sistema: Esc, prisao de foco e inert do
  // fundo vem do navegador.
  useEffect(() => {
    const el = dialogo.current;
    if (!el) return;
    if (aberto && !el.open) el.showModal();
    if (!aberto && el.open) el.close();
  }, [aberto]);

  const limpar = () => {
    setEditando(null);
    setApagando(false);
    setRotulo("");
    setDestino("");
    setErros([]);
  };

  const abrir = () => {
    limpar();
    setNova("");
    setCor(CORES_ETAPA[0].id);
    setAberto(true);
  };

  // Uma so porta para as tres acoes: todas recusam do mesmo jeito, e o que
  // muda e so a chamada.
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

  const ultima = etapas[etapas.length - 1];
  const emEdicao = etapas.find((e) => e.id === editando) ?? null;
  const ehUltima = emEdicao !== null && emEdicao.id === ultima?.id;

  return (
    <>
      <Button variant="secondary" onClick={abrir}>
        <Plus className="size-[18px]" aria-hidden />
        Nova coluna
      </Button>

      <dialog
        ref={dialogo}
        onClose={() => setAberto(false)}
        aria-label="Colunas do quadro"
        className="m-auto w-full max-w-md flex-col gap-gutter-md rounded-lg bg-surface-container-lowest p-gutter-lg text-on-surface backdrop:bg-inverse-surface/40 open:flex"
      >
        <div className="flex flex-col gap-gutter-xs">
          <h2 className="font-headline text-title-md">Colunas do quadro</h2>
          <p className="font-body text-body-sm text-on-surface-variant">
            Na ordem do fluxo. Clique numa coluna para renomeá-la. A última encerra o lote: nela nada aparece como
            atrasado, e por isso coluna nova entra sempre antes dela.
          </p>
        </div>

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

        <div className="flex flex-wrap gap-gutter-xs">
          {etapas.map((etapa) => (
            <button
              key={etapa.id}
              type="button"
              // O estado aberto vai no aria-expanded e nao so no anel: quem usa
              // leitor de tela nao ve o contorno.
              aria-expanded={editando === etapa.id}
              onClick={() => {
                const mesma = editando === etapa.id;
                limpar();
                if (mesma) return;
                setEditando(etapa.id);
                setRotulo(etapa.rotulo);
              }}
              className={cn(PILULA, ANEL, corDaEtapa(etapa.cor).pilula, editando === etapa.id && ESCOLHIDA)}
            >
              <span aria-hidden className={cn("size-2 rounded-full", corDaEtapa(etapa.cor).ponto)} />
              {etapa.rotulo}
            </button>
          ))}
        </div>

        {emEdicao === null ? null : (
          <div className="flex flex-col gap-gutter-sm rounded-sm bg-surface-container-low p-gutter-sm">
            {apagando ? (
              <>
                <p className="font-body text-body-sm text-on-surface-variant">
                  Apagar <strong className="text-on-surface">{emEdicao.rotulo}</strong>. Para qual coluna vão os lotes
                  que estiverem nela?
                </p>
                <div className="flex items-end gap-gutter-xs">
                  <Field label="Levar os lotes para" className="flex-1">
                    {(props) => (
                      <select {...props} value={destino} onChange={(e) => setDestino(e.target.value)} className={SELECT}>
                        <option value="">Escolha a coluna</option>
                        {etapas
                          .filter((e) => e.id !== emEdicao.id)
                          .map((e) => (
                            <option key={e.id} value={e.id}>
                              {e.rotulo}
                            </option>
                          ))}
                      </select>
                    )}
                  </Field>
                  <Button
                    variant="secondary"
                    className="text-error hover:bg-error-container hover:text-on-error-container"
                    disabled={ocupado || destino === ""}
                    onClick={() => void executar(() => apagarEtapa(emEdicao.id, destino))}
                  >
                    Apagar coluna
                  </Button>
                  <Button variant="secondary" onClick={() => setApagando(false)}>
                    Cancelar
                  </Button>
                </div>
              </>
            ) : (
              <>
                <div className="flex items-end gap-gutter-xs">
                  <Field label={`Nome de "${emEdicao.rotulo}"`} className="flex-1">
                    {(props) => (
                      <Input
                        {...props}
                        value={rotulo}
                        maxLength={40}
                        autoFocus
                        onChange={(e) => setRotulo(e.target.value)}
                      />
                    )}
                  </Field>
                  <Button
                    disabled={ocupado || rotulo.trim() === ""}
                    onClick={() => void executar(() => renomearEtapa(emEdicao.id, rotulo))}
                  >
                    Salvar
                  </Button>
                  <Button variant="secondary" onClick={limpar}>
                    Cancelar
                  </Button>
                </div>

                {ehUltima ? (
                  <p className="font-body text-body-sm text-on-surface-variant">
                    Esta coluna encerra o lote e não se apaga. Sem ela, a anterior herdaria esse papel em silêncio e
                    tudo que já saiu da fábrica voltaria a poder atrasar.
                  </p>
                ) : etapas.length <= 2 ? (
                  <p className="font-body text-body-sm text-on-surface-variant">
                    O quadro precisa de pelo menos duas colunas: uma de trabalho e a que encerra.
                  </p>
                ) : podeExcluir ? (
                  <Button
                    variant="secondary"
                    className="mr-auto text-error hover:bg-error-container hover:text-on-error-container"
                    aria-label={`Excluir ${emEdicao.rotulo}`}
                    onClick={() => {
                      setErros([]);
                      setApagando(true);
                    }}
                  >
                    <Trash2 className="size-[16px]" aria-hidden />
                    Excluir coluna
                  </Button>
                ) : null}
              </>
            )}
          </div>
        )}

        <div className="flex flex-col gap-gutter-sm border-t border-outline-variant pt-gutter-md">
          <h3 className="font-headline text-title-sm">Nova coluna</h3>
          <div className="flex items-end gap-gutter-sm">
            <Field label="Nome" className="flex-1">
              {(props) => (
                <Input
                  {...props}
                  value={nova}
                  maxLength={40}
                  placeholder="Ex.: Piloto"
                  onChange={(e) => setNova(e.target.value)}
                />
              )}
            </Field>
            <Button
              disabled={ocupado || nova.trim() === ""}
              onClick={() =>
                void executar(
                  () => criarEtapa({ rotulo: nova, cor }),
                  () => {
                    setNova("");
                    setCor(CORES_ETAPA[0].id);
                  },
                )
              }
            >
              Criar coluna
            </Button>
          </div>

          <fieldset className="flex flex-col gap-gutter-xs">
            <legend className="font-body text-label-lg text-on-surface-variant">Cor</legend>
            {/* Paleta fechada e nao seletor de cor: cada uma ja tem par
                claro/noturno e ja passou em AA no portao de contraste. */}
            <div className="flex flex-wrap gap-gutter-xs">
              {CORES_ETAPA.map((c) => (
                <label
                  key={c.id}
                  className={cn(
                    PILULA,
                    "cursor-pointer",
                    c.pilula,
                    // O radio e sr-only, entao o anel do teclado tem de vir
                    // para a etiqueta, ou quem navega por Tab nao sabe onde
                    // esta. focus-within e nao focus-visible: o foco cai no
                    // input escondido, nao na etiqueta.
                    "ring-offset-surface-container-lowest focus-within:ring-2 focus-within:ring-on-surface focus-within:ring-offset-2",
                    cor === c.id && ESCOLHIDA,
                  )}
                >
                  <input
                    type="radio"
                    name="cor-da-coluna"
                    value={c.id}
                    checked={cor === c.id}
                    onChange={() => setCor(c.id)}
                    className="sr-only"
                  />
                  <span aria-hidden className={cn("size-2 rounded-full", c.ponto)} />
                  {c.nome}
                </label>
              ))}
            </div>
          </fieldset>
        </div>

        <Button variant="secondary" onClick={() => setAberto(false)}>
          Fechar
        </Button>
      </dialog>
    </>
  );
}
