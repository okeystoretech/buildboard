"use client";

import { Fragment } from "react";
import { ParDeCroquis } from "@/components/ficha/croqui";
import { BotaoRemover } from "@/components/ficha/folha";
import { FotoAviamento } from "@/components/ficha/foto-aviamento";
import type { EdicaoTecnica } from "@/components/ficha/folha-tecnica";
import {
  BotaoAdicionar,
  CelulaArea,
  CelulaData,
  CelulaLida,
  ENTRADA_CELULA,
  Entrada,
  Fixa,
  focarDepois,
  Formulario,
  Grade,
  ROTULO_CELULA,
  Secao,
  Tabela,
  Vazio,
} from "@/components/ficha/formulario";
import { EditorConteudo } from "@/components/ordens/editor-conteudo";
import { sugerir } from "@/lib/catalogo";
import {
  acabamentoVazio,
  AGULHA_VAZIA,
  AVIAMENTO_VAZIO,
  CALCADORES,
  GABARITOS,
  marcarNaLista,
  MAXIMO_COMBINACAO,
  NOME_ACABAMENTO,
  TIPOS_ACABAMENTO,
  tiraVazia,
  type Tira,
} from "@/lib/ficha";
import { formatarMetros } from "@/lib/format";
import { cn } from "@/lib/utils";

/**
 * A Ficha Tecnica NA TELA, na disposicao da planilha: o cabecalho em cima;
 * aviamentos, calcadores e costura a esquerda; o croqui, a passadoria e os
 * tecidos no meio; a combinacao e as tiras a direita; linha, fio e ziper
 * embaixo. As cores sao as da folha: a identificacao da peca e as Tiras em
 * vermelho, as listas de compra e de costura em preto, a data em preto.
 */
