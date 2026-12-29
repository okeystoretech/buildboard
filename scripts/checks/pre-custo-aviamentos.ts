// O Pre Custo e os Aviamentos se alimentam um do outro desde 29/12/2026. O que
// quebra calado aqui: linha repetida, codigo ou preco colado no item errado, e
// linha recusada que volta sozinha. A conta e pura, entao se confere sem banco.
import { ler } from "../ler";
import { AVIAMENTO_VAZIO, FICHA_EXEMPLO, FichaTecnicaSchema, MATERIA_PRIMA_VAZIA, RASCUNHO_VAZIO, type FichaTecnica } from "@/lib/ficha";
import { itensDaFicha, pontoDePartida, quantidadeEmNumero, sincronizarPreCusto } from "@/lib/pre-custo-aviamentos";
import { rascunhoSincronizado, textosIniciais } from "@/lib/rascunho";

const falhas: string[] = [];
const igual = (achado: unknown, esperado: unknown, o_que: string) => {
  const [a, e] = [JSON.stringify(achado), JSON.stringify(esperado)];
  if (a !== e) falhas.push(`${o_que}: esperava ${e}, veio ${a}`);
};
const mp = (nome: string, quantidade = 1, valor = 2) => ({ nome, quantidade, valor });
const av = (nome: string, quantidade = "1", codigo = "") => ({ ...AVIAMENTO_VAZIO, nome, quantidade, codigo });
const ficha = (materiasPrimas: ReturnType<typeof mp>[], aviamentos: FichaTecnica["aviamentos"]): FichaTecnica => ({
  ...RASCUNHO_VAZIO,
  materiasPrimas,
  aviamentos,
});
const nomes = (l: readonly { nome: string }[]) => l.map((x) => x.nome);

// 1. Uma lista vazia recebe a outra inteira, nas duas direcoes, e a linha
// pronta em branco da tela e a que recebe a primeira.
const f1 = ficha([mp("ELASTEX", 0.3), mp("COSTURA")], [{ ...AVIAMENTO_VAZIO }]);
const s1 = sincronizarPreCusto(pontoDePartida(f1), f1, true);
igual(s1.aviamentos.map((a) => [a.nome, a.quantidade]), [["ELASTEX", "0,3"], ["COSTURA", "1"]], "pre-custo -> aviamentos");
igual(s1.materiasPrimas, f1.materiasPrimas, "o pre-custo mudou ao alimentar os aviamentos");
const f2 = ficha([{ ...MATERIA_PRIMA_VAZIA }], [av("Zíper", "2 und", "574"), av("Fita", "30 cm")]);
igual(
  sincronizarPreCusto(pontoDePartida(f2), f2, true).materiasPrimas,
  [mp("Zíper", 2, 0), mp("Fita", 0, 0)],
  "aviamentos -> pre-custo, com 30 cm sem virar 30",
);

// 2. As duas ja preenchidas: ficha pronta nao ganha linha so por ser aberta.
igual(sincronizarPreCusto(pontoDePartida(FICHA_EXEMPLO), FICHA_EXEMPLO, true), FICHA_EXEMPLO, "a ficha do exemplo mudou ao abrir");

// 3. So o novo atravessa, uma vez, sem olhar acento nem caixa.
const base = ficha([mp("Linha"), mp("Zíper")], [av("LINHA", "1 und", "606")]);
const comNovo = { ...base, aviamentos: [...base.aviamentos, av("Botão", "3")] };
const s3 = sincronizarPreCusto(itensDaFicha(base), comNovo, true);
igual(nomes(s3.materiasPrimas), ["Linha", "Zíper", "Botão"], "o aviamento novo nao chegou ao pre-custo");
igual(nomes(s3.aviamentos), ["LINHA", "Botão"], "o Zíper antigo nao e novo: nao devia atravessar");
igual(sincronizarPreCusto(itensDaFicha(s3), s3, true), s3, "sincronizar duas vezes mudou a ficha");

