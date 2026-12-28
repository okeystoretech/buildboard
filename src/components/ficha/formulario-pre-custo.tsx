"use client";

import { Fragment } from "react";
import { BotaoRemover } from "@/components/ficha/folha";
import type { EdicaoPreCusto } from "@/components/ficha/folha-pre-custo";
import { BotaoAdicionar, CabecalhoResumo, Entrada, Fixa, focarDepois, Formulario, Secao, Tabela, Vazio } from "@/components/ficha/formulario";
import { totalDaLinha } from "@/lib/ficha";
import { formatarReais } from "@/lib/format";
import { marcaPorNome } from "@/lib/marcas";

// Um veu do secondary-container sobre o branco da celula: o olho acha a coluna
// do total e as linhas de soma. Veu (imagem) e nao cor de fundo translucida,
// que deixaria passar o azul do fio que a Tabela pinta atras das celulas.
const DESTAQUE = "bg-[linear-gradient(hsl(var(--secondary-container)/0.45),hsl(var(--secondary-container)/0.45))]";

/**
 * O Pre Custo NA TELA: a tabela das materias-primas e os totais embaixo. Tudo
 * preto, como na folha: custo nao identifica a peca, e o vermelho da planilha
 * e de identificacao. Os totais sao conta, nao digitacao: saem em negrito e
 * sem campo.
 */
export function FormularioPreCusto({ edicao }: { edicao: EdicaoPreCusto }) {
  const { f, texto, mudarNome, mudarNumero, escreverEmReais, limparUnidade, adicionar, remover, total, sugerido, formatarFator } = edicao;
  const marca = marcaPorNome(f.marca);
  const totalLinha = (rotulo: string, valor: number, detalhe?: string) => (
    <>
      <Fixa className={`col-span-3 justify-end gap-gutter-xs font-semibold ${DESTAQUE}`}>
        {rotulo}
        {detalhe === undefined ? null : <span className="font-normal text-on-surface-variant tabular-nums">{detalhe}</span>}
      </Fixa>
      <Fixa className={`justify-end font-semibold tabular-nums ${DESTAQUE}`}>{formatarReais(valor)}</Fixa>
      <Fixa className={DESTAQUE} />
    </>
  );
  return (
    <Formulario titulo={`${f.marca} · Pré Custo · ${f.descricao} · ${f.referencia}`}>
      <CabecalhoResumo referencia={f.referencia} descricao={f.descricao} />
      <Secao titulo="Matérias-primas">
        {f.materiasPrimas.length === 0 ? (
          <Vazio>Nenhuma matéria-prima listada. O total da peça sai da soma destas linhas.</Vazio>
        ) : (
          <Tabela
            rotulo="Matérias-primas"
            colunas="minmax(0,1fr) 9rem 9rem 9rem 3rem"
            titulos={["Matéria-prima", "Quantidade", "Valor", "Total", ""]}
          >
            {f.materiasPrimas.map((materia, i) => (
              <Fragment key={i}>
                <Entrada
                  preto
                  aria-label={`Matéria-prima da linha ${i + 1}`}
                  value={materia.nome}
                  placeholder="Ex.: entretela"
                  onChange={(e) => mudarNome(i, e.target.value)}
                />
                <Entrada
                  preto
                  className="text-right tabular-nums"
                  inputMode="decimal"
                  aria-label={`Quantidade da linha ${i + 1}`}
                  value={texto(`materia${i}.quantidade`)}
                  placeholder="Ex.: 1,74"
                  onChange={(e) => mudarNumero(i, "quantidade", e.target.value)}
                />
                <Entrada
                  preto
                  className="text-right tabular-nums"
                  inputMode="decimal"
                  aria-label={`Valor unitário da linha ${i + 1}, em reais`}
                  value={texto(`materia${i}.valor`)}
                  placeholder="Ex.: R$ 8,00"
                  onChange={(e) => mudarNumero(i, "valor", e.target.value)}
                  onFocus={limparUnidade(i)}
                  onBlur={escreverEmReais(i, materia.valor)}
                />
                {/* Saida, nao entrada: quantidade vezes valor. */}
                <Fixa className={`justify-end font-semibold tabular-nums ${DESTAQUE}`}>
                  <output>{formatarReais(totalDaLinha(materia))}</output>
                </Fixa>
                <Fixa className="justify-center px-0">
                  <BotaoRemover
                    rotulo={`Remover a linha ${i + 1}${materia.nome === "" ? "" : `, ${materia.nome}`}`}
                    onClick={(e) => {
                      remover(i);
                      focarDepois(e, `input[aria-label="Matéria-prima da linha ${Math.max(i, 1)}"]`);
                    }}
                  />
                </Fixa>
              </Fragment>
            ))}
            {totalLinha("Pré Custo Total", total)}
            {sugerido === null ? null : (
              <>
                {totalLinha("Atacado sugerido", sugerido.atacado, `(custo × ${formatarFator(marca?.atacado)})`)}
                {totalLinha("Varejo sugerido", sugerido.varejo, `(custo × ${formatarFator(marca?.varejo)})`)}
              </>
            )}
          </Tabela>
        )}
        <BotaoAdicionar onClick={adicionar}>Matéria-prima</BotaoAdicionar>
      </Secao>
    </Formulario>
  );
}
