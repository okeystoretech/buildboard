"use client";

import { AvisoVazio, CabecalhoFolha, ENTRADA, Faixa, RESULTADO, VALOR, ValorImpresso } from "@/components/ficha/folha";
import { diferencaDoMolde, interpretarDecimal, medidaDoPiloto, sinalDaDiferenca } from "@/lib/ficha";
import { formatarCm, formatarDiferencaCm, semUnidade } from "@/lib/format";
import { FormularioMedidasMolde } from "@/components/ficha/formulario-medidas-molde";
import type { Rascunho } from "@/lib/rascunho";
import { cn } from "@/lib/utils";

// Aba 6 da planilha. As partes sao as mesmas da aba Medidas — a planilha
// repete as onze linhas em duas folhas porque uma folha nao enxerga a outra —
// entao aqui elas sao so lidas, e o unico campo e a medida tirada no molde.
// "Piloto" e "Diferenca" nao sao campos: piloto e a medida da peca pronta no
// tamanho piloto e diferenca e a subtracao das duas. Guardados, seriam numeros
// livres para discordar da coluna de onde a costureira os le.
// A diferenca e a excecao, e e o semaforo da planilha: vermelho quando o molde
// esta maior que a peca pronta, azul quando esta menor, cinza quando batem.
// Tokens do sistema e nao o hex da planilha, porque isto e texto sobre a
// superficie do sistema e tem que sobreviver ao tema noturno e ao papel.
// A cor nunca anda sozinha: o sinal vai escrito no numero (-0,2 / +0,7 / 0),
// entao quem nao distingue as cores le a mesma coisa.
export const TINTA_DIFERENCA: Record<ReturnType<typeof sinalDaDiferenca>, string> = {
  negativa: "text-preenchido",
  zero: "text-on-surface-variant",
  positiva: "text-primary",
};

const CELULA = "border border-outline-variant p-0 align-middle";
const SAIDA = "border border-outline-variant px-gutter-sm py-2 text-right align-middle";
const TITULO =
  "border border-outline-variant bg-surface-container px-gutter-sm py-2 font-body text-label-lg text-on-surface text-left";

