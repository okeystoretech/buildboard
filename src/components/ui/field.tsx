"use client";

import { useId, type InputHTMLAttributes, type ReactNode } from "react";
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

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...props}
      className={cn(
        "bg-surface-container-lowest text-on-surface border border-outline-variant rounded-sm px-3 py-2 min-h-touch font-body text-body-md transition-colors duration-state-change ease-state-change",
        "placeholder:text-on-surface-variant/70 aria-invalid:border-error focus-visible:border-primary",
        "disabled:bg-surface-container disabled:text-on-surface-variant",
        className,
      )}
    />
  );
}
