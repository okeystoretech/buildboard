"use client";

import { useRef, useState } from "react";
import { ImagePlus, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { enviarCroqui } from "@/lib/acoes-croqui";
import type { Aviamento } from "@/lib/ficha";
import { altDoArquivo, primeiraImagem } from "@/lib/imagem";
import { cn } from "@/lib/utils";

/**
 * A foto do aviamento numa celula da tabela: miniatura que abre a foto grande,
 * ou o botao de anexar. Sobe pelo mesmo envio do croqui, entao o arquivo mora
 * no mesmo cofre e o schema aceita o mesmo caminho.
 */
export function FotoAviamento({
  foto,
  rotulo,
  aoMudar,
}: {
  foto: Aviamento["foto"];
  rotulo: string;
  aoMudar: (foto: Aviamento["foto"]) => void;
}) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function receber(arquivo: File | null) {
    if (arquivo === null) {
      setErro("Só imagem entra aqui (PNG, JPG ou WEBP).");
      return;
    }
    setEnviando(true);
    setErro(null);
    try {
      const dados = new FormData();
      dados.append("croqui", arquivo);
      const r = await enviarCroqui(dados);
      if (!r.ok) setErro(r.erro);
      else aoMudar({ url: r.url, alt: altDoArquivo(arquivo.name, "foto do aviamento") });
    } catch {
      setErro("Não foi possível enviar a imagem para o servidor.");
    } finally {
      setEnviando(false);
    }
  }

  if (foto === null) {
    return (
      <label
        title={erro ?? `Anexar foto: ${rotulo}`}
        className={cn(
          "flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-sm text-on-surface-variant",
          "hover:bg-surface-container focus-within:outline focus-within:outline-2 focus-within:-outline-offset-2 focus-within:outline-primary",
          erro !== null && "text-error",
          enviando && "pointer-events-none opacity-50",
        )}
      >
        <ImagePlus className="size-[18px]" aria-hidden />
        <span className="sr-only">
          {enviando ? "Enviando a foto…" : `Anexar foto: ${rotulo}`}
          {erro === null ? "" : `. ${erro}`}
        </span>
        <input
          type="file"
          accept="image/*"
          className="sr-only"
          disabled={enviando}
          onChange={(e) => {
            void receber(primeiraImagem(e.target.files));
            e.target.value = "";
          }}
        />
      </label>
    );
  }

  return (
    <>
      <button
        type="button"
        title={`Ver foto: ${rotulo}`}
        onClick={() => dialogo.current?.showModal()}
        className="flex size-9 shrink-0 items-center justify-center rounded-sm hover:bg-surface-container focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={foto.url} alt={`Ver foto: ${rotulo}`} className="size-8 max-w-none rounded-sm bg-white object-contain" />
      </button>

      <dialog
        ref={dialogo}
        aria-label={`Foto: ${rotulo}`}
        // Clique no fundo fecha, como em toda foto ampliada.
        onClick={(e) => e.target === e.currentTarget && dialogo.current?.close()}
        className="nao-imprime m-auto max-h-[90dvh] w-[min(48rem,92vw)] rounded-lg bg-surface-container-lowest p-gutter-md text-on-surface backdrop:bg-inverse-surface/60 open:flex flex-col gap-gutter-sm"
      >
        <div className="flex items-center justify-between gap-gutter-sm">
          <h2 className="truncate font-body text-label-lg font-semibold">{rotulo}</h2>
          <span className="flex items-center gap-gutter-xs">
            {/* Lixeira com texto, e nao o X vermelho das linhas: ao lado do X de
                fechar, os dois se confundiam. */}
            <Button
              variant="ghost"
              size="sm"
              aria-label={`Remover a foto: ${rotulo}`}
              className="text-error"
              onClick={() => {
                dialogo.current?.close();
                aoMudar(null);
              }}
            >
              <Trash2 className="size-[18px]" aria-hidden />
              Remover foto
            </Button>
            <Button variant="ghost" size="icon" aria-label="Fechar" onClick={() => dialogo.current?.close()}>
              <X className="size-[18px]" aria-hidden />
            </Button>
          </span>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={foto.url} alt={foto.alt} className="min-h-0 w-full flex-1 bg-white object-contain" />
      </dialog>
    </>
  );
}
