"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { ParDeCroquis } from "@/components/ficha/croqui";
import { FormularioTecnica } from "@/components/ficha/formulario-tecnica";
import { EditorConteudo } from "@/components/ordens/editor-conteudo";
import { AvisoVazio, BotaoRemover, CabecalhoFolha, CampoArea, CampoData, CampoLido, CampoTexto, ENTRADA, Faixa, GRADE_FIO, VALOR, ValorImpresso } from "@/components/ficha/folha";
import { Button } from "@/components/ui/button";
import { carregarCatalogo } from "@/lib/acoes-catalogo";
import { acharLinha, sugerir, type LinhaCatalogo } from "@/lib/catalogo";
import {
  acabamentoVazio,
  AGULHA_VAZIA,
  AVIAMENTOS_POR_FOLHA,
  AVIAMENTO_VAZIO,
  CALCADORES,
  combinacaoEscrita,
  emFolhas,
  GABARITOS,
  marcarNaLista,
  MAXIMO_COMBINACAO,
  NOME_ACABAMENTO,
  tiraEscrita,
  TIPOS_ACABAMENTO,
  type Acabamento,
  type Agulha,
  type Aviamento,
  type FichaTecnica,
  type Tira,
} from "@/lib/ficha";
import { formatarMetros } from "@/lib/format";
import { type Rascunho } from "@/lib/rascunho";
import { cn } from "@/lib/utils";

// Aba 3 da planilha: o que a faccao precisa ter em maos antes de costurar —
// aviamento comprado, calcador e gabarito na maquina, agulha no posto, cor da
// linha. A folha e de duas colunas como na planilha: as listas a esquerda, o
// croqui e os textos a direita.
const CELULA = "border border-outline-variant p-0 align-top";
const LIDO = "px-gutter-sm py-1 align-top text-on-surface";
const TITULO =
  "border border-outline-variant bg-surface-container px-gutter-sm py-2 font-body text-label-lg text-on-surface text-left";

// Os cinco campos de Tiras/Rolote e de Vies sao os mesmos, e a planilha os
// imprime como dois blocos iguais um debaixo do outro.
function BlocoTira({
  titulo,
  tira,
  aoMudar,
}: {
  titulo: string;
  tira: Tira;
  aoMudar: (muda: (t: Tira) => Tira) => void;
}) {
  return (
    <section
      className={cn(
        "flex flex-col border border-outline-variant papel:break-inside-avoid",
        // Sem um campo sequer, no papel sobra a faixa do titulo sobre cinco
        // rotulos em branco. Na tela ela fica: e onde se preenche.
        !tiraEscrita(tira) && "print:hidden",
      )}
    >
      <Faixa nivel="h3">{titulo}</Faixa>
      <div className={cn("grid grid-cols-1 border-t border-outline-variant", GRADE_FIO)}>
        <CampoTexto
          rotulo="Comp. e largura"
          valor={tira.comprimentoLargura}
          aoMudar={(v) => aoMudar((t) => ({ ...t, comprimentoLargura: v }))}
        />
        <CampoTexto rotulo="Sentido" valor={tira.sentido} aoMudar={(v) => aoMudar((t) => ({ ...t, sentido: v }))} />
        <CampoTexto rotulo="Tecido" valor={tira.tecido} aoMudar={(v) => aoMudar((t) => ({ ...t, tecido: v }))} />
        <CampoTexto rotulo="Aparelho" valor={tira.aparelho} aoMudar={(v) => aoMudar((t) => ({ ...t, aparelho: v }))} />
        <CampoTexto
          rotulo="Quantidade"
          valor={tira.quantidade}
          aoMudar={(v) => aoMudar((t) => ({ ...t, quantidade: v }))}
        />
      </div>
    </section>
  );
}

