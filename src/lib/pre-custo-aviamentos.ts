// O Pre Custo e os Aviamentos listam, em boa parte, as mesmas coisas: um diz
// quanto custam, o outro como se compram. Desde 29/12/2026 (pedido da casa) o
// que entra numa lista entra na outra. A ligacao e o nome, sem coluna nova: as
// duas continuam sendo tabelas independentes, e conta pura, que o portao
// scripts/checks/pre-custo-aviamentos.ts exercita sem banco.
import { normalizar } from "@/lib/busca";
import { AVIAMENTO_VAZIO, emBranco, type FichaTecnica } from "@/lib/ficha";

type Item<Q> = { nome: string; quantidade: Q };
/** O que as duas listas diziam na ultima sincronizacao: e contra isto que se sabe o que e novo. */
export type ItensSincronizados = { materiasPrimas: Item<number>[]; aviamentos: Item<string>[] };

export const itensDaFicha = (f: Pick<FichaTecnica, "materiasPrimas" | "aviamentos">): ItensSincronizados => ({
  materiasPrimas: f.materiasPrimas.map(({ nome, quantidade }) => ({ nome, quantidade })),
  aviamentos: f.aviamentos.map(({ nome, quantidade }) => ({ nome, quantidade })),
});

/**
 * O ponto de partida de uma ficha que nunca foi sincronizada. Com uma das duas
 * listas vazia, tudo da outra e novo e entra. Com as duas preenchidas, ja sao
 * trabalho de alguem, com nomes que nao casam ("ETIQ. + SACO" e "Etiqueta"):
 * misturar as duas encheria de linha repetida uma ficha pronta, entao so o que
 * mudar dali em diante atravessa.
 */
export function pontoDePartida(f: Pick<FichaTecnica, "materiasPrimas" | "aviamentos">): ItensSincronizados {
  const vazia = (lista: readonly { nome: string }[]) => lista.every((x) => x.nome.trim() === "");
  if (vazia(f.materiasPrimas) || vazia(f.aviamentos)) return { materiasPrimas: [], aviamentos: [] };
  return itensDaFicha(f);
}

// A chave conta a repeticao: dois "Botao" sao "botao#0" e "botao#1", e o
// segundo tambem atravessa.
function chaves(lista: readonly { nome: string }[]): string[] {
  const vistos = new Map<string, number>();
  return lista.map((x) => {
    const nome = normalizar(x.nome.trim());
    if (nome === "") return "";
    const n = vistos.get(nome) ?? 0;
    vistos.set(nome, n + 1);
    return `${nome}#${n}`;
  });
}

/**
 * A quantidade do aviamento como numero, ou null se nao da para saber. O campo
 * e texto livre: "2", "2 und" e "0,30 m" viram numero. "30 cm" nao vira — o
 * pre-custo multiplica por preco de unidade ou de metro.
 */
export function quantidadeEmNumero(texto: string): number | null {
  const m = /^(\d+(?:[.,]\d+)?)\s*(?:m|und?|unid\w*)?\.?$/i.exec(texto.trim());
  return m === null ? null : Number(m[1].replace(",", "."));
}
const quantidadeEmTexto = (n: number) => (n === 0 ? "" : String(n).replace(".", ","));

/**
 * Leva o novo de `de` para `para`: linha nova entra no fim (ou na linha pronta
 * em branco), nome corrigido corrige o par, e quantidade mudada so acompanha
 * enquanto as duas diziam o mesmo. Remover nao atravessa: a outra linha tem
 * preco ou codigo que so quem cuida dela pode jogar fora.
 */
function levar<A extends { nome: string; quantidade: unknown }, B extends { nome: string }>(
  base: readonly { nome: string; quantidade: unknown }[],
  de: readonly A[],
  para: readonly B[],
  renomear: boolean,
  criar: (a: A) => B,
  acompanhar: (b: B, a: A, antes: unknown) => B,
): B[] {
  const saida = [...para];
  const [kBase, kDe] = [chaves(base), chaves(de)];
  de.forEach((a, i) => {
    const k = kDe[i];
    if (k === "") return;
    const kPara = chaves(saida);
    const par = kPara.indexOf(k);
    const antes = kBase.indexOf(k);
    if (antes >= 0) {
      if (par >= 0 && base[antes].quantidade !== a.quantidade) saida[par] = acompanhar(saida[par], a, base[antes].quantidade);
      return;
    }
    if (par >= 0) return;
    // Mesmo tamanho e o nome antigo sumiu: a pessoa corrigiu a linha, nao
    // trocou uma por outra.
    const antigo = renomear && base.length === de.length ? kBase[i] : "";
    const corrigida = antigo !== "" && !kDe.includes(antigo) ? kPara.indexOf(antigo) : -1;
    if (corrigida >= 0) {
      saida[corrigida] = { ...saida[corrigida], nome: a.nome.trim() };
      return;
    }
    const pronta = saida.findIndex((b) => emBranco(b));
    saida.splice(pronta >= 0 ? pronta : saida.length, pronta >= 0 ? 1 : 0, criar(a));
  });
  return saida;
}

/**
 * As duas listas sincronizadas. `renomear` e da tela, que ve uma mudanca de
 * cada vez; o servidor compara duas gravacoes inteiras, onde "tirei uma e pus
 * outra" se parece com "corrigi o nome", e na duvida acrescenta.
 */
export function sincronizarPreCusto(antes: ItensSincronizados, f: FichaTecnica, renomear: boolean): FichaTecnica {
  const aviamentos = levar(
    antes.materiasPrimas,
    f.materiasPrimas,
    f.aviamentos,
    renomear,
    (m) => ({ ...AVIAMENTO_VAZIO, nome: m.nome.trim(), quantidade: quantidadeEmTexto(m.quantidade) }),
    (av, m, era) => {
      const igual = av.quantidade.trim() === "" || quantidadeEmNumero(av.quantidade) === era;
      if (!igual) return av;
      // So o numero troca: "1 und" vira "2 und".
      const novo = quantidadeEmTexto(m.quantidade);
      return { ...av, quantidade: av.quantidade.trim() === "" || novo === "" ? novo : av.quantidade.trim().replace(/^[\d.,]+/, novo) };
    },
  );
  const materiasPrimas = levar(
    antes.aviamentos,
    f.aviamentos,
    f.materiasPrimas,
    renomear,
    (av) => ({ nome: av.nome.trim(), quantidade: quantidadeEmNumero(av.quantidade) ?? 0, valor: 0 }),
    (m, av, era) => {
      const agora = quantidadeEmNumero(av.quantidade);
      const igual = m.quantidade === 0 || m.quantidade === quantidadeEmNumero(String(era));
      return agora === null || !igual ? m : { ...m, quantidade: agora };
    },
  );
  return { ...f, aviamentos, materiasPrimas };
}
