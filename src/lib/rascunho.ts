"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";
import {
  acabamentoVazio,
  AGULHA_VAZIA,
  AVIAMENTO_VAZIO,
  comLinhasProntas,
  emBranco,
  MARCACAO_PADRAO,
  MATERIA_PRIMA_VAZIA,
  medidaVazia,
  PARTE_MOLDE_VAZIA,
  imagemAuxiliarVazia,
  PASSO_VAZIO,
  tecidoVazio,
  tiraVazia,
  type FichaTecnica,
  type Marcacao,
} from "@/lib/ficha";
import { limparConteudo } from "@/lib/conteudo";
import { CAMINHO_CROQUI } from "@/lib/croqui-caminho";
import { formatarGrade } from "@/lib/format";
import { itensDaFicha, pontoDePartida, sincronizarPreCusto, type ItensSincronizados } from "@/lib/pre-custo-aviamentos";

// Prefixo antigo mantido no rename: trocar orfanaria todo rascunho ja gravado
// no navegador de quem usa, e nao ha banco de onde recuperar.
const PREFIXO = "atelierflow:ficha:";

// Grade e metragem guardam o texto como foi digitado junto com o valor
// interpretado: sem isso, "36/" vira "36" e come a barra no meio da digitacao,
// e "1," volta como "1". O texto cru mora no rascunho, nao dentro do campo,
// para sobreviver ao recarregar a pagina.
// `base` e o que o Pre Custo e os Aviamentos diziam na ultima sincronizacao;
// ausente, vale o ponto de partida da ficha que o servidor mandou.
export type Rascunho = { ficha: FichaTecnica; textos: Record<string, string>; base?: ItensSincronizados };

// Zero vira campo vazio, nao "0": numero que ninguem digitou nao deve aparecer
// escrito na folha.
const comVirgula = (n: number) => (n === 0 ? "" : String(n).replace(".", ","));