// Calcador e gabarito sao equipamento da fabrica: a lista e fixa e a ficha
// guarda so o marcado. Na tela aparece a lista inteira, que e onde se escolhe;
// no papel so o que foi marcado, porque a faccao usa a folha para separar
// equipamento e os nao marcados sao ruido entre os que ela tem de pegar.
// A caixa de marcar nao sai no papel — impressora nao imprime o estado do
// controle —, e o X ao lado dela tambem nao precisa sair: numa lista que so
// traz os marcados ele nao distingue mais nada.
function ListaMarcavel<T extends string>({
  titulo,
  nomes,
  marcados,
  aoMarcar,
}: {
  titulo: string;
  nomes: readonly T[];
  marcados: readonly T[];
  aoMarcar: (nome: T, marcado: boolean) => void;
}) {
  return (
    <section
      className={cn(
        "flex flex-col border border-outline-variant papel:break-inside-avoid",
        // A lista imprime so o que foi marcado (print:hidden no <li>), entao
        // sem nada marcado o papel recebe a faixa do titulo e mais nada.
        marcados.length === 0 && "print:hidden",
      )}
    >
      <Faixa nivel="h3">{titulo}</Faixa>
      <ul className={cn("grid grid-cols-1 border-t border-outline-variant papel:grid-cols-2", GRADE_FIO)}>
        {nomes.map((nome) => {
          const marcado = marcados.includes(nome);
          return (
            <li
              key={nome}
              className={cn("bg-surface-container-lowest", !marcado && "print:hidden")}
            >
              <label className="flex min-h-touch items-center gap-gutter-sm px-gutter-sm py-1.5 font-body text-body-md">
                <input
                  type="checkbox"
                  checked={marcado}
                  onChange={(e) => aoMarcar(nome, e.target.checked)}
                  className="nao-imprime size-4 accent-primary"
                />
                <span className={VALOR}>{nome}</span>
              </label>
            </li>
          );
        })}
        {/* Em duas colunas, numero impar de marcados deixaria a ultima celula
            vazia mostrando o fundo da grade, que e o fio: sai um bloco azul. */}
        {nomes.filter((nome) => marcados.includes(nome)).length % 2 === 0 ? null : (
          <li aria-hidden className="hidden bg-surface-container-lowest print:block" />
        )}
      </ul>
    </section>
  );
}

// Sem nome em branco (o "+" recem-clicado) e sem repetir: a chave e o nome.
const comAcrescentados = (fixos: readonly string[], marcados: readonly string[]) => [
  ...new Set([...fixos, ...marcados.filter((n) => n.trim() !== "")]),
];

