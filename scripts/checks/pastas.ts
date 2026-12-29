// A pasta e a numeracao dela. O risco aqui e a referencia: ela e chave no
// sistema inteiro e sai impressa na ficha que vai para a faccao, entao duas
// pecas com o mesmo numero nao e detalhe de tela — e a faccao cortando a peca
// errada. O pool de 001 a 500 e do ano e nao da pasta justamente por isso.
import { existsSync } from "node:fs";
import { ler } from "../ler";
import {
  PastaSchema,
  SEQUENCIA_MAXIMA,
  formatarReferencia,
  proximaSequencia,
  chaveDaColecao,
  coresDaFaixa,
  cssDasMarcas,
  sequenciaDaReferencia,
} from "@/lib/pastas";
import { corDaMarca, marcaPorNome } from "@/lib/marcas";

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

// 8b. A colecao que da nome a pasta: grafia diferente e a mesma, nome diferente nao.
for (const outra of ["1° março", " 1º  MARCO ", "1o Março"]) {
  if (chaveDaColecao(outra) !== chaveDaColecao("1º Março")) falhas.push(`"${outra}" abriria uma segunda pasta de 1º Março`);
}
if (chaveDaColecao("1º Março") === chaveDaColecao("2º Março")) falhas.push("1º e 2º Março cairiam na mesma pasta");
if (/alteradaEm|Alterada em/.test(ler("src/components/ficha/cartoes-pasta.tsx"))) falhas.push('a pasta voltou a mostrar "Alterada em"');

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

// --- a cor da pasta (23/12/2026) ---
// A pasta escolhe a cor das faixas da ficha no papel: um tom da paleta das
// colunas e tags, um hex digitado, ou nada — e ai vale a cor da marca.
{
  const base = { nome: "Verao", marca: "OKEY", ano: 2027 };
  for (const cor of ["", "azul", "#2E7D32"]) {
    if (!PastaSchema.safeParse({ ...base, cor }).success) falhas.push(`a pasta recusou a cor valida "${cor}"`);
  }
  for (const cor of ["#FFF", "red", "#2E7D32;color:red", "url(x)", 7]) {
    if (PastaSchema.safeParse({ ...base, cor }).success) falhas.push(`a pasta aceitou a cor invalida ${JSON.stringify(cor)}`);
  }
  // Sem o campo (cliente antigo) a pasta fica na cor da marca.
  const semCor = PastaSchema.safeParse(base);
  if (!semCor.success || semCor.data.cor !== "") falhas.push("pasta sem cor nao caiu na cor da marca");

  const okey = marcaPorNome("OKEY")!;
  const igualA = (achado: unknown, esperado: unknown, o_que: string) => {
    if (JSON.stringify(achado) !== JSON.stringify(esperado)) {
      falhas.push(`${o_que}: esperava ${JSON.stringify(esperado)}, veio ${JSON.stringify(achado)}`);
    }
  };
  // A cor da marca e a que a ultima pasta escolheu (23/12/2026): mora numa
  // variavel que o layout escreve, com a cor de fabrica como reserva.
  igualA(
    corDaMarca(okey),
    { faixa: "var(--marca-okey-faixa, #F0E6A8)", tinta: "var(--marca-okey-tinta, #1F1C10)" },
    "a cor da marca e a variavel do layout, caindo na de fabrica",
  );
  igualA(coresDaFaixa("", okey), corDaMarca(okey), "pasta sem cor usa a cor da marca");
  // A paleta vai pelos tokens: no papel eles sempre resolvem no tema claro, e
  // o par -container/on-container ja passou no portao de contraste.
  igualA(
    coresDaFaixa("azul", okey),
    { faixa: "hsl(var(--azul-container))", tinta: "hsl(var(--on-azul-container))" },
    "tom da paleta vira o par de tokens",
  );
  // O hex sai como foi digitado, com a tinta que mais contrasta com ele.
  igualA(coresDaFaixa("#F0E6A8", okey)?.faixa, "#F0E6A8", "o hex digitado sai como veio");
  igualA(coresDaFaixa("#F0E6A8", okey)?.tinta, "#1A0F0A", "hex claro leva tinta escura");
  igualA(coresDaFaixa("#1E3A8A", okey)?.tinta, "#FFFFFF", "hex escuro leva tinta branca");
  igualA(coresDaFaixa("lixo", okey), corDaMarca(okey), "cor estranha no banco cai na da marca");
  // O CSS que o layout escreve: so marca conhecida e cor que passa no schema.
  // O texto vai dentro de um <style>, e cor do banco sem conferir abriria a
  // porta para fechar a tag e escrever o que quiser na pagina.
  igualA(
    cssDasMarcas(new Map([["OKEY", "#7b1fa2"], ["LOV CLUB", "azul"]])),
    ":root{--marca-okey-faixa:#7B1FA2;--marca-okey-tinta:#FFFFFF;--marca-lov-club-faixa:hsl(var(--azul-container));--marca-lov-club-tinta:hsl(var(--on-azul-container))}",
    "a cor gravada de cada marca vira as duas variaveis dela",
  );
  igualA(
    cssDasMarcas(new Map([["OKEY", "red}</style><script>"], ["Pirata", "#123456"]])),
    "",
    "cor fora do schema e marca fora da lista nao entram no CSS",
  );
  igualA(coresDaFaixa("", null), null, "sem cor e sem marca, a faixa fica no token do tema");

  // A tela escolhe pela mesma Paleta das colunas e tags, e a cor chega a folha.
  const dialogo = ler("src/components/ficha/dialogo-pasta.tsx");
  if (!dialogo.includes("<Paleta") || !/aoConfirmar\(\{[^}]*\bcor\b[^}]*\}\)/.test(dialogo)) {
    falhas.push("o dialogo da pasta nao escolhe a cor pela Paleta, ou nao a envia");
  }
  if (!ler("src/components/ficha/ficha-prototipo.tsx").includes("coresDaFaixa(corDaPasta")) {
    falhas.push("a ficha nao pinta as faixas com a cor da pasta");
  }
  // Tudo que pinta a marca le a variavel, e o layout a escreve.
  if (!ler("src/app/(app)/layout.tsx").includes("<CoresDasMarcas")) {
    falhas.push("o layout nao escreve as cores das marcas: a cor escolhida na pasta nao chega as outras telas");
  }
  for (const arquivo of [
    "src/components/ficha/cartoes-pasta.tsx",
    "src/components/ficha/dialogo-pasta.tsx",
    "src/components/ordens/cartao-ordem.tsx",
  ]) {
    if (!ler(arquivo).includes("corDaMarca(")) falhas.push(`${arquivo}: pinta a marca com a cor de fabrica, e nao com a escolhida`);
  }
  for (const pagina of [
    "src/app/(app)/ficha-tecnica/[referencia]/page.tsx",
    "src/app/(app)/ficha-tecnica/pasta/[id]/nova/page.tsx",
    "src/app/(app)/ordens/ficha/[referencia]/page.tsx",
  ]) {
    if (!ler(pagina).includes("corDaPasta=")) falhas.push(`${pagina}: a ficha abre sem a cor da pasta`);
  }
}

