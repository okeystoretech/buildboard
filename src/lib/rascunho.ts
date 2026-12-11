"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";
import { CAMINHO_CROQUI, MARCACAO_PADRAO, type FichaTecnica, type Marcacao } from "@/lib/ficha";
import { formatarGrade } from "@/lib/format";

// Prefixo antigo mantido no rename: trocar orfanaria todo rascunho ja gravado
// no navegador de quem usa, e nao ha banco de onde recuperar.
const PREFIXO = "atelierflow:ficha:";

// Grade e metragem guardam o texto como foi digitado junto com o valor
// interpretado: sem isso, "36/" vira "36" e come a barra no meio da digitacao,
// e "1," volta como "1". O texto cru mora no rascunho, nao dentro do campo,
// para sobreviver ao recarregar a pagina.
export type Rascunho = { ficha: FichaTecnica; textos: Record<string, string> };

export function textosIniciais(f: FichaTecnica): Record<string, string> {
  const metro = (n: number) => (n === 0 ? "" : String(n).replace(".", ","));
  const t: Record<string, string> = { grade: f.grade.length === 0 ? "" : formatarGrade(f.grade) };
  f.tecidos.forEach((tecido, i) => {
    t[`tecido${i}.largura`] = metro(tecido.larguraM);
    t[`tecido${i}.consumo`] = metro(tecido.consumoM);
  });
  return t;
}

// As chaves de texto sao por indice do tecido. Ao remover um tecido do meio,
// os seguintes sobem: sem este ajuste a largura digitada migra para o tecido
// errado e o rascunho passa a mentir.
export function textosSemTecido(
  textos: Record<string, string>,
  removido: number,
  total: number,
): Record<string, string> {
  const r = { ...textos };
  for (let j = removido; j < total - 1; j++) {
    r[`tecido${j}.largura`] = textos[`tecido${j + 1}.largura`] ?? "";
    r[`tecido${j}.consumo`] = textos[`tecido${j + 1}.consumo`] ?? "";
  }
  delete r[`tecido${total - 1}.largura`];
  delete r[`tecido${total - 1}.consumo`];
  return r;
}

const ouvintes = new Set<() => void>();
function assinar(aviso: () => void) {
  ouvintes.add(aviso);
  // Outra aba editando a mesma ficha tambem conta.
  const externo = () => aviso();
  window.addEventListener("storage", externo);
  return () => {
    ouvintes.delete(aviso);
    window.removeEventListener("storage", externo);
  };
}

function ler(chave: string): string | null {
  try {
    return window.localStorage.getItem(PREFIXO + chave);
  } catch {
    // Modo privado ou storage bloqueado: o formulario segue em memoria.
    return null;
  }
}

function reviver(bruto: string): Rascunho | null {
  try {
    const o = JSON.parse(bruto) as Rascunho;
    if (typeof o !== "object" || o === null || typeof o.ficha !== "object") return null;
    // Date nao sobrevive ao JSON: volta como string ISO.
    for (const campo of ["dataPilotagem", "dataProva"] as const) {
      const v = o.ficha[campo] as unknown;
      o.ficha[campo] = typeof v === "string" ? new Date(v) : null;
    }
    // Rascunho gravado antes de existir marcacao no croqui, ou antes dela ter
    // texto e cor: sem completar, o schema recusaria o que a pessoa ja criou.
    o.ficha.marcacoes = (o.ficha.marcacoes ?? []).map((m) => ({ ...MARCACAO_PADRAO, ...m }) as Marcacao);
    // Rascunho gravado quando o croqui era data URL no proprio rascunho: a
    // imagem nao existe em disco e o schema a recusaria, travando o salvar
    // sem dizer por que. Perde-se o croqui, nao a ficha — e preciso anexar
    // de novo, agora para valer.
    if (o.ficha.croqui !== null && !CAMINHO_CROQUI.test(o.ficha.croqui?.url ?? "")) o.ficha.croqui = null;
    return { ficha: o.ficha, textos: o.textos ?? {} };
  } catch {
    // Rascunho corrompido nao pode derrubar a pagina: perde-se o rascunho,
    // nao o acesso a ficha.
    return null;
  }
}

export function useRascunho(chave: string, fichaInicial: FichaTecnica) {
  const inicial = useMemo<Rascunho>(
    () => ({ ficha: fichaInicial, textos: textosIniciais(fichaInicial) }),
    [fichaInicial],
  );

  // useSyncExternalStore em vez de ler no efeito: ele ja trata o servidor nao
  // ter localStorage, sem divergencia de hidratacao.
  const bruto = useSyncExternalStore(
    assinar,
    useCallback(() => ler(chave), [chave]),
    () => null,
  );

  const rascunho = useMemo(() => (bruto === null ? inicial : (reviver(bruto) ?? inicial)), [bruto, inicial]);

  const gravar = useCallback(
    (proximo: Rascunho) => {
      try {
        window.localStorage.setItem(PREFIXO + chave, JSON.stringify(proximo));
      } catch {
        // Cota cheia: nada a fazer alem de nao quebrar.
      }
      for (const aviso of ouvintes) aviso();
    },
    [chave],
  );

  const atualizar = useCallback(
    (muda: (atual: Rascunho) => Rascunho) => gravar(muda(rascunho)),
    [gravar, rascunho],
  );

  return [rascunho, atualizar] as const;
}


// Chamado so depois de gravar ficha nova: sem isto o rascunho da marca fica no
// navegador e a proxima ficha daquela marca abriria com a anterior dentro.
export function limparRascunho(chave: string) {
  try {
    window.localStorage.removeItem(PREFIXO + chave);
  } catch {
    // Storage bloqueado: nao ha rascunho para limpar.
  }
  for (const aviso of ouvintes) aviso();
}