// A tabela de aviamentos, de uma folha. E a unica lista da Ficha Tecnica que
// cresce sem limite, entao e a unica que precisa saber em que folha esta: o
// indice do estado vem de `inicio`, nao da posicao dentro do pedaco.
function SecaoAviamentos({
  titulo,
  linhas,
  inicio,
  ultima,
  edicao,
}: {
  titulo: string;
  linhas: readonly Aviamento[];
  inicio: number;
  ultima: boolean;
  edicao: EdicaoTecnica;
}) {
  const { f, mudarFicha, catalogo, pedirCatalogo, mudarAviamento, escolherAviamento } = edicao;
  // Sem nenhuma classificacao na ficha a coluna nao sai no papel (28/12/2026):
  // vazia, so tirava largura do nome. Olha a ficha inteira, e nao o pedaco
  // desta folha, para a coluna sair em todas as folhas ou em nenhuma.
  const comClassificacao = f.aviamentos.some((a) => a.classificacao.trim() !== "");
  return (
<section className="flex flex-col border border-outline-variant">
        <Faixa>{titulo}</Faixa>
        {linhas.length === 0 ? (
          <AvisoVazio>
            Nenhum aviamento. Use “Aviamento” para criar o primeiro.
          </AvisoVazio>
        ) : (
          <table className="w-full border-collapse">
            <caption className="sr-only">
              Aviamentos da peça: código do fornecedor{comClassificacao ? ", classificação" : ""}, tamanho e quantidade por peça
            </caption>
            <thead>
              <tr>
                <th scope="col" className={cn(TITULO, "w-[5rem]")}>
                  Código
                </th>
                <th scope="col" className={TITULO}>
                  Aviamento
                </th>
                {comClassificacao ? (
                  <th scope="col" className={cn(TITULO, "w-[6.5rem]")}>
                    Classificação
                  </th>
                ) : null}
                <th scope="col" className={cn(TITULO, "w-[5.5rem]")}>
                  Tamanho
                </th>
                <th scope="col" className={cn(TITULO, "w-[5.5rem]")}>
                  Quantidade
                </th>
                <th scope="col" className="nao-imprime w-10 border border-outline-variant bg-surface-container">
                  <span className="sr-only">Remover</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {linhas.map((av, k) => {
            const i = inicio + k;
            return (
                <tr key={i} className="papel:break-inside-avoid">
                  <td className={CELULA}>
                    <input
                      type="text"
                      value={av.codigo}
                      placeholder="Ex.: 0484"
                      inputMode="numeric"
                      aria-label={`Código do aviamento ${i + 1}`}
                      list={`codigos-aviamento-${i}`}
                      onFocus={pedirCatalogo}
                      onChange={(e) => escolherAviamento(i, "codigo", e.target.value)}
                      className={cn(ENTRADA, VALOR, "tabular-nums", "print:hidden")}
                    />
                    <ValorImpresso valor={av.codigo} className={cn(VALOR, "tabular-nums")} />
                    {/* Mesma sugestao da Ficha Operacional, pelos dois lados:
                        quem tem a etiqueta na mao digita o numero, quem tem a
                        peca digita o nome. <datalist> e do navegador — nao sai
                        no papel nem pede CSS. */}
                    <datalist id={`codigos-aviamento-${i}`}>
                      {sugerir(catalogo, av.codigo, "codigo").map((l) => (
                        <option key={l.id} value={l.valores.codigo}>
                          {l.valores.nome}
                        </option>
                      ))}
                    </datalist>
                  </td>
                  <td className={CELULA}>
                    <input
                      type="text"
                      value={av.nome}
                      placeholder="Ex.: zíper 25 cm destacável"
                      aria-label={`Aviamento ${i + 1}`}
                      list={`aviamentos-${i}`}
                      onFocus={pedirCatalogo}
                      onChange={(e) => escolherAviamento(i, "nome", e.target.value)}
                      className={cn(ENTRADA, VALOR, "print:hidden")}
                    />
                    <ValorImpresso valor={av.nome} className={VALOR} />
                    <datalist id={`aviamentos-${i}`}>
                      {sugerir(catalogo, av.nome, "nome").map((l) => (
                        <option key={l.id} value={l.valores.nome} />
                      ))}
                    </datalist>
                  </td>
                  {comClassificacao ? (
                    <td className={CELULA}>
                      <input
                        type="text"
                        value={av.classificacao}
                        placeholder="Ex.: metal"
                        aria-label={`Classificação do aviamento ${i + 1}`}
                        onChange={(e) => mudarAviamento(i, (a) => ({ ...a, classificacao: e.target.value }))}
                        className={cn(ENTRADA, VALOR, "print:hidden")}
                      />
                      <ValorImpresso valor={av.classificacao} className={VALOR} />
                    </td>
                  ) : null}
                  <td className={CELULA}>
                    {/* "x" na planilha quer dizer tamanho unico, e "40x60" e
                        a medida do saco: texto, nunca numero. */}
                    <input
                      type="text"
                      value={av.tamanho}
                      placeholder="Ex.: 25 cm"
                      aria-label={`Tamanho do aviamento ${i + 1}`}
                      onChange={(e) => mudarAviamento(i, (a) => ({ ...a, tamanho: e.target.value }))}
                      className={cn(ENTRADA, VALOR, "print:hidden")}
                    />
                    <ValorImpresso valor={av.tamanho} className={VALOR} />
                  </td>
                  <td className={CELULA}>
                    <input
                      type="text"
                      value={av.quantidade}
                      placeholder="Ex.: 2 und"
                      aria-label={`Quantidade do aviamento ${i + 1}`}
                      onChange={(e) => mudarAviamento(i, (a) => ({ ...a, quantidade: e.target.value }))}
                      className={cn(ENTRADA, VALOR, "print:hidden")}
                    />
                    <ValorImpresso valor={av.quantidade} className={VALOR} />
                  </td>
                  <td className="nao-imprime border border-outline-variant">
                    <BotaoRemover rotulo={`Remover o aviamento ${i + 1}${av.nome === "" ? "" : `, ${av.nome}`}`} onClick={() =>
                        mudarFicha((ficha) => ({
                          ...ficha,
                          aviamentos: ficha.aviamentos.filter((_, j) => j !== i),
                        }))
                      } />
                  </td>
                </tr>
                );
              })}
            </tbody>
          </table>
        )}
        {ultima ? (
      <div className="nao-imprime border-t border-outline-variant bg-surface-container-low px-gutter-sm py-gutter-sm">
          <Button
            variant="secondary"
            size="sm"
            onClick={() =>
              mudarFicha((ficha) => ({ ...ficha, aviamentos: [...ficha.aviamentos, { ...AVIAMENTO_VAZIO }] }))
            }
          >
            <Plus className="size-[18px]" aria-hidden />
            Aviamento
          </Button>
        </div>
        ) : null}
      </section>
  );
}

/**
 * O que se muda na Ficha Tecnica, igual para o formulario de tela e para a
 * folha: os dois escrevem o mesmo rascunho pelas mesmas funcoes. E um hook
 * porque o catalogo de aviamentos e estado: chega no primeiro foco.
 */
