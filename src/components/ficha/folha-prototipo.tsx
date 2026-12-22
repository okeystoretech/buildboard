"use client";

import { Plus, X } from "lucide-react";
import { Croqui } from "@/components/ficha/croqui";
import {
  CabecalhoFolha,
  CampoArea,
  CampoData,
  CampoTexto,
  Faixa,
  GRADE_FIO,
} from "@/components/ficha/folha";
import { Button } from "@/components/ui/button";
import {
  interpretarGrade,
  interpretarDecimal,
  TECIDOS_POR_FOLHA,
  emFolhas,
  tecidoVazio,
  tituloAlteracao,
  type FichaTecnica,
} from "@/lib/ficha";
import { marcaPorNome } from "@/lib/marcas";
import { textosSemTecido, type Rascunho } from "@/lib/rascunho";
import { cn } from "@/lib/utils";

// Aba 1 da planilha: a ficha de prototipo. Mora em arquivo proprio desde que a
// ficha ganhou abas — o shell cuida do que e comum as oito, cada folha cuida
// dos seus campos.
export function FolhaPrototipo({
  rascunho,
  atualizar,
}: {
  rascunho: Rascunho;
  atualizar: (muda: (atual: Rascunho) => Rascunho) => void;
}) {
  const f = rascunho.ficha;
  const texto = (k: string) => rascunho.textos[k] ?? "";
  const semAlteracoes = f.alteracoes.every((a) => a.texto.trim() === "");

  const mudar = <K extends keyof FichaTecnica>(
    campo: K,
    valor: FichaTecnica[K],
  ) => atualizar((a) => ({ ...a, ficha: { ...a.ficha, [campo]: valor } }));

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
        tecidos: a.ficha.tecidos.map((t, j) =>
          j === i ? { ...t, [campo]: v } : t,
        ),
      },
    }));

  const mudarMetros = (
    i: number,
    campo: "larguraM" | "consumoM",
    chaveTexto: string,
    v: string,
  ) =>
    atualizar((a) => ({
      ...a,
      textos: { ...a.textos, [chaveTexto]: v },
      ficha: {
        ...a.ficha,
        tecidos: a.ficha.tecidos.map((t, j) =>
          j === i ? { ...t, [campo]: interpretarDecimal(v) } : t,
        ),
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

  const daMarca = marcaPorNome(f.marca);

  return (
    <>
      <CabecalhoFolha
        marca={daMarca?.nome ?? f.marca}
        aba="Ficha de Protótipo"
        descricao={f.descricao}
        referencia={f.referencia}
      />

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

        <CampoTexto rotulo="Grade" valor={texto("grade")} placeholder="Ex.: 36/38/40" aoMudar={mudarGrade} />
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
      <div
        className={cn(
          "croqui-linha grid grid-cols-1 lg:grid-cols-[1fr_minmax(14rem,18rem)] print:grid-cols-[1fr_18rem] gap-gutter-md print:gap-px items-start print:items-stretch print:flex-1 print:min-h-0",
          // Sem nenhuma Alteracao escrita a coluna delas sairia em branco: o
          // Croqui toma a linha inteira, e o teto de altura de croqui-prova
          // impede que a Base caia na pagina 2.
          semAlteracoes && "print:grid-cols-1",
        )}
      >
        <section className={cn("flex flex-col border border-outline-variant", semAlteracoes && "croqui-prova")}>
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
        <aside className={cn("flex flex-col gap-gutter-md print:gap-px print:h-full", semAlteracoes && "print:hidden")}>
          {f.alteracoes.map((alteracao, i) => (
            <section
              key={i}
              className={cn(
                "border border-outline-variant flex flex-col print:flex-1 print:min-h-0",
                // Alteracao em branco e so a faixa do titulo sobre um quadro
                // vazio. As que sobram esticam e ficam com a altura do croqui.
                // Na tela ficam as tres: e nelas que a prova e anotada.
                alteracao.texto.trim() === "" && "print:hidden",
              )}
            >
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
      {emFolhas(f.tecidos).map((daFolha, nf, folhas) => (
        <section key={nf} className={cn("border border-outline-variant", nf > 0 && "print:break-before-page")}>
          <Faixa>{nf === 0 ? "Base" : `Base · folha ${nf + 1}`}</Faixa>
          {/* Duas colunas so quando ha dois tecidos na folha. Com um, a celula
              vazia da grade mostra o fundo do container — que e cinza, porque
              e dele que saem os fios de 1px — e sai um bloco cinza de meia
              folha. Acontecia em toda ficha nova, que nasce com um tecido. */}
          <div
            className={cn(
              "grid grid-cols-1",
              daFolha.length > 1 && "lg:grid-cols-2 print:grid-cols-2",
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
                // O que nao cabe na celula tambem nao se perde: no papel o
                // CampoTexto desenha o valor como texto, que quebra linha, e
                // nao como <input>, que nunca quebrou. Medido na largura da
                // folha: a celula da composicao tem 206px uteis a 7,5pt, o
                // que da ~42 caracteres por linha — acima disso ela desce
                // para a segunda em vez de sumir pela borda.
                <div
                  key={i}
                  className={cn("relative grid grid-cols-1 sm:grid-cols-2 print:grid-cols-[3fr_2fr]", GRADE_FIO)}
                >
                  <CampoTexto rotulo={`Tecido ${i + 1}`} valor={tecido.nome} aoMudar={(v) => mudarTecido(i, "nome", v)} />
                  <CampoTexto
                    rotulo="Largura"
                    valor={texto(`tecido${i}.largura`)}
                    placeholder="Ex.: 1,44"
                    inputMode="decimal"
                    unidade="em metros"
                    aoMudar={(v) => mudarMetros(i, "larguraM", `tecido${i}.largura`, v)}
                  />
                  <CampoTexto
                    rotulo="Composição"
                    valor={tecido.composicao}
                    placeholder="Ex.: 92% poliéster 8% elastano"
                    aoMudar={(v) => mudarTecido(i, "composicao", v)}
                  />
                  <CampoTexto
                    rotulo="Consumo"
                    valor={texto(`tecido${i}.consumo`)}
                    placeholder="Ex.: 0,30"
                    inputMode="decimal"
                    unidade="em metros"
                    aoMudar={(v) => mudarMetros(i, "consumoM", `tecido${i}.consumo`, v)}
                  />
                  {/* Tecido em branco por engano vira pendencia que nao fecha; por
                    isso todo tecido alem do primeiro tem como sair. */}
                  {i === 0 ? null : (
                    <Button
                      variant="danger"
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
    </>
  );
}
