"use client";

import { Fragment } from "react";
import { Croqui } from "@/components/ficha/croqui";
import { BotaoRemover } from "@/components/ficha/folha";
import type { EdicaoPrototipo } from "@/components/ficha/folha-prototipo";
import {
  BotaoAdicionar,
  CelulaData,
  CelulaTexto,
  Entrada,
  Fixa,
  focarDepois,
  Formulario,
  Grade,
  Imagem,
  Secao,
  Tabela,
} from "@/components/ficha/formulario";

/**
 * A Ficha de Protótipo NA TELA (23/12/2026): um formulario com os campos e o
 * tamanho do resto do sistema, na ordem cabecalho, imagens e tecidos. As
 * Alteracoes ficam so no papel, para o lapis. O papel continua sendo a FolhaPrototipo, que so existe impressa;
 * as duas escrevem o mesmo rascunho pelas mesmas funcoes (edicaoDoPrototipo).
 * As pecas sao as de formulario.tsx, as mesmas das outras abas.
 */
export function FormularioPrototipo({ edicao, marca }: { edicao: EdicaoPrototipo; marca: string }) {
  const { f, texto, mudar, mudarGrade, mudarTecido, mudarMetros, adicionarTecido, removerTecido } = edicao;
  return (
    <Formulario titulo={`${marca} · Ficha de Protótipo · ${f.descricao} · ${f.referencia}`}>
      {/* O cabecalho como as tabelas do sistema: rotulo na faixa de cima,
          valor na celula de baixo, fio entre elas. Seis por linha, a
          identificacao da peca em cima e quem e quando embaixo. */}
      <Secao titulo="Cabeçalho">
        <Grade className="grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          <CelulaTexto rotulo="Referência" valor={f.referencia} aoMudar={(v) => mudar("referencia", v)} />
          <CelulaTexto rotulo="Descrição" valor={f.descricao} aoMudar={(v) => mudar("descricao", v)} />
          <CelulaTexto rotulo="Coleção" valor={f.colecao} aoMudar={(v) => mudar("colecao", v)} />
          <CelulaTexto rotulo="Categoria" valor={f.categoria} aoMudar={(v) => mudar("categoria", v)} />
          <CelulaTexto rotulo="Grade" valor={texto("grade")} placeholder="Ex.: 36/38/40" aoMudar={mudarGrade} />
          <CelulaTexto rotulo="Tam. piloto" valor={f.tamanhoPiloto} aoMudar={(v) => mudar("tamanhoPiloto", v)} />

          <CelulaTexto rotulo="Estilista" valor={f.estilista} aoMudar={(v) => mudar("estilista", v)} />
          <CelulaTexto rotulo="Pilotista" valor={f.pilotista} aoMudar={(v) => mudar("pilotista", v)} />
          <CelulaTexto rotulo="Time" valor={f.time} aoMudar={(v) => mudar("time", v)} />
          <CelulaData rotulo="Data de pilotagem" valor={f.dataPilotagem} aoMudar={(v) => mudar("dataPilotagem", v)} />
          <CelulaData rotulo="Data de prova" valor={f.dataProva} aoMudar={(v) => mudar("dataProva", v)} />
          <CelulaTexto rotulo="Ticket de produção" valor={f.ticketProducao} aoMudar={(v) => mudar("ticketProducao", v)} />
        </Grade>
      </Secao>

      {/* As Alteracoes nao estao aqui: sao anotadas a lapis na prova impressa,
          e a folha as imprime sempre, em branco (FolhaPrototipo). */}
      <Secao titulo="Imagens">
        {/* Metade da secao para cada imagem, e a caixa toma a metade inteira:
            todo o campo e area de anotar, sem faixa morta dos lados. A altura
            segue a proporcao da caixa do papel, para a nota cair no mesmo
            ponto ao imprimir. */}
        <div className="grid grid-cols-1 gap-gutter-md md:grid-cols-2 [&_.croqui-caixa]:w-full">
          <Imagem titulo="Frente">
            <Croqui
              retrato
              croqui={f.croqui}
              marcacoes={f.marcacoes}
              rotulo="croqui da frente"
              aoTrocarImagem={(c) => mudar("croqui", c)}
              aoMudarMarcacoes={(m) => mudar("marcacoes", m)}
            />
          </Imagem>
          <Imagem titulo="Costas">
            <Croqui
              retrato
              croqui={f.croquiCostas}
              marcacoes={f.marcacoesCostas}
              rotulo="croqui das costas"
              aoTrocarImagem={(c) => mudar("croquiCostas", c)}
              aoMudarMarcacoes={(m) => mudar("marcacoesCostas", m)}
            />
          </Imagem>
        </div>
      </Secao>

      {/* Os tecidos na mesma tabela do cabecalho: a faixa dos rotulos uma vez
          so, em cima, e uma linha por tecido. No celular a tabela rola de lado
          em vez de virar uma pilha de campos. */}
      <Secao titulo="Tecidos">
        <Tabela
          rotulo="Tecidos"
          colunas="minmax(0,2fr) minmax(0,3fr) minmax(0,1fr) minmax(0,1fr) 3rem"
          titulos={["Tecido", "Composição", "Largura (m)", "Consumo (m)", ""]}
        >
          {f.tecidos.map((tecido, i) => (
            <Fragment key={i}>
              <Entrada aria-label={`Tecido ${i + 1}`} value={tecido.nome} onChange={(e) => mudarTecido(i, "nome", e.target.value)} />
              <Entrada
                aria-label={`Composição do tecido ${i + 1}`}
                value={tecido.composicao}
                placeholder="Ex.: 92% poliéster 8% elastano"
                onChange={(e) => mudarTecido(i, "composicao", e.target.value)}
              />
              <Entrada
                aria-label={`Largura do tecido ${i + 1} (m)`}
                value={texto(`tecido${i}.largura`)}
                placeholder="Ex.: 1,44"
                inputMode="decimal"
                onChange={(e) => mudarMetros(i, "larguraM", `tecido${i}.largura`, e.target.value)}
              />
              <Entrada
                aria-label={`Consumo do tecido ${i + 1} (m)`}
                value={texto(`tecido${i}.consumo`)}
                placeholder="Ex.: 0,30"
                inputMode="decimal"
                onChange={(e) => mudarMetros(i, "consumoM", `tecido${i}.consumo`, e.target.value)}
              />
              <Fixa className="justify-center px-0">
                {/* O primeiro fica: ficha sem tecido nenhum nao tem Base. */}
                {i === 0 ? null : (
                  <BotaoRemover
                    rotulo={`Remover tecido ${i + 1}`}
                    onClick={(e) => {
                      removerTecido(i);
                      focarDepois(e, `input[aria-label="Tecido ${i}"]`);
                    }}
                  />
                )}
              </Fixa>
            </Fragment>
          ))}
        </Tabela>
        <BotaoAdicionar onClick={adicionarTecido}>Tecido</BotaoAdicionar>
      </Secao>
    </Formulario>
  );
}