export function useEdicaoTecnica(rascunho: Rascunho, atualizar: (muda: (atual: Rascunho) => Rascunho) => void) {
  const f = rascunho.ficha;

  const mudarFicha = (muda: (atual: FichaTecnica) => FichaTecnica) =>
    atualizar((a) => ({ ...a, ficha: muda(a.ficha) }));

  const mudarAgulha = (i: number, muda: (a: Agulha) => Agulha) =>
    mudarFicha((ficha) => ({ ...ficha, agulhas: ficha.agulhas.map((a, j) => (j === i ? muda(a) : a)) }));

  const mudarAcabamento = (i: number, muda: (a: Acabamento) => Acabamento) =>
    mudarFicha((ficha) => ({ ...ficha, acabamentos: ficha.acabamentos.map((a, j) => (j === i ? muda(a) : a)) }));

  // Quatorze por folha, medido: o decimo quinto empurra a folha para 19,84cm
  // dos 19,8cm e o que sobra cai numa pagina sem cabecalho. Os que passam vao
  // para uma continuacao com cabecalho proprio, como a Base faz com o terceiro
  // tecido — a faccao precisa saber de que peca e a folha que tem na mao.
  // Os aviamentos da casa, para sugerir enquanto se digita. Chegam no primeiro
  // foco e nao na abertura da ficha: quem nao mexe nesta tabela nao paga a
  // leitura, que e a mesma regra da Ficha Operacional e da gaveta. Falhando a
  // leitura, a lista fica vazia e o campo segue texto livre.
  const [catalogo, setCatalogo] = useState<readonly LinhaCatalogo[]>([]);
  const [pedido, setPedido] = useState(false);
  const pedirCatalogo = () => {
    if (pedido) return;
    setPedido(true);
    void carregarCatalogo("aviamentos").then(setCatalogo, () => setCatalogo([]));
  };

  const mudarAviamento = (i: number, muda: (a: Aviamento) => Aviamento) =>
    mudarFicha((ficha) => ({ ...ficha, aviamentos: ficha.aviamentos.map((a, j) => (j === i ? muda(a) : a)) }));

  // Escolher uma sugestao preenche o par que o catalogo conhece: nome e
  // codigo, um achando o outro. Tamanho e quantidade ficam como estao — sao
  // desta peca e nao do aviamento, e o catalogo nao os tem para dar.
  const escolherAviamento = (i: number, campo: "nome" | "codigo", valor: string) => {
    const achada = acharLinha(catalogo, valor, campo);
    mudarAviamento(i, (a) =>
      achada === undefined
        ? { ...a, [campo]: valor }
        : { ...a, nome: achada.valores.nome ?? a.nome, codigo: achada.valores.codigo ?? a.codigo },
    );
  };

  return { f, mudarFicha, mudarAgulha, mudarAcabamento, catalogo, pedirCatalogo, mudarAviamento, escolherAviamento };
}
export type EdicaoTecnica = ReturnType<typeof useEdicaoTecnica>;