export function FormularioTecnica({ edicao }: { edicao: EdicaoTecnica }) {
  const { f, mudarFicha, mudarAgulha, mudarAcabamento, catalogo, pedirCatalogo, mudarAviamento, escolherAviamento } = edicao;
  return (
    <Formulario titulo={`${f.marca} · Ficha Técnica · ${f.descricao} · ${f.referencia}`}>
      {/* O Cabeçalho e a unica secao solta do formulario, entao tambem e a ultima
          dele: sem o !rounded-b-none ganharia os cantos de baixo, que aqui
          sao do Vies e da Linha. */}
      <Secao titulo="Cabeçalho" className="!rounded-b-none">
        {/* Nove campos so de leitura, da Protótipo, e a data de liberacao, que
            se preenche aqui tambem. */}
        <Grade className="grid-cols-1 sm:grid-cols-2 lg:grid-cols-5">
          <CelulaLida rotulo="Referência" valor={f.referencia} />
          <CelulaLida rotulo="Estilista" valor={f.estilista} />
          <CelulaLida rotulo="Descrição" valor={f.descricao} />
          <CelulaLida rotulo="Pilotista" valor={f.pilotista} />
          <CelulaLida rotulo="Coleção" valor={f.colecao} />
          <CelulaLida rotulo="Categoria" valor={f.categoria} />
          <CelulaData
            rotulo="Data de liberação"
            valor={f.dataLiberacao}
            aoMudar={(v) => mudarFicha((ficha) => ({ ...ficha, dataLiberacao: v }))}
          />
          <CelulaLida rotulo="Grade" valor={f.grade.join("/")} />
          <CelulaLida rotulo="Ticket de produção" valor={f.ticketProducao} />
          <CelulaLida rotulo="Tam. piloto" valor={f.tamanhoPiloto} />
        </Grade>
      </Secao>

      <div className="grid grid-cols-1 gap-gutter-sm xl:grid-cols-[minmax(22rem,4fr)_minmax(0,7.5fr)_minmax(16rem,3.5fr)] xl:grid-rows-[auto_auto_1fr]">
        {/* Aviamentos na largura toda (28/12/2026): com a foto e a
            classificacao a tabela tem sete colunas, e na coluna das listas ela
            so cabia rolando de lado. As outras listas continuam a coluna. */}
        <Secao titulo="Aviamentos" className="xl:col-span-3">
          {f.aviamentos.length === 0 ? (
            <Vazio>Nenhum aviamento. Use “Aviamento” para criar o primeiro.</Vazio>
          ) : (
            <Tabela
              rotulo="Aviamentos"
              colunas="minmax(4.5rem,0.6fr) minmax(8rem,2fr) 3.5rem minmax(6rem,1fr) minmax(5rem,0.8fr) minmax(5.5rem,0.8fr) 2.5rem"
              titulos={["Cód.", "Aviamento", "Foto", "Classif.", "Tam.", "Quant.", ""]}
              minimo="35rem"
            >
              {f.aviamentos.map((av, i) => (
                <Fragment key={i}>
                  {/* A sugestao do catalogo pelos dois lados: quem tem a
                      etiqueta digita o numero, quem tem a peca digita o nome. */}
                  <span className="contents">
                    <Entrada
                      preto
                      className="tabular-nums"
                      inputMode="numeric"
                      aria-label={`Código do aviamento ${i + 1}`}
                      list={`form-codigos-aviamento-${i}`}
                      value={av.codigo}
                      placeholder="Ex.: 0484"
                      onFocus={pedirCatalogo}
                      onChange={(e) => escolherAviamento(i, "codigo", e.target.value)}
                    />
                    <datalist id={`form-codigos-aviamento-${i}`}>
                      {sugerir(catalogo, av.codigo, "codigo").map((l) => (
                        <option key={l.id} value={l.valores.codigo}>
                          {l.valores.nome}
                        </option>
                      ))}
                    </datalist>
                  </span>
                  <span className="contents">
                    <Entrada
                      preto
                      aria-label={`Aviamento ${i + 1}`}
                      list={`form-aviamentos-${i}`}
                      value={av.nome}
                      placeholder="Ex.: zíper 25 cm destacável"
                      onFocus={pedirCatalogo}
                      onChange={(e) => escolherAviamento(i, "nome", e.target.value)}
                    />
                    <datalist id={`form-aviamentos-${i}`}>
                      {sugerir(catalogo, av.nome, "nome").map((l) => (
                        <option key={l.id} value={l.valores.nome} />
                      ))}
                    </datalist>
                  </span>
                  {/* A foto ao lado do nome: na coluna estreita da tela a
                      tabela rola de lado, e a miniatura fica a vista. */}
                  {/* !px-0: o px-gutter-md da Fixa e token da casa, que o
                      tailwind-merge nao reconhece como padding para trocar. */}
                  <Fixa className="justify-center !px-0">
                    <FotoAviamento
                      foto={av.foto}
                      rotulo={av.nome === "" ? `aviamento ${i + 1}` : av.nome}
                      aoMudar={(foto) => mudarAviamento(i, (a) => ({ ...a, foto }))}
                    />
                  </Fixa>
                  <Entrada
                    preto
                    aria-label={`Classificação do aviamento ${i + 1}`}
                    value={av.classificacao}
                    placeholder="Ex.: metal"
                    onChange={(e) => mudarAviamento(i, (a) => ({ ...a, classificacao: e.target.value }))}
                  />
                  <Entrada
                    preto
                    aria-label={`Tamanho do aviamento ${i + 1}`}
                    value={av.tamanho}
                    placeholder="Ex.: 25 cm"
                    onChange={(e) => mudarAviamento(i, (a) => ({ ...a, tamanho: e.target.value }))}
                  />
                  <Entrada
                    preto
                    aria-label={`Quantidade do aviamento ${i + 1}`}
                    value={av.quantidade}
                    placeholder="Ex.: 2 und"
                    onChange={(e) => mudarAviamento(i, (a) => ({ ...a, quantidade: e.target.value }))}
                  />
                  <Fixa className="justify-center px-0">
                    <BotaoRemover
                      rotulo={`Remover o aviamento ${i + 1}${av.nome === "" ? "" : `, ${av.nome}`}`}
                      onClick={(e) => {
                        mudarFicha((ficha) => ({ ...ficha, aviamentos: ficha.aviamentos.filter((_, j) => j !== i) }));
                        focarDepois(e, `input[aria-label="Aviamento ${Math.max(i, 1)}"]`);
                      }}
                    />
                  </Fixa>
                </Fragment>
              ))}
            </Tabela>
          )}
          <BotaoAdicionar
            onClick={() => mudarFicha((ficha) => ({ ...ficha, aviamentos: [...ficha.aviamentos, { ...AVIAMENTO_VAZIO }] }))}
          >
            Aviamento
          </BotaoAdicionar>
        </Secao>

        {/* A coluna das listas, como na folha: o que se prepara para a
            costura, de cima para baixo. */}
        <div className="flex min-w-0 flex-col gap-gutter-sm xl:row-span-2">
          {/* Equipamento da fabrica: a lista e fixa e a ficha guarda o marcado. */}
          <Secao titulo="Calçadores e gabaritos">
            <div className="grid grid-cols-2 gap-gutter-md">
              <ListaMarcavel
                titulo="Calçadores"
                singular="Calçador"
                nomes={CALCADORES}
                marcados={f.calcadores}
                aoMudar={(muda) => mudarFicha((ficha) => ({ ...ficha, calcadores: muda(ficha.calcadores) }))}
              />
              <ListaMarcavel
                titulo="Gabaritos"
                singular="Gabarito"
                nomes={GABARITOS}
                marcados={f.gabaritos}
                aoMudar={(muda) => mudarFicha((ficha) => ({ ...ficha, gabaritos: muda(ficha.gabaritos) }))}
              />
            </div>
          </Secao>
          <Secao titulo="Tiras/Rolotê">
            <ListaTiras
              tiras={f.tiras}
              rotulo="Tiras/Rolotê"
              singular="Tira"
              aoMudar={(muda) => mudarFicha((ficha) => ({ ...ficha, tiras: muda(ficha.tiras) }))}
            />
          </Secao>
          <Secao titulo="Viés" className="flex-1 xl:rounded-bl-lg">
            <ListaTiras
              tiras={f.vies}
              rotulo="Viés"
              singular="Viés"
              aoMudar={(muda) => mudarFicha((ficha) => ({ ...ficha, vies: muda(ficha.vies) }))}
            />
          </Secao>
        </div>

        {/* Frente e Costas num quadro so, como na folha, com as notas da
            prova. Anexar e anotar e na aba Protótipo: aqui o quadro so mostra. */}
        <Secao titulo="Croqui">
          <div className="border border-outline-variant [&_.croqui-caixa]:w-full">
            <ParDeCroquis
              frente={f.croqui}
              marcacoesFrente={f.marcacoes}
              costas={f.croquiCostas}
              marcacoesCostas={f.marcacoesCostas}
            />
          </div>
        </Secao>

        <Secao titulo="Combinação" className="xl:[contain:size]">
          {/* Do tamanho do quadro do Croqui ao lado: contain:size tira a
              Combinacao da conta da altura da linha, e ela fica com a que o
              croqui der. O texto que passar rola; o teto de caracteres e o
              que cabe na caixa da folha impressa. */}
          <div className="flex flex-col xl:min-h-0 xl:flex-1 xl:[&>div]:min-h-0 xl:[&>div]:flex-1">
          <EditorConteudo
            inicial={f.combinacao}
            aoMudar={(c) => mudarFicha((ficha) => ({ ...ficha, combinacao: c }))}
            dica="Ex.: Preto com viés off white; Marsala com viés preto"
            altura="h-[14rem] overflow-y-auto xl:h-auto xl:min-h-0 xl:flex-1 [&_.ProseMirror]:min-h-full"
            enxuto
            limite={MAXIMO_COMBINACAO}
          />
          </div>
        </Secao>

        {/* Embaixo do croqui e da combinacao: os tecidos, os cuidados e a
            costura de um lado, e as cores de linha, fio e ziper do outro. */}
        <div className="grid min-w-0 grid-cols-1 gap-gutter-sm xl:col-span-2 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
          <div className="flex min-w-0 flex-col gap-gutter-sm">
            {/* Derivado da Base da Protótipo, nunca digitado aqui. */}
            <Secao titulo="Informação de tecidos">
              {f.tecidos.length === 0 ? (
                <Vazio>Os tecidos vêm da Base, na aba Ficha de Protótipo.</Vazio>
              ) : (
                <Tabela
                  rotulo="Informação de tecidos"
                  colunas="2.75rem minmax(7rem,1fr) 4.75rem 4.75rem"
                  titulos={["Nº", "Tecido e composição", "Largura", "Consumo"]}
                  minimo="19.25rem"
                >
                  {f.tecidos.map((t, i) => (
                    <Fragment key={i}>
                      <Fixa className="justify-center tabular-nums">{String(i + 1).padStart(2, "0")}</Fixa>
                      <Fixa>{t.nome === "" ? "" : `${t.nome} — ${t.composicao}`}</Fixa>
                      <Fixa className="justify-end tabular-nums">{formatarMetros(t.larguraM)}</Fixa>
                      <Fixa className="justify-end tabular-nums">{formatarMetros(t.consumoM)}</Fixa>
                    </Fragment>
                  ))}
                </Tabela>
              )}
            </Secao>
            <Secao titulo="Cuidados com a peça">
              <Grade>
                <CelulaArea
                  preto
                  rotulo="Informações de cuidado com a peça"
                  linhas={2}
                  cresce
                  valor={f.informacoesPeca}
                  aoMudar={(v) => mudarFicha((ficha) => ({ ...ficha, informacoesPeca: v }))}
                />
              </Grade>
            </Secao>
            <Secao titulo="Costura" className="flex-1">
              {f.agulhas.length === 0 ? (
                <Vazio>Nenhuma máquina. Use “Máquina” para criar a primeira.</Vazio>
              ) : (
                <Tabela rotulo="Costura" colunas="minmax(0,1fr) minmax(0,1fr) 2.75rem" titulos={["Máquina", "Nº da agulha", ""]} minimo="0">
                  {f.agulhas.map((ag, i) => (
                    <Fragment key={i}>
                      <Entrada
                        preto
                        aria-label={`Máquina ${i + 1}`}
                        value={ag.maquina}
                        placeholder="Ex.: reta"
                        onChange={(e) => mudarAgulha(i, (a) => ({ ...a, maquina: e.target.value }))}
                      />
                      <Entrada
                        preto
                        aria-label={`Agulha da máquina ${i + 1}`}
                        value={ag.agulha}
                        placeholder="Ex.: 11 ponta bola"
                        onChange={(e) => mudarAgulha(i, (a) => ({ ...a, agulha: e.target.value }))}
                      />
                      <Fixa className="justify-center px-0">
                        <BotaoRemover
                          rotulo={`Remover a máquina ${i + 1}${ag.maquina === "" ? "" : `, ${ag.maquina}`}`}
                          onClick={(e) => {
                            mudarFicha((ficha) => ({ ...ficha, agulhas: ficha.agulhas.filter((_, j) => j !== i) }));
                            focarDepois(e, `input[aria-label="Máquina ${Math.max(i, 1)}"]`);
                          }}
                        />
                      </Fixa>
                    </Fragment>
                  ))}
                </Tabela>
              )}
              <BotaoAdicionar onClick={() => mudarFicha((ficha) => ({ ...ficha, agulhas: [...ficha.agulhas, { ...AGULHA_VAZIA }] }))}>
                Máquina
              </BotaoAdicionar>
            </Secao>
          </div>
          {/* Linha, fio e ziper: uma cor de cada por cor de tecido, lado a lado,
              como no pe da folha. */}
          <Secao titulo="Linha, fio e zíper" className="rounded-b-lg xl:rounded-bl-none">
            <div className="grid grid-cols-1 gap-gutter-md lg:grid-cols-3 xl:grid-cols-1">
              {TIPOS_ACABAMENTO.map((tipo) => {
                const nome = NOME_ACABAMENTO[tipo];
                const doTipo = f.acabamentos.map((a, i) => ({ a, i })).filter(({ a }) => a.tipo === tipo);
                return (
                  <div key={tipo} className="flex min-w-0 flex-col gap-gutter-sm">
                    <h3 className="font-body text-label-lg font-semibold text-on-surface">{nome}</h3>
                    {doTipo.length === 0 ? (
                      <Vazio>Sem cor de {nome.toLowerCase()}.</Vazio>
                    ) : (
                      <Tabela
                        rotulo={nome}
                        colunas="minmax(0,1fr) 6.5rem 8rem 2.5rem"
                        titulos={["Cor", "Fornecedor", "Código da cor", ""]}
                        minimo="21rem"
                      >
                        {doTipo.map(({ a, i }, n) => (
                          <Fragment key={i}>
                            <Entrada
                              preto
                              aria-label={`Cor de ${nome.toLowerCase()} ${n + 1}`}
                              value={a.cor}
                              placeholder="Ex.: branco"
                              onChange={(e) => mudarAcabamento(i, (x) => ({ ...x, cor: e.target.value }))}
                            />
                            <Entrada
                              preto
                              className="tabular-nums"
                              aria-label={`Fornecedor da ${nome.toLowerCase()} ${n + 1}`}
                              value={a.fornecedor}
                              placeholder="Ex.: 10"
                              onChange={(e) => mudarAcabamento(i, (x) => ({ ...x, fornecedor: e.target.value }))}
                            />
                            <Entrada
                              preto
                              className="tabular-nums"
                              aria-label={`Código da cor de ${nome.toLowerCase()} ${n + 1}`}
                              value={a.codigoCor}
                              placeholder="Ex.: 996"
                              onChange={(e) => mudarAcabamento(i, (x) => ({ ...x, codigoCor: e.target.value }))}
                            />
                            <Fixa className="justify-center px-0">
                              <BotaoRemover
                                rotulo={`Remover a cor de ${nome.toLowerCase()} ${n + 1}${a.cor === "" ? "" : `, ${a.cor}`}`}
                                onClick={(e) => {
                                  mudarFicha((ficha) => ({ ...ficha, acabamentos: ficha.acabamentos.filter((_, j) => j !== i) }));
                                  focarDepois(e, `input[aria-label="Cor de ${nome.toLowerCase()} ${Math.max(n, 1)}"]`);
                                }}
                              />
                            </Fixa>
                          </Fragment>
                        ))}
                      </Tabela>
                    )}
                    <BotaoAdicionar
                      onClick={() => mudarFicha((ficha) => ({ ...ficha, acabamentos: [...ficha.acabamentos, acabamentoVazio(tipo)] }))}
                    >
                      Cor
                    </BotaoAdicionar>
                  </div>
                );
              })}
            </div>
          </Secao>
        </div>
      </div>
    </Formulario>
  );
}


