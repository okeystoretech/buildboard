"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Settings, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { marcaPorNome } from "@/lib/marcas";
import type { ResumoPasta } from "@/lib/pasta-db";
import { coresDaFaixa } from "@/lib/pastas";
import { apagarFicha, moverFichaDePasta } from "@/lib/acoes-ficha";
import { useSenhaDeAdmin } from "@/components/shell/contexto-senha-admin";
import { useSessao } from "@/components/shell/contexto-sessao";

// A marca de uma referencia muda movendo a ficha de pasta: a marca e da pasta,
// e dois valores para a mesma coisa acabariam discordando. Por isso o menu
// mostra pastas agrupadas por marca, e nao uma lista de marcas.
export function MenuFicha({
  referencia,
  descricao,
  pastaAtual,
  pastas,
}: {
  referencia: string;
  descricao: string;
  pastaAtual: string;
  pastas: readonly ResumoPasta[];
}) {
  const pedirSenha = useSenhaDeAdmin();
  const { podeExcluir } = useSessao();
  const [aberto, setAberto] = useState(false);
  const [destino, setDestino] = useState<string | null>(null);
  const [confirmando, setConfirmando] = useState(false);
  const [erros, setErros] = useState<string[]>([]);
  const [ocupado, setOcupado] = useState(false);
  const dialogo = useRef<HTMLDialogElement>(null);
  const router = useRouter();

  useEffect(() => {
    const el = dialogo.current;
    if (!el) return;
    if (aberto && !el.open) el.showModal();
    if (!aberto && el.open) el.close();
  }, [aberto]);

  const fechar = () => {
    setAberto(false);
    setConfirmando(false);
    setDestino(null);
    setErros([]);
  };

  const mover = async () => {
    if (destino === null) return;
    setOcupado(true);
    const r = await moverFichaDePasta(referencia, destino);
    setOcupado(false);
    if (!r.ok) {
      setErros(r.erros);
      return;
    }
    fechar();
    router.refresh();
  };

  const excluir = async () => {
    setOcupado(true);
    const r = await pedirSenha({
      descricao: `A ficha ${referencia} sai do sistema, com croqui, medidas e sequência.`,
      executar: (senha) => apagarFicha(referencia, senha),
    });
    setOcupado(false);
    if (r === null) return;
    if (!r.ok) {
      setErros(r.erros);
      return;
    }
    fechar();
    router.refresh();
  };

  const outras = pastas.filter((p) => p.id !== pastaAtual);

  return (
    <>
      {/* Fora do <Link> do card, nao dentro: botao dentro de link e HTML
          invalido e o clique viraria navegacao. */}
      <Button
        // No pe do card, ao lado do nome: em cima ele cobria o croqui.
        variant="ghost"
        size="pagina"
        className="absolute bottom-1.5 right-1.5 z-10 !text-on-surface-variant hover:!text-on-surface"
        aria-label={`Configurações da referência ${referencia}`}
        onClick={() => setAberto(true)}
      >
        <Settings className="size-[18px]" aria-hidden />
      </Button>

      <dialog
        ref={dialogo}
        onClose={fechar}
        aria-labelledby={`titulo-menu-${referencia}`}
        className="m-auto w-full max-w-md rounded-lg bg-surface-container-lowest text-on-surface p-gutter-lg backdrop:bg-inverse-surface/40 open:flex flex-col gap-gutter-md"
      >
        <h2 id={`titulo-menu-${referencia}`} className="font-headline text-headline-md">
          {descricao || referencia}
        </h2>
        <p className="font-mono text-mono-sm text-on-surface-variant">{referencia}</p>

        <fieldset className="flex flex-col gap-gutter-xs max-h-64 overflow-y-auto">
          <legend className="font-body text-label-sm text-on-surface-variant mb-gutter-xs">
            Mover para outra pasta — é assim que a marca da referência muda
          </legend>
          {outras.length === 0 ? (
            <p className="font-body text-body-sm text-on-surface-variant">
              Não há outra pasta. Crie a pasta da outra marca na página inicial.
            </p>
          ) : (
            outras.map((p) => {
              const cor = coresDaFaixa(p.cor, marcaPorNome(p.marca));
              return (
                <label
                  key={p.id}
                  className="flex items-center gap-gutter-sm px-gutter-sm py-2 min-h-touch rounded-md border border-outline-variant cursor-pointer hover:bg-surface-container-low transition-colors duration-state-change has-[:checked]:border-primary has-[:checked]:bg-secondary-container has-[:checked]:text-on-secondary-container"
                >
                  <input
                    type="radio"
                    name={`destino-${referencia}`}
                    value={p.id}
                    checked={destino === p.id}
                    onChange={() => setDestino(p.id)}
                    className="size-4 accent-primary"
                  />
                  <span
                    aria-hidden
                    className="h-4 w-1.5 rounded-full bg-surface-container-high"
                    style={cor ? { backgroundColor: cor.faixa } : undefined}
                  />
                  <span className="font-body text-label-lg">
                    {p.marca} · {p.nome} · {p.ano}
                  </span>
                </label>
              );
            })
          )}
        </fieldset>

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
            Fechar
          </Button>
          <Button onClick={mover} disabled={destino === null || ocupado} carregando={ocupado && destino !== null}>
            Mover
          </Button>
        </div>

        {/* Exclusao em dois passos, e separada do resto: ela leva a ficha
            inteira — tecidos, medidas, passos — e nao tem desfazer. Quem nao
            exclui nem ve esta parte: mover de pasta, que e o resto do menu,
            todo mundo faz. */}
        {!podeExcluir ? null : (
        <div className="flex flex-col gap-gutter-sm border-t border-outline-variant pt-gutter-md">
          {confirmando ? (
            <>
              <p role="alert" className="font-body text-body-md text-on-surface">
                <strong className="font-semibold">Excluir {referencia} para sempre?</strong> Vão com ela os tecidos, as
                medidas, o molde e os passos. Não há como desfazer.
              </p>
              <div className="flex justify-end gap-gutter-sm">
                <Button variant="secondary" onClick={() => setConfirmando(false)}>
                  Não excluir
                </Button>
                <Button
                  onClick={excluir}
                  carregando={ocupado}
                  className="bg-error text-on-error hover:bg-error-container hover:text-on-error-container"
                >
                  <Trash2 className="size-[18px]" aria-hidden />
                  Confirmar exclusão
                </Button>
              </div>
            </>
          ) : (
            <Button variant="ghost" size="sm" className="self-end text-error" onClick={() => setConfirmando(true)}>
              <Trash2 className="size-[18px]" aria-hidden />
              Excluir referência
            </Button>
          )}
        </div>
        )}
      </dialog>
    </>
  );
}