export function FolhaTecnica({
  rascunho,
  atualizar,
}: {
  rascunho: Rascunho;
  atualizar: (muda: (atual: Rascunho) => Rascunho) => void;
}) {
  const edicao = useEdicaoTecnica(rascunho, atualizar);
  const { f, mudarFicha, mudarAgulha, mudarAcabamento } = edicao;

  const folhasDeAviamento = emFolhas(f.aviamentos, AVIAMENTOS_POR_FOLHA);
  const [primeira = [], ...continuacoes] = folhasDeAviamento;

  const cabecalho = (
    <CabecalhoFolha marca={f.marca} />
  );

  return (
    <>
      <FormularioTecnica edicao={edicao} />
      {/* A folha so existe no papel; na tela a aba e o formulario acima. */}
      <div className="hidden print:contents">
      {cabecalho}

      {/* A identificacao da peca, na ordem pedida. Nove campos so de leitura:
          eles sao da Ficha de Protótipo, que e a aba dona — mostrar o mesmo
          valor editavel em duas abas daria dois caminhos de gravacao para o
          mesmo campo, e quem so tem a Tecnica digitaria sem gravar nada.
          A data de liberacao e a excecao: ela so existe aqui.

          papel:grid-cols-4 pela mesma razao da Protótipo: o breakpoint mede o
          viewport, e a caixa do A4 e mais estreita que xl. Os dois ultimos
          campos ocupam duas colunas cada para a terceira linha fechar sem
          celula vazia — dez campos nao dividem por quatro. */}
      <div
        className={cn(
          // Cinco colunas, e nao quatro: sao 10 campos, e em quatro sobrava
          // uma terceira fileira so com o Ticket e o Tam. piloto, cada um
          // esticado no dobro da largura dos outros. Em cinco as duas
          // fileiras fecham cheias e todo campo tem a mesma medida.
          "grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 papel:grid-cols-5",
          GRADE_FIO,
          "border border-outline-variant",
        )}
      >
        <CampoLido rotulo="Referência" valor={f.referencia} />
        <CampoLido rotulo="Estilista" valor={f.estilista} />
        <CampoLido rotulo="Descrição" valor={f.descricao} />
        <CampoLido rotulo="Pilotista" valor={f.pilotista} />

        <CampoLido rotulo="Coleção" valor={f.colecao} />
        <CampoLido rotulo="Categoria" valor={f.categoria} />
        <CampoData
          rotulo="Data de liberação"
          valor={f.dataLiberacao}
          aoMudar={(v) => mudarFicha((ficha) => ({ ...ficha, dataLiberacao: v }))}
        />
        <CampoLido rotulo="Grade" valor={f.grade.join("/")} />

        <CampoLido rotulo="Ticket de produção" valor={f.ticketProducao} />
        <CampoLido rotulo="Tam. piloto" valor={f.tamanhoPiloto} />
      </div>

      {/* Quatro das doze colunas da planilha a esquerda: as listas sao
          estreitas e o croqui e que precisa de largura. */}
      <div className="grid grid-cols-1 gap-gutter-md lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] papel:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] papel:gap-px">
        <div className="flex flex-col gap-gutter-md papel:gap-px">
          <SecaoAviamentos
            titulo="Aviamentos"
            linhas={primeira}
            inicio={0}
            ultima={continuacoes.length === 0}
            edicao={edicao}
          />


          <div className="grid grid-cols-1 gap-gutter-md sm:grid-cols-2 papel:grid-cols-2 papel:gap-px">
            {/* A lista fixa e, depois dela, os nomes acrescentados pelo "+"
                da tela: no papel saem so os marcados, e acrescentado e marcado. */}
            <ListaMarcavel
              titulo="Calçadores"
              nomes={comAcrescentados(CALCADORES, f.calcadores)}
              marcados={f.calcadores}
              aoMarcar={(nome, marcado) =>
                mudarFicha((ficha) => ({ ...ficha, calcadores: marcarNaLista(CALCADORES, ficha.calcadores, nome, marcado) }))
              }
            />
            <ListaMarcavel
              titulo="Gabaritos"
              nomes={comAcrescentados(GABARITOS, f.gabaritos)}
              marcados={f.gabaritos}
              aoMarcar={(nome, marcado) =>
                mudarFicha((ficha) => ({ ...ficha, gabaritos: marcarNaLista(GABARITOS, ficha.gabaritos, nome, marcado) }))
              }
            />
          </div>

          {/* Lado a lado: sao os mesmos cinco campos, e empilhados gastavam
              7,6cm da folha — a altura que faltava para caber numa pagina. */}
          <div className="grid grid-cols-1 gap-gutter-md sm:grid-cols-2 papel:grid-cols-2 papel:gap-px">
            {f.tiras.map((tira, i) => (
              <BlocoTira
                key={`tira-${i}`}
                titulo={f.tiras.length === 1 ? "Tiras/Rolotê" : `Tiras/Rolotê ${i + 1}`}
                tira={tira}
                aoMudar={(muda) => mudarFicha((ficha) => ({ ...ficha, tiras: ficha.tiras.map((t, j) => (j === i ? muda(t) : t)) }))}
              />
            ))}
            {f.vies.map((tira, i) => (
              <BlocoTira
                key={`vies-${i}`}
                titulo={f.vies.length === 1 ? "Viés" : `Viés ${i + 1}`}
                tira={tira}
                aoMudar={(muda) => mudarFicha((ficha) => ({ ...ficha, vies: ficha.vies.map((t, j) => (j === i ? muda(t) : t)) }))}
              />
            ))}
          </div>

        </div>

        <div className="flex flex-col gap-gutter-md papel:gap-px">
          {/* 2/3 para o croqui e 1/3 para a Combinacao (24/12/2026): o desenho e
              as notas saem maiores, e a Combinacao em pe tem a altura dele. */}
          <div className="grid grid-cols-1 gap-gutter-md papel:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] papel:gap-px">
            {/* Na tela os dois dividem a linha sempre, escrita ou nao a
                Combinacao: lugar de campo nao muda conforme o que ha dentro
                dele. No papel, Combinacao em branco nao e dado e sai; a
                metade que ela ocupava e o unico espaco que esta folha tem
                para oferecer ao desenho, e o croqui a toma (croqui-largo so
                existe dentro do @media print). */}
            <section
              className={cn(
                "flex flex-col border border-outline-variant papel:break-inside-avoid",
                !combinacaoEscrita(f) && "croqui-largo print:col-span-2",
              )}
            >
              <Faixa nivel="h3">Croqui</Faixa>
              {/* O mesmo croqui da aba Protótipo, com as mesmas marcacoes: e a
                  mesma peca, e duas imagens poderiam discordar. Sem as
                  ferramentas de anotacao — quem anota e a prova, na aba 1. */}
              <ParDeCroquis
                frente={f.croqui}
                marcacoesFrente={f.marcacoes}
                costas={f.croquiCostas}
                marcacoesCostas={f.marcacoesCostas}
                aoTrocarFrente={(c) => mudarFicha((ficha) => ({ ...ficha, croqui: c }))}
                aoTrocarCostas={(c) => mudarFicha((ficha) => ({ ...ficha, croquiCostas: c }))}
              />
            </section>
            <section
              className={cn(
                "flex flex-col border border-outline-variant papel:break-inside-avoid",
                !combinacaoEscrita(f) && "nao-imprime",
              )}
            >
              <Faixa nivel="h3">Combinação</Faixa>
              {/* O mesmo editor da descricao do lote, numa caixa em pe
                  (209/270) do tamanho do croqui ao lado: tamanho fixo, para a
                  linha do grid nao crescer com o que se escreve e empurrar a
                  ficha para a folha 2. E por ser fixa que existe
                  MAXIMO_COMBINACAO — o que nao coubesse nela sairia da folha
                  sem avisar. So negrito, cor e realce, como na tela. */}
              <div className="p-gutter-sm papel:p-0">
                <EditorConteudo
                  inicial={f.combinacao}
                  aoMudar={(c) => mudarFicha((ficha) => ({ ...ficha, combinacao: c }))}
                  dica="Ex.: Preto com viés off white; Marsala com viés preto"
                  altura="aspect-[209/270] overflow-y-auto [&_.ProseMirror]:min-h-full"
                  enxuto
                  limite={MAXIMO_COMBINACAO}
                />
              </div>
            </section>
          </div>

          <section
            className={cn(
              "flex flex-col border border-outline-variant papel:break-inside-avoid",
              // Quadro de texto livre em branco: no papel so a faixa e uma
              // tira cinza. Na tela fica, que e onde se escreve.
              f.informacoesPeca.trim() === "" && "print:hidden",
            )}
          >
            <Faixa>Cuidados com a peça</Faixa>
            <CampoArea
              rotulo="Cuidados com a peça"
              valor={f.informacoesPeca}
              linhas={3}
              className={cn(VALOR, "border-t border-outline-variant")}
              aoMudar={(v) => mudarFicha((ficha) => ({ ...ficha, informacoesPeca: v }))}
            />
          </section>

          <section className="flex flex-col border border-outline-variant papel:break-inside-avoid">
            <Faixa>Detalhes</Faixa>
            {/* Derivado da Base da aba Protótipo, nunca digitado aqui: a
                planilha repete o tecido nas duas folhas porque uma folha nao
                enxerga a outra, e dois lugares para o mesmo tecido deixariam a
                composicao livre para discordar de si mesma. */}
            {f.tecidos.length === 0 ? (
              <AvisoVazio>
                Os tecidos vêm da Base, na aba Ficha de Protótipo.
              </AvisoVazio>
            ) : (
              // Uma linha por tecido, nao quatro: empilhados, os dois tecidos
              // gastavam 8,6cm dos 19,8cm da folha para dizer oito coisas.
              <table className="w-full border-collapse">
                <caption className="sr-only">Tecidos da peça, vindos da Base: composição, largura e consumo</caption>
                <thead>
                  <tr>
                    <th scope="col" className={cn(TITULO, "w-[5.5rem]")}>
                      Tecido
                    </th>
                    <th scope="col" className={TITULO}>
                      Composição
                    </th>
                    <th scope="col" className={cn(TITULO, "w-[5rem]")}>
                      Largura
                    </th>
                    <th scope="col" className={cn(TITULO, "w-[5rem]")}>
                      Consumo
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {f.tecidos.map((t, i) => (
                    <tr key={i}>
                      <th scope="row" className={cn(CELULA, LIDO, "font-body text-body-md")}>
                        {String(i + 1).padStart(2, "0")}
                      </th>
                      <td className={cn(CELULA, LIDO, "font-body text-body-md")}>{t.nome === "" ? "" : `${t.nome} — ${t.composicao}`}</td>
                      <td className={cn(CELULA, LIDO, "font-body text-body-md tabular-nums")}>{formatarMetros(t.larguraM)}</td>
                      <td className={cn(CELULA, LIDO, "font-body text-body-md tabular-nums")}>{formatarMetros(t.consumoM)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>

          <section className="flex flex-col border border-outline-variant">
            <Faixa>Costura</Faixa>
            {f.agulhas.length === 0 ? (
              <AvisoVazio>
                Nenhuma máquina. Use “Máquina” para criar a primeira.
              </AvisoVazio>
            ) : (
              <table className="w-full border-collapse">
                <caption className="sr-only">Agulha de cada máquina usada na peça</caption>
                <thead>
                  <tr>
                    <th scope="col" className={TITULO}>
                      Máquina
                    </th>
                    <th scope="col" className={TITULO}>
                      Nº da agulha
                    </th>
                    <th scope="col" className="nao-imprime w-10 border border-outline-variant bg-surface-container">
                      <span className="sr-only">Remover</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {f.agulhas.map((ag, i) => (
                    <tr key={i} className="papel:break-inside-avoid">
                      <td className={CELULA}>
                        <input
                          type="text"
                          value={ag.maquina}
                          placeholder="Ex.: reta"
                          aria-label={`Máquina ${i + 1}`}
                          onChange={(e) => mudarAgulha(i, (a) => ({ ...a, maquina: e.target.value }))}
                          className={cn(ENTRADA, VALOR, "print:hidden")}
                        />
                        <ValorImpresso valor={ag.maquina} className={VALOR} />
                      </td>
                      <td className={CELULA}>
                        <input
                          type="text"
                          value={ag.agulha}
                          placeholder="Ex.: 11 ponta bola"
                          aria-label={`Agulha da máquina ${i + 1}`}
                          onChange={(e) => mudarAgulha(i, (a) => ({ ...a, agulha: e.target.value }))}
                          className={cn(ENTRADA, VALOR, "print:hidden")}
                        />
                        <ValorImpresso valor={ag.agulha} className={VALOR} />
                      </td>
                      <td className="nao-imprime border border-outline-variant">
                        <BotaoRemover rotulo={`Remover a máquina ${i + 1}${ag.maquina === "" ? "" : `, ${ag.maquina}`}`} onClick={() =>
                            mudarFicha((ficha) => ({ ...ficha, agulhas: ficha.agulhas.filter((_, j) => j !== i) }))
                          } />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            <div className="nao-imprime border-t border-outline-variant bg-surface-container-low px-gutter-sm py-gutter-sm">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => mudarFicha((ficha) => ({ ...ficha, agulhas: [...ficha.agulhas, { ...AGULHA_VAZIA }] }))}
              >
                <Plus className="size-[18px]" aria-hidden />
                Máquina
              </Button>
            </div>
          </section>

        </div>

        {/* Linha, fio e ziper como na planilha: a peca sai com uma cor de cada
            por cor de tecido, e quem compra le por tipo. Dois a dois no
            papel — empilhados gastavam 5,6cm para dizer seis coisas.

            Atravessa as duas colunas em vez de ficar na da direita: e o ultimo
            bloco da folha, e a coluna da esquerda acaba antes dele desde que
            calcador e gabarito passaram a imprimir so o marcado. Atravessando,
            ele ganha a largura que faltava as seis colunas de cor sem a folha
            crescer um milimetro — a altura continua sendo a da coluna mais
            alta, que e a da direita. */}
        <div className="flex flex-col gap-gutter-md lg:col-span-2 papel:col-span-2 papel:grid papel:grid-cols-3 papel:gap-px">
          {TIPOS_ACABAMENTO.map((tipo) => {
            const doTipo = f.acabamentos.map((a, i) => ({ a, i })).filter(({ a }) => a.tipo === tipo);
            return (
              <section
                key={tipo}
                className={cn(
                  "flex flex-col border border-outline-variant papel:break-inside-avoid",
                  // Tipo sem nenhuma cor e so a faixa no papel. Os outros dois
                  // esticam e ficam com as colunas de cor mais largas.
                  doTipo.length === 0 && "print:hidden",
                )}
              >
                <Faixa nivel="h3">{NOME_ACABAMENTO[tipo]}</Faixa>
                {doTipo.length === 0 ? (
                  <AvisoVazio className="py-gutter-sm text-body-sm">
                    Sem cor de {NOME_ACABAMENTO[tipo].toLowerCase()}.
                  </AvisoVazio>
                ) : (
                  <table className="w-full border-collapse">
                    <caption className="sr-only">{NOME_ACABAMENTO[tipo]}: cor, fornecedor e código da cor</caption>
                    <thead>
                      <tr>
                        <th scope="col" className={TITULO}>
                          Cor
                        </th>
                        <th scope="col" className={cn(TITULO, "w-[6rem]")}>
                          Fornecedor
                        </th>
                        <th scope="col" className={cn(TITULO, "w-[7rem]")}>
                          Código da cor
                        </th>
                        <th scope="col" className="nao-imprime w-10 border border-outline-variant bg-surface-container">
                          <span className="sr-only">Remover</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {doTipo.map(({ a, i }, n) => (
                        <tr key={i} className="papel:break-inside-avoid">
                          <td className={CELULA}>
                            <input
                              type="text"
                              value={a.cor}
                              placeholder="Ex.: branco"
                              aria-label={`Cor de ${NOME_ACABAMENTO[tipo].toLowerCase()} ${n + 1}`}
                              onChange={(e) => mudarAcabamento(i, (x) => ({ ...x, cor: e.target.value }))}
                              className={cn(ENTRADA, VALOR, "print:hidden")}
                            />
                            <ValorImpresso valor={a.cor} className={VALOR} />
                          </td>
                          <td className={CELULA}>
                            <input
                              type="text"
                              value={a.fornecedor}
                              placeholder="Ex.: 10"
                              aria-label={`Fornecedor da ${NOME_ACABAMENTO[tipo].toLowerCase()} ${n + 1}`}
                              onChange={(e) => mudarAcabamento(i, (x) => ({ ...x, fornecedor: e.target.value }))}
                              className={cn(ENTRADA, VALOR, "tabular-nums", "print:hidden")}
                            />
                            <ValorImpresso valor={a.fornecedor} className={cn(VALOR, "tabular-nums")} />
                          </td>
                          <td className={CELULA}>
                            <input
                              type="text"
                              value={a.codigoCor}
                              placeholder="Ex.: 996"
                              aria-label={`Código da cor de ${NOME_ACABAMENTO[tipo].toLowerCase()} ${n + 1}`}
                              onChange={(e) => mudarAcabamento(i, (x) => ({ ...x, codigoCor: e.target.value }))}
                              className={cn(ENTRADA, VALOR, "tabular-nums", "print:hidden")}
                            />
                            <ValorImpresso valor={a.codigoCor} className={cn(VALOR, "tabular-nums")} />
                          </td>
                          <td className="nao-imprime border border-outline-variant">
                            <BotaoRemover rotulo={`Remover a cor de ${NOME_ACABAMENTO[tipo].toLowerCase()} ${n + 1}${
                                a.cor === "" ? "" : `, ${a.cor}`
                              }`} onClick={() =>
                                mudarFicha((ficha) => ({
                                  ...ficha,
                                  acabamentos: ficha.acabamentos.filter((_, j) => j !== i),
                                }))
                              } />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
                <div className="nao-imprime border-t border-outline-variant bg-surface-container-low px-gutter-sm py-gutter-sm">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() =>
                      mudarFicha((ficha) => ({ ...ficha, acabamentos: [...ficha.acabamentos, acabamentoVazio(tipo)] }))
                    }
                  >
                    <Plus className="size-[18px]" aria-hidden />
                    Cor
                  </Button>
                </div>
              </section>
            );
          })}
        </div>
      </div>

      {continuacoes.map((linhas, k) => (
        <div key={k} className="flex flex-col gap-gutter-md papel:gap-px papel:break-before-page">
          {cabecalho}
          <SecaoAviamentos
            titulo={`Aviamentos (continuação ${k + 2}/${folhasDeAviamento.length})`}
            linhas={linhas}
            inicio={(k + 1) * AVIAMENTOS_POR_FOLHA}
            ultima={k === continuacoes.length - 1}
            edicao={edicao}
          />
        </div>
      ))}
      </div>
    </>
  );
}
