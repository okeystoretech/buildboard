"use client";

import {
  useId,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import { cn } from "@/lib/utils";

type FieldProps = {
  label: string;
  erro?: string;
  ajuda?: string;
  obrigatorio?: boolean;
  className?: string;
  children?: (props: { id: string; "aria-describedby"?: string; "aria-invalid"?: true }) => ReactNode;
};

// Rotulo acima, sempre: placeholder nao substitui rotulo. Erro e sempre texto,
// nunca so a borda vermelha.
export function Field({ label, erro, ajuda, obrigatorio, className, children }: FieldProps) {
  const id = useId();
  const idAjuda = ajuda ? `${id}-ajuda` : undefined;
  const idErro = erro ? `${id}-erro` : undefined;
  const describedBy = [idErro, idAjuda].filter(Boolean).join(" ") || undefined;

  return (
    <div className={cn("flex flex-col gap-gutter-xs", className)}>
      <label htmlFor={id} className="font-body text-label-sm text-on-surface-variant">
        {label}
        {obrigatorio ? (
          <span className="text-error" aria-hidden>
            {" *"}
          </span>
        ) : null}
      </label>
      {children?.({ id, "aria-describedby": describedBy, "aria-invalid": erro ? true : undefined })}
      {erro ? (
        <p id={idErro} role="alert" className="font-body text-body-sm text-error">
          {erro}
        </p>
      ) : null}
      {ajuda ? (
        <p id={idAjuda} className="font-body text-body-sm text-on-surface-variant">
          {ajuda}
        </p>
      ) : null}
    </div>
  );
}

/**
 * A moldura de todo campo que se digita ou se escolhe, num lugar so.
 *
 * Era esta mesma string copiada em `botao-nova-ordem`, `botao-colunas` e
 * `dialogo-pasta`, cada copia livre para divergir na proxima mexida de tema —
 * e campo com borda de outra cor na mesma tela parece campo de outro tipo.
 * Exportada como classe e nao como componente so, no mesmo espirito de
 * `estiloBotao`: ha <textarea> no meio da folha que nao quer o componente.
 */
export const estiloCampo =
  "bg-surface-container-lowest text-on-surface border border-outline-variant rounded-sm px-3 py-2 min-h-touch font-body text-body-md transition-colors duration-state-change ease-state-change placeholder:text-on-surface-variant/70 aria-invalid:border-error focus-visible:border-primary disabled:bg-surface-container disabled:text-on-surface-variant";

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={cn(estiloCampo, className)} />;
}

export function Select({ className, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={cn(estiloCampo, className)} />;
}

export function Textarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  // min-h-touch e altura de um clique, nao de um paragrafo: quem escreve
  // observacao de lote precisa ver o que escreveu sem rolar o campo.
  return <textarea {...props} className={cn(estiloCampo, "min-h-28 leading-relaxed", className)} />;
}