// A lista fixa de equipamento, onde se marca o que a peca usa, e embaixo os
// nomes que a casa acrescentou pelo "+": esses ja entram usados, entao em vez
// da caixa de marcar tem o campo do nome e o botao de tirar.
function ListaMarcavel({
  titulo,
  singular,
  nomes,
  marcados,
  aoMudar,
}: {
  titulo: string;
  singular: string;
  nomes: readonly string[];
  marcados: readonly string[];
  aoMudar: (muda: (lista: string[]) => string[]) => void;
}) {
  // O indice real vai junto: e por ele que se escreve e se tira o nome.
  const extras = marcados.map((nome, i) => ({ nome, i })).filter(({ nome }) => !nomes.includes(nome));
  return (
    <fieldset className="flex min-w-0 flex-col gap-gutter-sm">
      <legend className="mb-gutter-sm font-body text-label-lg font-semibold text-on-surface">{titulo}</legend>
      <ul className="grid grid-cols-1 border-l border-t border-outline-variant">
        {nomes.map((nome) => (
          <li key={nome} className="border-b border-r border-outline-variant">
            <label className="flex min-h-9 cursor-pointer [@media(pointer:coarse)]:min-h-touch items-center gap-gutter-sm px-gutter-md font-body text-body-md text-on-surface">
              <input
                type="checkbox"
                checked={marcados.includes(nome)}
                onChange={(e) => aoMudar((lista) => marcarNaLista(nomes, lista, nome, e.target.checked))}
                className="size-4 accent-primary"
              />
              {nome}
            </label>
          </li>
        ))}
        {extras.map(({ nome, i }, k) => (
          <li key={i} className="flex items-center border-b border-r border-outline-variant">
            <input
              type="text"
              aria-label={`${singular} acrescentado ${k + 1}`}
              value={nome}
              placeholder="Ex.: Pesponto"
              onChange={(e) => aoMudar((lista) => lista.map((n, j) => (j === i ? e.target.value : n)))}
              className={cn(ENTRADA_CELULA, "min-w-0 flex-1 bg-surface-container-lowest")}
            />
            <BotaoRemover
              rotulo={`Remover ${singular.toLowerCase()} ${nome === "" ? k + 1 : nome}`}
              onClick={() => aoMudar((lista) => lista.filter((_, j) => j !== i))}
            />
          </li>
        ))}
      </ul>
      <BotaoAdicionar onClick={() => aoMudar((lista) => [...lista, ""])}>{singular}</BotaoAdicionar>
    </fieldset>
  );
}