// 23/12/2026: a explicacao da numeracao saiu de dentro da pasta, a pedido.
if (ler("src/app/(app)/ficha-tecnica/pasta/[id]/page.tsx").includes("A numeração vai de 001 a 500")) {
  falhas.push("a pasta voltou a explicar a numeracao no subtitulo");
}

// 29/12/2026: a pasta mostra os croquis da colecao, e o card da ficha da ao
// croqui a largura toda. O p-0 sem ! perde para a folga do Card em silencio.
if (!/pasta\.croquis\[n\]/.test(ler("src/components/ficha/cartoes-pasta.tsx"))) falhas.push("a pasta deixou de mostrar os croquis da colecao");
const fichaNaPasta = ler("src/components/ficha/cartoes-ficha.tsx");
if (!/<Card className="[^"]*!p-0/.test(fichaNaPasta)) falhas.push("o croqui do card da ficha voltou a encolher pela folga do Card");
if (/<Button[^>]*absolute top-/.test(ler("src/components/ficha/menu-ficha.tsx"))) falhas.push("a engrenagem da ficha voltou para cima do croqui");

if (falhas.length) {
  console.error(`pastas: ${falhas.length} falha(s)`);
  for (const f of falhas) console.error(`  - ${f}`);
  process.exit(1);
}
console.log(`pastas: referencia de tres digitos mais ano, pool de 1 a ${SEQUENCIA_MAXIMA} por ano com buraco reaproveitado, ano cheio recusado, e ficha so nasce dentro de pasta.`);
process.exit(0);
