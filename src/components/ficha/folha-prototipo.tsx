"use client";

import { Plus } from "lucide-react";
import { ParDeCroquis } from "@/components/ficha/croqui";
import { FormularioPrototipo } from "@/components/ficha/formulario-prototipo";
import { BotaoRemover, CabecalhoFolha, CampoArea, CampoData, CampoLido, CampoTexto, Faixa, GRADE_FIO } from "@/components/ficha/folha";
import { formatarData } from "@/lib/format";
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

// As funcoes que editam a Protótipo, num lugar so: o formulario da tela e a
// folha do papel escrevem o mesmo rascunho por elas, e nao podem divergir.
export function edicaoDoPrototipo(
  rascunho: Rascunho,
  atualizar: (muda: (atual: Rascunho) => Rascunho) => void,
) {
  const f = rascunho.ficha;
  const texto = (k: string) => rascunho.textos[k] ?? "";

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

  const mudarAlteracao = (i: number, v: string) =>
    atualizar((a) => ({
      ...a,
      ficha: {
        ...a.ficha,
        alteracoes: a.ficha.alteracoes.map((alt, j) => (j === i ? { texto: v } : alt)),
      },
    }));

  return { f, texto, mudar, mudarGrade, mudarTecido, mudarMetros, adicionarTecido, removerTecido, mudarAlteracao };
}

export type EdicaoPrototipo = ReturnType<typeof edicaoDoPrototipo>;

// Aba 1 da planilha: a ficha de prototipo. Mora em arquivo proprio desde que a
// ficha ganhou abas — o shell cuida do que e comum as oito, cada folha cuida
// dos seus campos.
export function FolhaPrototipo({
  rascunho,
  atualizar,
  referenciaGravada,
}: {
  rascunho: Rascunho;
  atualizar: (muda: (atual: Rascunho) => Rascunho) => void;
  referenciaGravada: string | null;
}) {
  const edicao = edicaoDoPrototipo(rascunho, atualizar);
  const { f, texto, mudar, mudarGrade, mudarTecido, mudarMetros, adicionarTecido, removerTecido, mudarAlteracao } = edicao;

  const daMarca = marcaPorNome(f.marca);

  return (
    <>
      <FormularioPrototipo edicao={edicao} marca={daMarca?.nome ?? f.marca} referenciaGravada={referenciaGravada} />

      {/* NO PAPEL, a folha de sempre: o layout de impressao nao mudou. */}
      <div className="hidden print:contents">
        <CabecalhoFolha marca={daMarca?.nome ?? f.marca} />

        {/* papel:grid-cols-4 porque os breakpoints medem o viewport, e a caixa de
            pagina do A4 e mais estreita que xl: sem a variante print a folha cai
            no layout mobile e a ficha estoura para varias paginas. */}
        <div
          className={cn(
            "grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 papel:grid-cols-4",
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
          {/* A liberacao no papel, depois dos campos de sempre: so leitura. */}
          <CampoLido rotulo="Data de liberação" valor={f.dataLiberacao === null ? "" : formatarData(f.dataLiberacao)} />
          <CampoLido rotulo="Qtd. de provas" valor={String(f.quantidadeProvas)} />
          <CampoLido rotulo="Qtd. de repilotagens" valor={String(f.quantidadeRepilotagens)} className="md:col-span-2 papel:col-span-2" />
        </div>

        {/* Na folha a coluna da esquerda e o quadro do croqui (20,9cm) e as
            Alteracoes ficam ao lado, com o que sobra da largura util do A4. */}
        <div className="croqui-linha grid grid-cols-1 lg:grid-cols-[1fr_minmax(14rem,18rem)] papel:grid-cols-[1fr_18rem] gap-gutter-md papel:gap-px items-start papel:items-stretch papel:flex-1 papel:min-h-0">
          <section className="flex flex-col border border-outline-variant">
            <Faixa>Croqui</Faixa>
            <div className="flex-1 border-t border-outline-variant papel:grid papel:min-h-0">
              {/* Frente e Costas, cada uma na sua caixa em pe e na mesma
                  proporcao da tela: a marcacao, gravada em % da caixa, cai no
                  mesmo ponto. Lado a lado ocupam o quadro de sempre. */}
              <ParDeCroquis
                frente={f.croqui}
                marcacoesFrente={f.marcacoes}
                costas={f.croquiCostas}
                marcacoesCostas={f.marcacoesCostas}
                aoTrocarFrente={(c) => mudar("croqui", c)}
                aoTrocarCostas={(c) => mudar("croquiCostas", c)}
              />
            </div>
          </section>

          {/* Na folha as Alteracoes preenchem a altura do croqui em vez de
              ditá-la. O h-0 zera a altura que as 7 linhas do textarea pedem:
              sem ele sao elas que esticam a linha do grid, e encolher o croqui
              para a ficha caber na folha deixa de ter efeito. */}
          {/* As tres saem sempre, em branco ou nao: a prova e anotada nelas a
              lapis, depois de impressa. Dividem a altura do croqui. */}
          <aside className="flex flex-col gap-gutter-md papel:gap-px papel:h-full">
            {f.alteracoes.map((alteracao, i) => (
              <section key={i} className="border border-outline-variant flex flex-col papel:flex-1 papel:min-h-0">
                <Faixa nivel="h3">{tituloAlteracao(i)}</Faixa>
                <div className="border-t border-outline-variant papel:flex papel:flex-1 papel:min-h-0 papel:flex-col">
                  <CampoArea
                    rotulo={tituloAlteracao(i)}
                    className="papel:h-0 papel:min-h-0 papel:flex-1 papel:resize-none"
                    valor={alteracao.texto}
                    aoMudar={(v) => mudarAlteracao(i, v)}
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
                daFolha.length > 1 && "lg:grid-cols-2 papel:grid-cols-2",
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
                    className={cn("relative grid grid-cols-1 sm:grid-cols-2 papel:grid-cols-[3fr_2fr]", GRADE_FIO)}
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
                      <BotaoRemover className="absolute right-1 top-1" rotulo={`Remover tecido ${i + 1}`} onClick={() => removerTecido(i)} />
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
    </>
  );
}