// Varios blocos de tira ou de vies, um debaixo do outro, e o "+" para mais um.
// Com um bloco so ele nao ganha numero nem botao de tirar: e o bloco de sempre.
function ListaTiras({
  rotulo,
  singular,
  tiras,
  aoMudar,
}: {
  rotulo: string;
  singular: string;
  tiras: readonly Tira[];
  aoMudar: (muda: (lista: Tira[]) => Tira[]) => void;
}) {
  return (
    <div className="flex flex-col gap-gutter-sm">
      {tiras.map((tira, i) => (
        <div key={i} className="flex flex-col gap-gutter-xs">
          {tiras.length === 1 ? null : (
            <div className="flex items-center justify-between font-body text-label-lg font-semibold text-on-surface">
              <span>
                {singular} {i + 1}
              </span>
              <BotaoRemover
                rotulo={`Remover ${singular.toLowerCase()} ${i + 1}`}
                onClick={() => aoMudar((lista) => lista.filter((_, j) => j !== i))}
              />
            </div>
          )}
          <BlocoTira
            rotulo={tiras.length === 1 ? rotulo : `${rotulo} ${i + 1}`}
            tira={tira}
            aoMudar={(muda) => aoMudar((lista) => lista.map((t, j) => (j === i ? muda(t) : t)))}
          />
        </div>
      ))}
      <BotaoAdicionar onClick={() => aoMudar((lista) => [...lista, tiraVazia()])}>{singular}</BotaoAdicionar>
    </div>
  );
}

// Tiras/Rolote e Vies: os cinco campos em fila de rotulo e valor, como na
// folha, e em vermelho como nela.
const CAMPOS_TIRA = [
  ["comprimentoLargura", "Comp. e largura"],
  ["sentido", "Sentido"],
  ["tecido", "Tecido"],
  ["aparelho", "Aparelho"],
  ["quantidade", "Quantidade"],
] as const;

function BlocoTira({ rotulo: titulo, tira, aoMudar }: { rotulo: string; tira: Tira; aoMudar: (muda: (t: Tira) => Tira) => void }) {
  return (
    <Grade className="grid-cols-[9rem_minmax(0,1fr)]">
        {CAMPOS_TIRA.map(([campo, rotulo]) => (
          <Fragment key={campo}>
            <span className={cn(ROTULO_CELULA, "flex items-center")}>{rotulo}</span>
            <input
              type="text"
              aria-label={`${titulo}: ${rotulo}`}
              value={tira[campo]}
              onChange={(e) => aoMudar((t) => ({ ...t, [campo]: e.target.value }))}
              className={cn(ENTRADA_CELULA, "bg-surface-container-lowest")}
            />
          </Fragment>
      ))}
    </Grade>
  );
}
