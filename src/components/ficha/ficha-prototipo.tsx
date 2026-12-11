"use client";

import { useState, useTransition, type CSSProperties } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Plus, Save, X } from "lucide-react";
import { BotaoImprimir } from "@/components/ficha/botao-imprimir";
import { Croqui } from "@/components/ficha/croqui";
import { CampoArea, CampoData, CampoTexto, Faixa, GRADE_FIO } from "@/components/ficha/folha";
import { Button, estiloBotao } from "@/components/ui/button";
import {
  ABAS_FICHA,
  interpretarGrade,
  interpretarMetros,
  pendencias,
  TECIDOS_POR_FOLHA,
  tecidosEmFolhas,
  tecidoVazio,
  tituloAlteracao,
  type FichaTecnica,
} from "@/lib/ficha";
import { textoOuTraco } from "@/lib/format";
import { marcaPorNome } from "@/lib/marcas";
import { salvarFicha } from "@/lib/acoes-ficha";
import { limparRascunho, textosSemTecido, useRascunho } from "@/lib/rascunho";
import { cn } from "@/lib/utils";

export function FichaPrototipo({ chave, inicial }: { chave: string; inicial: FichaTecnica }) {
  const [rascunho, atualizar] = useRascunho(chave, inicial);
  const [impressas, setImpressas] = useState<string[]>(ABAS_FICHA.map((a) => a.id));
  const f = rascunho.ficha;
  const texto = (k: string) => rascunho.textos[k] ?? "";

  const mudar = <K extends keyof FichaTecnica>(campo: K, valor: FichaTecnica[K]) =>
    atualizar((a) => ({ ...a, ficha: { ...a.ficha, [campo]: valor } }));

  // Campo derivado: guarda o que foi digitado e o valor interpretado juntos.
  const mudarGrade = (v: string) =>
    atualizar((a) => ({
      ...a,
      textos: { ...a.textos, grade: v },
      ficha: { ...a.ficha, grade: interpretarGrade(v) },
    }));

  const mudarTecido = (i: number, campo: "nome" | "composicao", v: string) =>
    atualizar((a) => ({
      ...a,
      ficha: {
        ...a.ficha,
        tecidos: a.ficha.tecidos.map((t, j) => (j === i ? { ...t, [campo]: v } : t)),
      },
    }));

  const mudarMetros = (i: number, campo: "larguraM" | "consumoM", chaveTexto: string, v: string) =>
    atualizar((a) => ({
      ...a,
      textos: { ...a.textos, [chaveTexto]: v },
      ficha: {
        ...a.ficha,
        tecidos: a.ficha.tecidos.map((t, j) => (j === i ? { ...t, [campo]: interpretarMetros(v) } : t)),
      },
    }));

  const adicionarTecido = () =>
    atualizar((a) => ({
      ...a,
      ficha: { ...a.ficha, tecidos: [...a.ficha.tecidos, tecidoVazio()] },
    }));

  const removerTecido = (i: number) =>
    atualizar((a) => ({
      ...a,
      textos: textosSemTecido(a.textos, i, a.ficha.tecidos.length),
      ficha: { ...a.ficha, tecidos: a.ficha.tecidos.filter((_, j) => j !== i) },
    }));

  const faltando = pendencias(f);

  const router = useRouter();
  const [salvando, iniciarGravacao] = useTransition();
  const [erros, setErros] = useState<string[]>([]);
  // Instantaneo do que foi gravado, em vez de um booleano: assim o aviso de
  // "salva" some sozinho na primeira tecla, sem ninguem ter que apaga-lo.
  const [gravado, setGravado] = useState<string | null>(null);
  const salvo = gravado !== null && gravado === JSON.stringify(f);

  // "ficha:REF" e edicao e "rascunho:SLUG" e ficha nova. A referencia original
  // separa criar de atualizar, e deixa corrigir a propria referencia sem que
  // isso vire uma segunda ficha.
  const referenciaOriginal = chave.startsWith("ficha:") ? chave.slice("ficha:".length) : null;

  const salvar = () =>
    iniciarGravacao(async () => {
      const r = await salvarFicha(f, referenciaOriginal);
      setErros(r.ok ? [] : r.erros);
      setGravado(r.ok ? JSON.stringify(f) : null);
      if (r.ok && referenciaOriginal === null) {
        // O rascunho da marca sai antes de navegar, senao a proxima ficha
        // daquela marca abriria com esta dentro.
        limparRascunho(chave);
        router.push(`/ficha-tecnica/${r.referencia}`);
      }
    });
  // Marca desconhecida (ficha antiga, marca recem-criada) fica sem as duas
  // variaveis, e a faixa cai no token do tema pela queda do var().
  const daMarca = marcaPorNome(f.marca);
  const coresDaMarca = daMarca
    ? ({ "--faixa-marca": daMarca.faixa, "--tinta-faixa-marca": daMarca.tinta } as CSSProperties)
    : undefined;

  return (
    <article className="ficha flex flex-col gap-gutter-md print:gap-px">
      <div className="nao-imprime flex items-center justify-between gap-gutter-sm">
        {/* <button> dentro de <a> e HTML invalido: o link usa o estilo do botao. */}
        <Link href="/ficha-tecnica" className={estiloBotao({ variant: "secondary", size: "sm" })}>
          <ArrowLeft className="size-[18px]" aria-hidden />
          Voltar
        </Link>
        <span className="flex items-center gap-gutter-sm">
          <BotaoImprimir abas={ABAS_FICHA} selecionadas={impressas} aoMudar={setImpressas} />
          <Button size="sm" onClick={salvar} disabled={salvando || faltando.length > 0} carregando={salvando}>
            {salvando ? null : <Save className="size-[18px]" aria-hidden />}
            {salvando ? "Salvando…" : "Salvar"}
          </Button>
        </span>
      </div>

      <div
        style={coresDaMarca}
        className={cn("folha flex flex-col gap-gutter-md print:gap-px", !impressas.includes("prototipo") && "print:hidden")}
      >
        <Faixa nivel="h1" className="flex flex-col">
          <span className="font-marca text-headline-md print:text-title-md leading-tight">
            {textoOuTraco(daMarca?.nome ?? f.marca)}
          </span>
          <span className="nao-imprime font-body text-label-sm opacity-70">
            Ficha Protótipo · {textoOuTraco(f.descricao)} · {textoOuTraco(f.referencia)}
          </span>
        </Faixa>

        {faltando.length === 0 ? null : (
          <p
            role="status"
            className="nao-imprime rounded-md bg-secondary-container text-on-secondary-container px-gutter-md py-gutter-sm font-body text-body-md"
          >
            <strong className="font-semibold">Faltam {faltando.length} campo(s)</strong> para a ficha virar contrato:{" "}
            {faltando.join(", ")}. O rascunho fica neste navegador até você salvar.
          </p>
        )}

        {erros.length === 0 ? null : (
          <p
            role="alert"
            className="nao-imprime rounded-md bg-error-container text-on-error-container px-gutter-md py-gutter-sm font-body text-body-md"
          >
            <strong className="font-semibold">Não foi possível salvar.</strong> {erros.join(" ")}
          </p>
        )}

        {!salvo ? null : (
          <p
            role="status"
            className="nao-imprime rounded-md bg-secondary-container text-on-secondary-container px-gutter-md py-gutter-sm font-body text-body-md"
          >
            <strong className="font-semibold">Ficha salva.</strong>
            {f.croqui === null ? "" : " O croqui ainda não vai para o banco: ele continua só neste navegador."}
          </p>
        )}

        {/* print:grid-cols-4 porque os breakpoints medem o viewport, e a caixa de
            pagina do A4 e mais estreita que xl: sem a variante print a folha cai
            no layout mobile e a ficha estoura para varias paginas. */}
        <div
          className={cn(
            "grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 print:grid-cols-4",
            GRADE_FIO,
            "border border-outline-variant",
          )}
        >
          <CampoTexto rotulo="Referência" valor={f.referencia} aoMudar={(v) => mudar("referencia", v)} />
          <CampoTexto rotulo="Descrição" valor={f.descricao} aoMudar={(v) => mudar("descricao", v)} />
          <CampoTexto rotulo="Coleção" valor={f.colecao} aoMudar={(v) => mudar("colecao", v)} />
          <CampoData rotulo="Data de pilotagem" valor={f.dataPilotagem} aoMudar={(v) => mudar("dataPilotagem", v)} />

          <CampoTexto rotulo="Estilista" valor={f.estilista} aoMudar={(v) => mudar("estilista", v)} />
          <CampoTexto rotulo="Pilotista" valor={f.pilotista} aoMudar={(v) => mudar("pilotista", v)} />
          <CampoTexto rotulo="Time" valor={f.time} aoMudar={(v) => mudar("time", v)} />
          <CampoData rotulo="Data de prova" valor={f.dataProva} aoMudar={(v) => mudar("dataProva", v)} />

          <CampoTexto rotulo="Grade" valor={texto("grade")} placeholder="36/38/40" aoMudar={mudarGrade} />
          <CampoTexto rotulo="Categoria" valor={f.categoria} aoMudar={(v) => mudar("categoria", v)} />
          <CampoTexto rotulo="Tam. piloto" valor={f.tamanhoPiloto} aoMudar={(v) => mudar("tamanhoPiloto", v)} />
          <CampoTexto
            rotulo="Ticket de produção"
            valor={f.ticketProducao}
            aoMudar={(v) => mudar("ticketProducao", v)}
          />
        </div>

        {/* Na folha a coluna da esquerda e o quadro do croqui (20,9cm) e as
            Alteracoes ficam ao lado, com o que sobra da largura util do A4. */}
        <div className="croqui-linha grid grid-cols-1 lg:grid-cols-[1fr_minmax(14rem,18rem)] print:grid-cols-[1fr_18rem] gap-gutter-md print:gap-px items-start print:items-stretch print:flex-1 print:min-h-0">
          <section className="flex flex-col border border-outline-variant">
            <Faixa>Croqui</Faixa>
            <div className="flex-1 border-t border-outline-variant print:grid print:min-h-0">
              <Croqui
                croqui={f.croqui}
                marcacoes={f.marcacoes}
                aoTrocarImagem={(c) => mudar("croqui", c)}
                aoMudarMarcacoes={(m) => mudar("marcacoes", m)}
              />
            </div>
          </section>

          {/* Na folha as Alteracoes preenchem a altura do croqui em vez de
              ditá-la. O h-0 zera a altura que as 7 linhas do textarea pedem:
              sem ele sao elas que esticam a linha do grid, e encolher o croqui
              para a ficha caber na folha deixa de ter efeito. */}
          <aside className="flex flex-col gap-gutter-md print:gap-px print:h-full">
            {f.alteracoes.map((alteracao, i) => (
              <section key={i} className="border border-outline-variant flex flex-col print:flex-1 print:min-h-0">
                <Faixa nivel="h3">{tituloAlteracao(i)}</Faixa>
                <div className="border-t border-outline-variant print:flex print:flex-1 print:min-h-0 print:flex-col">
                  <CampoArea
                    rotulo={tituloAlteracao(i)}
                    className="print:h-0 print:min-h-0 print:flex-1 print:resize-none"
                    valor={alteracao.texto}
                    aoMudar={(v) =>
                      atualizar((a) => ({
                        ...a,
                        ficha: {
                          ...a.ficha,
                          alteracoes: a.ficha.alteracoes.map((alt, j) => (j === i ? { texto: v } : alt)),
                        },
                      }))
                    }
                  />
                </div>
              </section>
            ))}
          </aside>
        </div>

        {/* Uma secao de Base por folha: do terceiro tecido em diante a folha
            seguinte leva o resto, em vez de a ficha inteira encolher para
            caber tudo numa pagina so. */}
        {tecidosEmFolhas(f.tecidos).map((daFolha, nf, folhas) => (
          <section key={nf} className={cn("border border-outline-variant", nf > 0 && "print:break-before-page")}>
            <Faixa>{nf === 0 ? "Base" : `Base · folha ${nf + 1}`}</Faixa>
            <div
              className={cn(
                "grid grid-cols-1 lg:grid-cols-2 print:grid-cols-2",
                GRADE_FIO,
                "border-t border-outline-variant",
              )}
            >
              {daFolha.map((tecido, j) => {
                // O indice global: e por ele que o tecido e editado e removido.
                const i = nf * TECIDOS_POR_FOLHA + j;
                return (
                  // Na folha as duas colunas nao sao iguais: a esquerda leva nome e
                  // composicao por extenso, a direita leva largura e consumo, que sao
                  // numeros curtos. Com colunas iguais a composicao sai cortada no
                  // papel, e composicao cortada e defeito de contrato.
                  // shortcut: composicao acima de ~34 caracteres ainda corta, porque
                  // <input> nao quebra linha; se acontecer, renderizar os valores como
                  // texto na impressao em vez de input.
                  <div
                    key={i}
                    className={cn("relative grid grid-cols-1 sm:grid-cols-2 print:grid-cols-[3fr_2fr]", GRADE_FIO)}
                  >
                    <CampoTexto rotulo={`Tecido ${i + 1}`} valor={tecido.nome} aoMudar={(v) => mudarTecido(i, "nome", v)} />
                    <CampoTexto
                      rotulo="Largura"
                      valor={texto(`tecido${i}.largura`)}
                      placeholder="1,44"
                      inputMode="decimal"
                      unidade="em metros"
                      aoMudar={(v) => mudarMetros(i, "larguraM", `tecido${i}.largura`, v)}
                    />
                    <CampoTexto
                      rotulo="Composição"
                      valor={tecido.composicao}
                      placeholder="92% Poliéster 8% Elastano"
                      aoMudar={(v) => mudarTecido(i, "composicao", v)}
                    />
                    <CampoTexto
                      rotulo="Consumo"
                      valor={texto(`tecido${i}.consumo`)}
                      placeholder="0,30"
                      inputMode="decimal"
                      unidade="em metros"
                      aoMudar={(v) => mudarMetros(i, "consumoM", `tecido${i}.consumo`, v)}
                    />
                    {/* Tecido em branco por engano vira pendencia que nao fecha; por
                      isso todo tecido alem do primeiro tem como sair. */}
                    {i === 0 ? null : (
                      <Button
                        variant="icon"
                        size="icon"
                        className="nao-imprime absolute right-1 top-1 w-8 h-8"
                        onClick={() => removerTecido(i)}
                        aria-label={`Remover tecido ${i + 1}`}
                      >
                        <X className="size-[16px]" aria-hidden />
                      </Button>
                    )}
                  </div>
                );
              })}
            </div>
            {nf === folhas.length - 1 ? (
              <div className="nao-imprime border-t border-outline-variant bg-surface-container-low px-gutter-sm py-gutter-sm">
                <Button variant="secondary" size="sm" onClick={adicionarTecido}>
                  <Plus className="size-[18px]" aria-hidden />
                  Tecido
                </Button>
              </div>
            ) : null}
          </section>
        ))}
      </div>
    </article>
  );
}
