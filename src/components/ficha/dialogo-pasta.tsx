"use client";

import { useEffect, useRef, useState, type ComponentType } from "react";
import { Trash2 } from "lucide-react";
import { useSessao } from "@/components/shell/contexto-sessao";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { Paleta } from "@/components/ordens/paleta";
import { MARCAS, corDaMarca, marcaPorNome, type Marca } from "@/lib/marcas";
import { coresDaFaixa } from "@/lib/pastas";

// O mesmo formulario cria e edita a pasta: sao os mesmos campos com as mesmas
// regras, e duas copias acabariam divergindo na validacao. `cor` "" e a cor
// da marca.
export type DadosPasta = { nome: string; marca: string; ano: number; cor: string };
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
  aoExcluir,
  fichas = 0,
}: {
  rotulo: string;
  icone: ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  variant?: "primary" | "secondary" | "ghost" | "icon" | "adicionar";
  size?: "sm" | "md" | "icon";
  titulo: string;
  descricao: string;
  confirmar: string;
  // null e pasta nova: o ano sai do relogio de quem abre o dialogo. Lido no
  // corpo do componente ele entraria no prerender (cacheComponents) e a pagina
  // sairia com o ano do build para sempre.
  inicial: DadosPasta | null;
  aoConfirmar: (dados: DadosPasta) => Promise<Resposta>;
  // So a edicao exclui: pasta que ainda nao existe nao tem o que apagar. A
  // senha de um administrador vem junto, como em toda exclusao do sistema.
  aoExcluir?: (senha: string) => Promise<Resposta>;
  fichas?: number;
}) {
  const { podeExcluir } = useSessao();
  const [aberto, setAberto] = useState(false);
  const [marca, setMarca] = useState<Marca>(() => (inicial && marcaPorNome(inicial.marca)) || MARCAS[0]);
  const [ano, setAno] = useState<number | null>(inicial?.ano ?? null);
  const [nome, setNome] = useState(inicial?.nome ?? "");
  const [cor, setCor] = useState(inicial?.cor ?? "");
  const [erros, setErros] = useState<string[]>([]);
  const [ocupado, setOcupado] = useState(false);
  // O passo de apagar mora no mesmo <dialog>: abrir um segundo por cima do
  // primeiro empilharia duas prisoes de foco, e o Esc fecharia os dois.
  const [excluindo, setExcluindo] = useState(false);
  const [senha, setSenha] = useState("");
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
    setCor(inicial?.cor ?? "");
    setErros([]);
    setExcluindo(false);
    setSenha("");
    setAberto(true);
  };

  const confirmarAgora = async () => {
    if (ano === null) return;
    setOcupado(true);
    const r = await aoConfirmar({ nome, marca: marca.nome, ano, cor });
    setOcupado(false);
    if (!r.ok) {
      setErros(r.erros);
      return;
    }
    setAberto(false);
  };

  const excluirAgora = async () => {
    if (aoExcluir === undefined) return;
    setOcupado(true);
    const r = await aoExcluir(senha);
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
        <Icone className={size === "icon" ? "size-[18px]" : variant === "adicionar" ? "size-4" : "size-5"} aria-hidden />
        {size === "icon" ? null : rotulo}
      </Button>

      <dialog
        ref={dialogo}
        onClose={() => setAberto(false)}
        aria-labelledby={idTitulo}
        className="m-auto w-full max-w-md rounded-lg bg-surface-container-lowest text-on-surface p-gutter-lg backdrop:bg-inverse-surface/40 open:flex flex-col gap-gutter-md"
      >
        <h2 id={idTitulo} className="font-headline text-headline-md">
          {excluindo ? "Excluir pasta" : titulo}
        </h2>
        <p className="font-body text-body-md text-on-surface-variant">
          {excluindo
            ? fichas === 0
              ? `“${inicial?.nome ?? ""}” está vazia: não leva ficha nenhuma junto. Não há como desfazer.`
              : `Apagar “${inicial?.nome ?? ""}” apaga junto ${fichas === 1 ? "a referência" : `as ${fichas} referências`} dentro dela, com croqui, medidas e sequência. Não há como desfazer.`
            : descricao}
        </p>

        {!excluindo ? null : (
          <Field label="Senha de um administrador" obrigatorio ajuda="Toda exclusão do sistema pede a senha de quem administra.">
            {(props) => (
              <Input
                {...props}
                type="password"
                value={senha}
                onChange={(e) => setSenha(e.target.value)}
                // new-password, nao current-password: nao e um login, e e o
                // que impede o Chrome de oferecer a senha salva aqui.
                autoComplete="new-password"
              />
            )}
          </Field>
        )}

        {excluindo ? null : (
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
                style={{ backgroundColor: corDaMarca(m).faixa }}
              />
              <span className="font-body text-label-lg">{m.nome}</span>
            </label>
          ))}
        </fieldset>
        )}

        {excluindo ? null : (
          // A cor da pasta (23/12/2026): a mesma Paleta das colunas e tags, com
          // o "+" para um hex. Ela pinta as faixas da ficha no papel e a capa
          // da pasta. Sem escolha, vale a cor da marca.
          <div className="flex flex-col gap-gutter-xs">
            <Paleta nome={`${idTitulo}-cor`} valor={cor} aoEscolher={setCor} />
            <div className="flex flex-wrap items-center gap-gutter-sm">
              {/* A previa e a propria faixa da ficha, com a tinta que vai junto. */}
              <span
                className="rounded-sm border border-outline-variant px-gutter-sm py-1 font-headline text-label-lg"
                style={(() => {
                  const c = coresDaFaixa(cor, marca);
                  return c === null ? undefined : { backgroundColor: c.faixa, color: c.tinta };
                })()}
              >
                Faixa da ficha
              </span>
              <span className="font-body text-label-sm text-on-surface-variant">
                {cor === "" ? "Na cor da marca." : "Na cor escolhida para esta pasta."}
              </span>
              {cor === "" ? null : (
                <Button variant="ghost" size="sm" onClick={() => setCor("")}>
                  Usar a cor da marca
                </Button>
              )}
            </div>
          </div>
        )}

        {excluindo || ano === null ? null : (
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

        {excluindo ? null : (
          <Field label="Nome da pasta" obrigatorio ajuda="Como a equipe chama a coleção: “1º Dezembro”, “Verão”.">
            {(props) => (
              <Input
                {...props}
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                placeholder="Ex.: 1º Dezembro"
                autoComplete="off"
              />
            )}
          </Field>
        )}

        {erros.length === 0 ? null : (
          <p
            role="alert"
            className="rounded-md bg-error-container text-on-error-container px-gutter-md py-gutter-sm font-body text-body-md"
          >
            {erros.join(" ")}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-end gap-gutter-sm">
          {/* podeExcluir: esconder o botao e cortesia, e quem manda e a acao
              no servidor — mas oferecer o que vai ser recusado e pior que
              nao oferecer. */}
          {excluindo || aoExcluir === undefined || !podeExcluir ? null : (
            <Button
              variant="secondary"
              onClick={() => {
                setErros([]);
                setSenha("");
                setExcluindo(true);
              }}
              className="mr-auto text-error hover:bg-error-container hover:text-on-error-container"
            >
              <Trash2 className="size-[18px]" aria-hidden />
              Excluir pasta
            </Button>
          )}
          <Button
            variant="secondary"
            onClick={() => (excluindo ? setExcluindo(false) : setAberto(false))}
            disabled={ocupado}
          >
            {excluindo ? "Voltar" : "Cancelar"}
          </Button>
          {excluindo ? (
            <Button onClick={excluirAgora} disabled={senha === "" || ocupado} carregando={ocupado}>
              Excluir definitivamente
            </Button>
          ) : (
            <Button onClick={confirmarAgora} disabled={nome.trim() === "" || ocupado} carregando={ocupado}>
              {confirmar}
            </Button>
          )}
        </div>
      </dialog>
    </>
  );
}
