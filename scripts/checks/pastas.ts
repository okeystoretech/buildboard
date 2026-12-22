// A pasta e a numeracao dela. O risco aqui e a referencia: ela e chave no
// sistema inteiro e sai impressa na ficha que vai para a faccao, entao duas
// pecas com o mesmo numero nao e detalhe de tela — e a faccao cortando a peca
// errada. O pool de 001 a 500 e do ano e nao da pasta justamente por isso.
import { existsSync } from "node:fs";
import {
  PastaSchema,
  SEQUENCIA_MAXIMA,
  formatarReferencia,
  proximaSequencia,
  sequenciaDaReferencia,
} from "@/lib/pastas";

const falhas: string[] = [];

// 1. O formato e o da planilha: tres digitos e o ano, sem separador.
if (formatarReferencia(1, 2027) !== "0012027") falhas.push(`formatarReferencia(1, 2027) = ${formatarReferencia(1, 2027)}`);
if (formatarReferencia(292, 2026) !== "2922026") falhas.push("formatarReferencia perdeu o numero de tres digitos");
if (formatarReferencia(500, 2027) !== "5002027") falhas.push("formatarReferencia errou no fim do pool");

// 2. A volta: a sequencia e o que vem antes dos quatro digitos do ano. E assim
// que a referencia da planilha ("2922026") entra na conta do pool.
if (sequenciaDaReferencia("0012027") !== 1) falhas.push("sequenciaDaReferencia nao tirou o zero a esquerda");
if (sequenciaDaReferencia("2922026") !== 292) falhas.push("sequenciaDaReferencia errou na referencia da planilha");

// 3. Ano vazio comeca em 1, e o numero sai com os zeros.
if (proximaSequencia([]) !== 1) falhas.push("ano vazio devia comecar em 1");

// 4. A menor livre, nao o maximo mais um: excluida a 002, o numero volta para
// o pool em vez de ficar um buraco permanente.
if (proximaSequencia(["0012027", "0032027"]) !== 2) falhas.push("a proxima devia ser a menor livre (2)");
if (proximaSequencia(["0012027", "0022027", "0032027"]) !== 4) falhas.push("sem buraco, devia seguir em 4");

// 5. O pool e do ano: duas pastas do mesmo ano veem a mesma lista, entao a
// pasta nova continua de onde a outra parou em vez de repetir 001.
const usadasNoAno = ["0012027", "0022027"];
const daOutraPasta = proximaSequencia(usadasNoAno);
if (daOutraPasta === 1) falhas.push("a segunda pasta do ano repetiria a referencia 001");
if (daOutraPasta !== 3) falhas.push(`a segunda pasta do ano devia pegar 3, pegou ${daOutraPasta}`);

// 6. Ano cheio devolve null em vez de 501: 501 estouraria os tres digitos e a
// referencia mudaria de formato sem ninguem pedir.
const cheio = Array.from({ length: SEQUENCIA_MAXIMA }, (_, i) => formatarReferencia(i + 1, 2027));
if (proximaSequencia(cheio) !== null) falhas.push("ano cheio devia devolver null");
if (proximaSequencia(cheio.filter((r) => r !== "2502027")) !== 250) falhas.push("ano cheio menos uma devia reaproveitar a 250");

// 7. Referencia de outro formato (digitada a mao antes da pasta) nao derruba a
// conta: ela nao casa com nenhuma sequencia do pool e o numero segue saindo.
if (proximaSequencia(["abc", "0012027"]) !== 2) falhas.push("referencia fora do formato quebrou a numeracao");

// 8. A pasta e endpoint publico: nome vazio, marca fora da lista e ano absurdo
// nao abrem pasta. Marca errada na pasta e marca errada na folha da faccao.
const valida = PastaSchema.safeParse({ nome: "  1º Dezembro  ", marca: "OKEY", ano: 2026 });
if (!valida.success) falhas.push(`PastaSchema recusou pasta valida: ${valida.error.issues[0]?.message}`);
if (valida.success && valida.data.nome !== "1º Dezembro") falhas.push("PastaSchema nao aparou o nome");
for (const [caso, entrada] of [
  ["nome vazio", { nome: "   ", marca: "OKEY", ano: 2026 }],
  ["marca fora da lista", { nome: "Verão", marca: "Pirata", ano: 2026 }],
  ["marca pelo slug", { nome: "Verão", marca: "lov-club", ano: 2026 }],
  ["ano absurdo", { nome: "Verão", marca: "OKEY", ano: 26 }],
  ["ano com casas", { nome: "Verão", marca: "OKEY", ano: 2026.5 }],
] as const) {
  if (PastaSchema.safeParse(entrada).success) falhas.push(`PastaSchema aceitou ${caso}`);
}

// 9. Card de ficha so nasce dentro de pasta: a rota solta de ficha nova saiu, e
// a de dentro da pasta existe. Rota que sobrou e porta de tras para criar
// ficha sem pasta.
for (const rota of [
  "src/app/(app)/ficha-tecnica/page.tsx",
  "src/app/(app)/ficha-tecnica/pasta/[id]/page.tsx",
  "src/app/(app)/ficha-tecnica/pasta/[id]/nova/page.tsx",
]) {
  if (!existsSync(rota)) falhas.push(`falta ${rota}`);
}
for (const morta of [
  "src/app/(app)/ficha-tecnica/nova/page.tsx",
  "src/app/(app)/ficha-tecnica/nova/[marca]/page.tsx",
  "src/components/ficha/botao-nova-ficha.tsx",
]) {
  if (existsSync(morta)) falhas.push(`${morta} ainda existe: da para criar ficha fora de pasta`);
}

if (falhas.length) {
  console.error(`pastas: ${falhas.length} falha(s)`);
  for (const f of falhas) console.error(`  - ${f}`);
  process.exit(1);
}
console.log(`pastas: referencia de tres digitos mais ano, pool de 1 a ${SEQUENCIA_MAXIMA} por ano com buraco reaproveitado, ano cheio recusado, e ficha so nasce dentro de pasta.`);
process.exit(0);
