"use client";

import { useEffect, useRef, useState, type ComponentType } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { MARCAS, marcaPorNome, type Marca } from "@/lib/marcas";

// O mesmo formulario cria e edita a pasta: sao os mesmos tres campos com as
// mesmas regras, e duas copias acabariam divergindo na validacao.
export type DadosPasta = { nome: string; marca: string; ano: number };
type Resposta = { ok: true } | { ok: false; erros: string[] };

// Tres anos em volta do escolhido: colecao nasce no ano ou no seguinte, e
// lista de cinquenta anos num <select> e so rolagem.
const anos = (atual: number): number[] => [atual - 1, atual, atual + 1];

export function DialogoPasta({
  rotulo,
  icone: Icone,
  variant,
  size,
  titulo,
  descricao,
  confirmar,
  inicial,
  aoConfirmar,
}: {
  rotulo: string;
  icone: ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  variant?: "primary" | "secondary" | "ghost" | "icon";
  size?: "sm" | "md" | "icon";
  titulo: string;
  descricao: string;
  confirmar: string;
  // null e pasta nova: o ano sai do relogio de quem abre o dialogo. Lido no
  // corpo do componente ele entraria no prerender (cacheComponents) e a pagina
  // sairia com o ano do build para sempre.
  inicial: DadosPasta | null;
  aoConfirmar: (dados: DadosPasta) => Promise<Resposta>;
}) {
  const [aberto, setAberto] = useState(false);
  const [marca, setMarca] = useState<Marca>(() => (inicial && marcaPorNome(inicial.marca)) || MARCAS[0]);
  const [ano, setAno] = useState<number | null>(inicial?.ano ?? null);
  const [nome, setNome] = useState(inicial?.nome ?? "");
  const [erros, setErros] = useState<string[]>([]);
  const [ocupado, setOcupado] = useState(false);
  const dialogo = useRef<HTMLDialogElement>(null);

  // Mesmo <dialog> nativo da gaveta do shell: Esc, prisao de foco e inert do
  // fundo vem do navegador.
  useEffect(() => {
    const el = dialogo.current;
    if (!el) return;
    if (aberto && !el.open) el.showModal();
    if (!aberto && el.open) el.close();
  }, [aberto]);

  const abrir = () => {
    // Reabrir volta ao que esta gravado: o que foi digitado e abandonado numa
    // abertura anterior nao pode reaparecer como se fosse o valor da pasta.
    setMarca((inicial && marcaPorNome(inicial.marca)) || MARCAS[0]);
    setAno(inicial?.ano ?? new Date().getFullYear());
    setNome(inicial?.nome ?? "");
    setErros([]);
    setAberto(true);
  };

  const confirmarAgora = async () => {
    if (ano === null) return;
    setOcupado(true);
    const r = await aoConfirmar({ nome, marca: marca.nome, ano });
    setOcupado(false);
    if (!r.ok) {
      setErros(r.erros);
      return;
    }
    setAberto(false);
  };

  const idTitulo = `dialogo-pasta-${titulo.replace(/\s+/g, "-").toLowerCase()}`;

  return (
    <>
      <Button onClick={abrir} variant={variant} size={size} aria-label={size === "icon" ? rotulo : undefined}>
        <Icone className={size === "icon" ? "size-[18px]" : "size-5"} aria-hidden />
        {size === "icon" ? null : rotulo}
      </Button>

      <dialog
        ref={dialogo}
        onClose={() => setAberto(false)}
        aria-labelledby={idTitulo}
        className="m-auto w-full max-w-md rounded-lg bg-surface-container-lowest text-on-surface p-gutter-lg backdrop:bg-inverse-surface/40 open:flex flex-col gap-gutter-md"
      >
        <h2 id={idTitulo} className="font-headline text-headline-md">
          {titulo}
        </h2>
        <p className="font-body text-body-md text-on-surface-variant">{descricao}</p>

        <fieldset className="flex flex-col gap-gutter-xs">
          <legend className="font-body text-label-sm text-on-surface-variant mb-gutter-xs">Marca</legend>
          {MARCAS.map((m) => (
            <label
              key={m.slug}
              className="flex items-center gap-gutter-sm px-gutter-sm py-2 min-h-touch rounded-md border border-outline-variant cursor-pointer hover:bg-surface-container-low transition-colors duration-state-change has-[:checked]:border-primary has-[:checked]:bg-secondary-container has-[:checked]:text-on-secondary-container"
            >
              <input
                type="radio"
                name={`${idTitulo}-marca`}
                value={m.slug}
                checked={marca.slug === m.slug}
                onChange={() => setMarca(m)}
                className="size-4 accent-primary"
              />
              <span
                aria-hidden
                className="h-4 w-1.5 rounded-full"
                style={{ backgroundColor: m.faixa }}
              />
              <span className="font-body text-label-lg">{m.nome}</span>
            </label>
          ))}
        </fieldset>

        {ano === null ? null : (
          <Field label="Ano">
            {(props) => (
              <select
                {...props}
                value={ano}
                onChange={(e) => setAno(Number(e.target.value))}
                className="bg-surface-container-lowest text-on-surface border border-outline-variant rounded-sm px-3 py-2 min-h-touch font-body text-body-md"
              >
                {anos(inicial?.ano ?? ano).map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
            )}
          </Field>
        )}

        <Field label="Nome da pasta" obrigatorio ajuda="Como a equipe chama a coleção: “1º Dezembro”, “Verão”.">
          {(props) => (
            <Input
              {...props}
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              placeholder="1º Dezembro"
              autoComplete="off"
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
          <Button variant="secondary" onClick={() => setAberto(false)}>
            Cancelar
          </Button>
          <Button onClick={confirmarAgora} disabled={nome.trim() === "" || ocupado} carregando={ocupado}>
            {confirmar}
          </Button>
        </div>
      </dialog>
    </>
  );
}