export function textosIniciais(f: FichaTecnica): Record<string, string> {
  const t: Record<string, string> = { grade: f.grade.length === 0 ? "" : formatarGrade(f.grade) };
  f.tecidos.forEach((tecido, i) => {
    t[`tecido${i}.largura`] = comVirgula(tecido.larguraM);
    t[`tecido${i}.consumo`] = comVirgula(tecido.consumoM);
  });
  // Sem isto, a ficha vinda do banco abre com as colunas de numero em branco:
  // a tela le o texto digitado, nao o numero, e o texto nasce vazio.
  f.materiasPrimas.forEach((materia, i) => {
    t[`materia${i}.quantidade`] = comVirgula(materia.quantidade);
    t[`materia${i}.valor`] = comVirgula(materia.valor);
  });
  // A medida e por tamanho, entao a chave leva o nome do tamanho. Prefixo
  // "tam." de proposito: sem ele uma grade com tamanho chamado "molde" ou
  // "tolerancia" sobrescreveria a coluna do molde da mesma linha.
  f.medidas.forEach((medida, i) => {
    t[`medida${i}.tolerancia`] = medida.toleranciaCm === null ? "" : comVirgula(medida.toleranciaCm);
    t[`medida${i}.molde`] = medida.moldeCm === null ? "" : comVirgula(medida.moldeCm);
    for (const [tamanho, cm] of Object.entries(medida.valores)) {
      t[`medida${i}.tam.${tamanho}`] = comVirgula(cm);
    }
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

// O mesmo para as medidas, que precisam varrer por prefixo em vez de listar os
// campos: um deles e por tamanho da grade, e a grade muda. Listados a mao, a
// medida de um tamanho recem-criado ficaria para tras e reapareceria na linha
// seguinte — foi o que ja aconteceu com a largura do tecido.
export function textosSemMedida(textos: Record<string, string>, removido: number): Record<string, string> {
  const r: Record<string, string> = {};
  for (const [chave, valor] of Object.entries(textos)) {
    const parte = /^medida(\d+)\.(.+)$/.exec(chave);
    if (parte === null) {
      r[chave] = valor;
      continue;
    }
    const i = Number(parte[1]);
    if (i === removido) continue;
    r[i > removido ? `medida${i - 1}.${parte[2]}` : chave] = valor;
  }
  return r;
}

/**
 * O Pre Custo e os Aviamentos em dia um com o outro, com o texto digitado das
 * linhas que chegaram. Devolve o mesmo rascunho quando nada mudou.
 */
export function rascunhoSincronizado(r: Rascunho, inicial: FichaTecnica): Rascunho {
  const antes = r.base ?? pontoDePartida(inicial);
  const ficha = sincronizarPreCusto(antes, r.ficha, true);
  const base = itensDaFicha(ficha);
  // Sem contar a linha pronta em branco: gravar um rascunho que ninguem mexeu
  // prenderia neste navegador a ficha de hoje.
  const cheios = (x: ItensSincronizados) => JSON.stringify([x.materiasPrimas, x.aviamentos].map((l) => l.filter((i) => !emBranco(i))));
  if (cheios(base) === cheios(antes)) return r;
  const textos = { ...r.textos };
  ficha.materiasPrimas.forEach((m, i) => {
    if (m.quantidade !== (r.ficha.materiasPrimas[i]?.quantidade ?? 0)) textos[`materia${i}.quantidade`] = comVirgula(m.quantidade);
  });
  return { ficha, textos, base };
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

// `base` e a ficha que o servidor mandou. Rascunho gravado por uma versao
// anterior nao tem os campos que vieram depois, e a tela quebra no primeiro
// .length de um array que ainda nao existia — tela branca, rascunho perdido,
// e nada na interface explicando. Completar pela base fecha a classe inteira:
// campo novo no schema nao exige lembrar de uma linha aqui.
export function reviver(bruto: string, base: FichaTecnica): Rascunho | null {
  try {
    const o = JSON.parse(bruto) as Rascunho;
    if (typeof o !== "object" || o === null || typeof o.ficha !== "object" || o.ficha === null) return null;
    o.ficha = { ...base, ...o.ficha };
    // Date nao sobrevive ao JSON: volta como string ISO.
    for (const campo of ["dataPilotagem", "dataProva", "dataLiberacao"] as const) {
      const v = o.ficha[campo] as unknown;
      o.ficha[campo] = typeof v === "string" ? new Date(v) : null;
    }
    // Rascunho gravado antes de existir marcacao no croqui, ou antes dela ter
    // texto e cor: sem completar, o schema recusaria o que a pessoa ja criou.
    o.ficha.marcacoes = (o.ficha.marcacoes ?? []).map((m) => ({ ...MARCACAO_PADRAO, ...m }) as Marcacao);
    o.ficha.marcacoesCostas = (o.ficha.marcacoesCostas ?? []).map((m) => ({ ...MARCACAO_PADRAO, ...m }) as Marcacao);
    // O mesmo um nivel abaixo: a mescla de topo troca a lista inteira ou
    // mantem a antiga, mas nao alcanca dentro dela. Item gravado antes de um
    // campo existir chega sem ele e derruba a tela no primeiro uso.
    o.ficha.tecidos = (o.ficha.tecidos ?? []).map((t) => ({ ...tecidoVazio(), ...t }));
    o.ficha.partesMolde = (o.ficha.partesMolde ?? []).map((pm) => ({ ...PARTE_MOLDE_VAZIA, ...pm }));
    o.ficha.materiasPrimas = (o.ficha.materiasPrimas ?? []).map((m) => ({ ...MATERIA_PRIMA_VAZIA, ...m }));
    // valores vem copiado, nao pela referencia do molde: um mapa so
    // compartilhado entre as linhas faria digitar numa escrever na outra.
    o.ficha.medidas = (o.ficha.medidas ?? []).map((m) => ({
      ...medidaVazia(),
      ...m,
      valores: { ...(m.valores ?? {}) },
    }));
    o.ficha.passos = (o.ficha.passos ?? []).map((p) => ({ ...PASSO_VAZIO, ...p }));
    // marcacoes copiadas, nao pela referencia do molde: uma lista so
    // compartilhada faria anotar numa foto escrever na outra.
    o.ficha.imagens = (o.ficha.imagens ?? []).map((i) => ({
      ...imagemAuxiliarVazia(),
      ...i,
      marcacoes: [...(i.marcacoes ?? [])].map((m) => ({ ...MARCACAO_PADRAO, ...m }) as Marcacao),
    }));
    o.ficha.aviamentos = (o.ficha.aviamentos ?? []).map((a) => ({ ...AVIAMENTO_VAZIO, ...a }));
    o.ficha.agulhas = (o.ficha.agulhas ?? []).map((a) => ({ ...AGULHA_VAZIA, ...a }));
    o.ficha.acabamentos = (o.ficha.acabamentos ?? []).map((a) => ({ ...acabamentoVazio("linha"), ...a }));
    // Rascunho de antes de 28/12/2026 guarda a tira como um bloco so, e nao
    // como lista: o bloco vira a primeira linha.
    const emLista = (v: unknown) =>
      (Array.isArray(v) ? v : typeof v === "object" && v !== null ? [v] : []).map((t) => ({ ...tiraVazia(), ...t }));
    o.ficha.tiras = emLista(o.ficha.tiras);
    o.ficha.vies = emLista(o.ficha.vies);
    // Nome fora da lista fixa agora e valido (o "+" da tela); so o que nem
    // texto e sai, senao o schema recusaria a ficha inteira.
    o.ficha.calcadores = (o.ficha.calcadores ?? []).filter((c) => typeof c === "string");
    o.ficha.gabaritos = (o.ficha.gabaritos ?? []).filter((g) => typeof g === "string");
    // Rascunho gravado quando o croqui era data URL no proprio rascunho: a
    // imagem nao existe em disco e o schema a recusaria, travando o salvar
    // sem dizer por que. Perde-se o croqui, nao a ficha — e preciso anexar
    // de novo, agora para valer.
    if (o.ficha.croqui !== null && !CAMINHO_CROQUI.test(o.ficha.croqui?.url ?? "")) o.ficha.croqui = null;
    if (o.ficha.croquiCostas !== null && !CAMINHO_CROQUI.test(o.ficha.croquiCostas?.url ?? "")) o.ficha.croquiCostas = null;
    // A Combinacao e documento rico e vem do localStorage, que qualquer script
    // da pagina escreve: ela nao tem conserto por caminho de arquivo como o
    // croqui, e sim pelo mesmo limpador do servidor. Sem isto um rascunho
    // forjado poria no <img> e no <a> da tela o que quisesse.
    o.ficha.combinacao = limparConteudo(o.ficha.combinacao);
    // Os textos tambem: a tela le o que foi digitado, nao o numero da ficha,
    // e um rascunho sem as chaves novas abre os campos vazios — mostrando o
    // placeholder, que parece dado preenchido e nao e. O digitado ganha do
    // semeado, inclusive campo que a pessoa apagou de proposito.
    return {
      ficha: o.ficha,
      textos: { ...textosIniciais(o.ficha), ...(o.textos ?? {}) },
      ...(Array.isArray(o.base?.materiasPrimas) && Array.isArray(o.base?.aviamentos) ? { base: o.base } : {}),
    };
  } catch {
    // Rascunho corrompido nao pode derrubar a pagina: perde-se o rascunho,
    // nao o acesso a ficha.
    return null;
  }
}

// `sincroniza`: esta pessoa mexe no Pre Custo ou nos Aviamentos. Quem nao mexe
// em nenhum dos dois ve a ficha como esta gravada.
export function useRascunho(chave: string, fichaInicial: FichaTecnica, sincroniza: boolean) {
  const emDia = useCallback(
    (r: Rascunho) => (sincroniza ? rascunhoSincronizado(r, fichaInicial) : r),
    [sincroniza, fichaInicial],
  );
  const inicial = useMemo<Rascunho>(
    () => emDia({ ficha: fichaInicial, textos: textosIniciais(fichaInicial) }),
    [fichaInicial, emDia],
  );

  // useSyncExternalStore em vez de ler no efeito: ele ja trata o servidor nao
  // ter localStorage, sem divergencia de hidratacao.
  const bruto = useSyncExternalStore(
    assinar,
    useCallback(() => ler(chave), [chave]),
    () => null,
  );

  // Toda lista com "+ Adicionar" abre com uma linha pronta para preencher. Na
  // leitura, e nao na gravacao: assim remover a ultima linha deixa outra no
  // lugar, e a ficha gravada nao ganha linha que ninguem escreveu.
  const rascunho = useMemo(() => {
    const r = bruto === null ? inicial : (reviver(bruto, inicial.ficha) ?? inicial);
    return { ...r, ficha: comLinhasProntas(r.ficha) };
  }, [bruto, inicial]);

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
    (muda: (atual: Rascunho) => Rascunho) => {
      const proximo = muda(rascunho);
      // Linha que entra ou sai desloca as outras: sincroniza antes e depois,
      // para um nome corrigido na linha 2 nao se confundir com a 3 removida.
      const linhas = ({ ficha }: Rascunho) => `${ficha.materiasPrimas.length}/${ficha.aviamentos.length}`;
      gravar(linhas(proximo) === linhas(rascunho) ? proximo : emDia(muda(emDia(rascunho))));
    },
    [gravar, rascunho, emDia],
  );

  // Chamado ao trocar de aba, salvar e imprimir, e nao a cada tecla: "LINHA"
  // no meio de "LINHA 120" casaria com a linha errada.
  const sincronizar = useCallback(() => {
    const r = emDia(rascunho);
    if (r !== rascunho) gravar(r);
    return r;
  }, [gravar, rascunho, emDia]);

  return [rascunho, atualizar, sincronizar] as const;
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