export function FolhaMedidasMolde({
  rascunho,
  atualizar,
}: {
  rascunho: Rascunho;
  atualizar: (muda: (atual: Rascunho) => Rascunho) => void;
}) {
  const edicao = edicaoDoMolde(rascunho, atualizar);
  const { f, texto, linhas, mudarMolde } = edicao;

  return (
    <>
      <FormularioMedidasMolde edicao={edicao} />
      <div className="hidden print:contents">
        <CabecalhoFolha marca={f.marca} ficha={f} />

        <section className="flex flex-col border border-outline-variant">
          <Faixa>Medidas do molde</Faixa>
          {linhas.length === 0 ? (
            <AvisoVazio>
              Nenhuma parte medida. As partes desta folha são as mesmas da aba Medidas, tabela da peça pronta — crie-as
              lá e elas aparecem aqui para receber a medida do molde.
            </AvisoVazio>
          ) : (
            <div className="overflow-x-auto papel:overflow-visible">
              <table className="w-full border-collapse">
                <caption className="sr-only">
                  Medidas do molde: a medida tirada no molde, a da peça piloto e a diferença entre as duas, em
                  centímetros
                </caption>
                <thead>
                  <tr>
                    <th scope="col" className={cn(TITULO, "w-[5rem]")}>
                      Cód.
                    </th>
                    <th scope="col" className={TITULO}>
                      Partes medidas
                    </th>
                    <th scope="col" className={cn(TITULO, "w-[8rem] text-right")}>
                      Molde
                    </th>
                    {/* O tamanho vai no cabecalho: sem ele a coluna "Piloto" nao
                        diz de qual tamanho e o numero que esta embaixo dela. */}
                    <th scope="col" className={cn(TITULO, "w-[8rem] text-right")}>
                      Piloto{f.tamanhoPiloto === "" ? "" : ` (tam ${f.tamanhoPiloto})`}
                    </th>
                    <th scope="col" className={cn(TITULO, "w-[8rem] text-right")}>
                      Diferença
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {linhas.map(({ medida, i }) => (
                    <tr key={i}>
                      <td className="border border-outline-variant px-gutter-sm py-2 font-body text-body-md text-on-surface tabular-nums">
                        {medida.codigo}
                      </td>
                      <td className="border border-outline-variant px-gutter-sm py-2 font-body text-body-md text-on-surface">
                        {medida.nome}
                      </td>
                      <td className={CELULA}>
                        <input
                          type="text"
                          inputMode="decimal"
                          value={texto(`medida${i}.molde`)}
                          placeholder="Ex.: 18,2 cm"
                          aria-label={`Medida no molde de ${medida.nome === "" ? `linha ${i + 1}` : medida.nome}, em centímetros`}
                          onChange={(e) => mudarMolde(i, e.target.value)}
                          // Ao voltar ao campo a unidade sai, para a pessoa
                          // digitar sobre o numero e nao sobre o "cm". So o
                          // texto na tela muda; a medida guardada nao.
                          onFocus={() => {
                            const atual = texto(`medida${i}.molde`);
                            const limpo = semUnidade(atual);
                            if (limpo !== atual) mudarMolde(i, limpo);
                          }}
                          onBlur={() => {
                            // Mesma regra da aba Medidas: a unidade volta no
                            // campo ao sair dele, e campo em branco fica branco.
                            if (texto(`medida${i}.molde`).trim() !== "" && medida.moldeCm !== null) {
                              mudarMolde(i, formatarCm(medida.moldeCm));
                            }
                          }}
                          className={cn(ENTRADA, VALOR, "text-right tabular-nums", "print:hidden")}
                        />
                        <ValorImpresso valor={texto(`medida${i}.molde`)} className={cn(VALOR, "text-right tabular-nums")} />
                      </td>
                      {/* Saida, nao entrada: este numero e a medida da peca
                          pronta no tamanho piloto, digitada na aba Medidas. Um
                          input aqui convidaria a digitar por cima dela. */}
                      <td className={SAIDA}>
                        <output className={cn("font-body text-body-md tabular-nums", VALOR, RESULTADO)}>
                          {formatarCm(medidaDoPiloto(medida, f.tamanhoPiloto))}
                        </output>
                      </td>
                      <td className={cn(SAIDA, "bg-surface-container-lowest")}>
                        <output
                          className={cn(
                            "font-body text-body-md tabular-nums",
                            RESULTADO,
                            TINTA_DIFERENCA[sinalDaDiferenca(diferencaDoMolde(medida, f.tamanhoPiloto))],
                          )}
                        >
                          {formatarDiferencaCm(diferencaDoMolde(medida, f.tamanhoPiloto))}
                        </output>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </>
  );
}

// A edicao da aba, que a folha e o formulario da tela dividem.
export function edicaoDoMolde(rascunho: Rascunho, atualizar: (muda: (atual: Rascunho) => Rascunho) => void) {
  const f = rascunho.ficha;
  const texto = (k: string) => rascunho.textos[k] ?? "";

  // So a peca pronta tem molde: as outras tabelas da aba Medidas sao medida de
  // corte e de franzido, que nao existem como parte do molde.
  const linhas = f.medidas.map((medida, i) => ({ medida, i })).filter((l) => l.medida.grupo === "pronta");

  const mudarMolde = (i: number, valor: string) =>
    atualizar((a) => ({
      ...a,
      textos: { ...a.textos, [`medida${i}.molde`]: valor },
      ficha: {
        ...a.ficha,
        medidas: a.ficha.medidas.map((m, j) => {
          if (j !== i) return m;
          const cm = interpretarDecimal(valor);
          // Zero e campo em branco, nao medida de zero centimetro: sem isso a
          // diferenca nasceria valendo a medida inteira da peca.
          return { ...m, moldeCm: cm === 0 ? null : cm };
        }),
      },
    }));
  return { f, texto, linhas, mudarMolde };
}

export type EdicaoMolde = ReturnType<typeof edicaoDoMolde>;