// 4. Remover nao atravessa, e a linha recusada nao volta.
const sem = { ...s3, aviamentos: [s3.aviamentos[0]] };
const s4 = sincronizarPreCusto(itensDaFicha(s3), sem, true);
igual(nomes(s4.aviamentos), ["LINHA"], "o aviamento removido voltou sozinho");
igual(nomes(s4.materiasPrimas), ["Linha", "Zíper", "Botão"], "remover o aviamento apagou o custo");

// 5. Nome corrigido corrige o par e guarda o codigo; o servidor, na duvida, acrescenta.
const corrigida = { ...base, materiasPrimas: [mp("Linha 120"), mp("Zíper")] };
igual(sincronizarPreCusto(itensDaFicha(base), corrigida, true).aviamentos, [av("Linha 120", "1 und", "606")], "a correcao do nome");
igual(nomes(sincronizarPreCusto(itensDaFicha(base), corrigida, false).aviamentos), ["LINHA", "Linha 120"], "o servidor renomeou");

// 6. A quantidade acompanha so enquanto as duas diziam o mesmo, e guarda a unidade.
const qtd = (m: number, a: string, novo: number) => {
  const antes = ficha([mp("Linha", m)], [av("LINHA", a)]);
  return sincronizarPreCusto(itensDaFicha(antes), { ...antes, materiasPrimas: [mp("Linha", novo)] }, true).aviamentos[0].quantidade;
};
igual(qtd(1, "1 und", 2), "2 und", "a quantidade igual nao acompanhou");
igual(qtd(1, "30 cm", 2), "30 cm", "a quantidade escrita a mao foi trocada");
igual(["2", "2 und", "0,30 m", "30 cm", "x", ""].map(quantidadeEmNumero), [2, 2, 0.3, null, null, null], "quantidadeEmNumero");

// 7. Dois itens de mesmo nome sao dois itens.
const dois = ficha([{ ...MATERIA_PRIMA_VAZIA }], [av("Botão", "1"), av("Botão", "4")]);
igual(sincronizarPreCusto(pontoDePartida(dois), dois, true).materiasPrimas.map((m) => m.quantidade), [1, 4], "o segundo Botão se perdeu");

// 8. No rascunho: o texto da coluna de numero vai junto, e nada muda sem mudanca.
const rs = rascunhoSincronizado({ ficha: f2, textos: textosIniciais(f2) }, f2);
igual(rs.textos["materia0.quantidade"], "2", "a quantidade que chegou nao aparece no campo");
if (rascunhoSincronizado(rs, f2) !== rs) falhas.push("rascunho em dia foi regravado: prende a ficha neste navegador");
const intacto = { ficha: ficha([{ ...MATERIA_PRIMA_VAZIA }], [{ ...AVIAMENTO_VAZIO }]), textos: {} };
if (rascunhoSincronizado(intacto, RASCUNHO_VAZIO) !== intacto) falhas.push("a linha pronta em branco contou como mudanca");
if (!FichaTecnicaSchema.safeParse({ ...FICHA_EXEMPLO, materiasPrimas: s1.materiasPrimas, aviamentos: s1.aviamentos }).success) {
  falhas.push("a linha criada nao passa no schema");
}

// 9. O modo leitura chega sem o Pre Custo: sincronizado, mostraria mentira.
if (!/useRascunho\(\s*chave,\s*inicial,\s*!leitura &&/.test(ler("src/components/ficha/ficha-prototipo.tsx"))) {
  falhas.push("a ficha aberta do quadro voltou a sincronizar com o Pre Custo vazio");
}

if (falhas.length) {
  console.error(`pre-custo-aviamentos: ${falhas.length} falha(s)`);
  for (const f of falhas) console.error(`  - ${f}`);
  process.exit(1);
}
console.log(
  "pre-custo-aviamentos: item novo atravessa nos dois sentidos uma vez so, correcao de nome guarda codigo e preco, remocao nao atravessa nem volta, e ficha pronta nao muda ao abrir.",
);
process.exit(0);
