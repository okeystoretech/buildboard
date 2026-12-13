// A marca e "Build.Board" e o destaque e sempre de "Board". Regra de marca nao
// se defende sozinha: quem uniformizar os dois tons, inverter o destaque ou
// trazer o nome antigo de volta esbarra aqui antes de ir para a tela.
import { existsSync, readdirSync } from "node:fs";
import { ler } from "../ler";
import { MARCAS, precoSugerido } from "@/lib/marcas";

const MARCA = "Build.Board";
const ANTIGO = "AtelierFlow";
const PREFIXO_TOM = "text-on-primary-container-variant";
const DESTAQUE_TOM = "text-on-primary-container";

const falhas: string[] = [];
const shell = ler("src/components/shell/app-shell.tsx");

// O par de spans e a marca escrita: prefixo e destaque em tons diferentes.
const tomDe = (texto: string): string | null => {
  const m = shell.match(new RegExp(`<span className="([^"]*)">${texto.replace(".", "\\.")}</span>`));
  return m === null ? null : m[1];
};

const tomPrefixo = tomDe("Build.");
const tomDestaque = tomDe("Board");

if (tomPrefixo === null) falhas.push('a topbar nao escreve "Build." em span proprio');
if (tomDestaque === null) falhas.push('a topbar nao escreve "Board" em span proprio');
if (tomPrefixo !== null && tomDestaque !== null) {
  if (tomPrefixo === tomDestaque) falhas.push(`"Build." e "Board" no mesmo tom (${tomPrefixo}) — Board perde o destaque`);
  if (tomPrefixo !== PREFIXO_TOM) falhas.push(`"Build." devia usar ${PREFIXO_TOM}, usa "${tomPrefixo}"`);
  if (tomDestaque !== DESTAQUE_TOM) falhas.push(`"Board" devia usar ${DESTAQUE_TOM}, usa "${tomDestaque}"`);
}

// O logo e arquivo, nao mais icone de biblioteca: caminho errado ou arquivo
// apagado nao quebram o build, so deixam a marca como imagem quebrada.
const logo = shell.match(/<Image\s[^>]*src="(\/[^"]+)"/);
if (logo === null) {
  falhas.push("a topbar nao desenha a marca com <Image>");
} else if (!existsSync(`public${logo[1]}`)) {
  falhas.push(`a topbar aponta para ${logo[1]}, que nao existe em public/`);
}

// A documentacao do Next descreve favicon.ico e icon.png como convencoes
// separadas e nao diz qual vence. Dois arquivos para a mesma aba e ambiguo:
// mantemos um so, e este portao avisa se o outro voltar.
if (!existsSync("src/app/icon.png")) falhas.push("src/app/icon.png sumiu: a aba fica sem o icone da marca");
if (existsSync("src/app/favicon.ico")) falhas.push("favicon.ico e icon.png juntos: dois icones para a mesma aba");

// O nome na aba do navegador e o nome do pacote tambem sao a marca.
if (!ler("src/app/layout.tsx").includes(`title: "${MARCA}"`)) {
  falhas.push(`src/app/layout.tsx: title devia ser "${MARCA}"`);
}
if (!ler("package.json").includes('"name": "buildboard"')) {
  falhas.push('package.json: name devia ser "buildboard"');
}

// Nome antigo em codigo ou nos documentos normativos e rename pela metade. Os
// arquivos de docs/referencias/ ficam de fora: sao registro do que foi aprovado
// antes do rename, nao fonte viva.
const fontes = readdirSync("src", { recursive: true, encoding: "utf8" })
  .filter((f) => f.endsWith(".ts") || f.endsWith(".tsx") || f.endsWith(".css"))
  .map((f) => `src/${f.replace(/\\/g, "/")}`)
  .concat("DESIGN.md", "PRODUCT.md", ".impeccable/design.json");

for (const f of fontes) {
  const conteudo = ler(f);
  // A chave do localStorage guarda o prefixo antigo de proposito, com comentario.
  const sobras = conteudo.split("\n").filter((l) => l.includes(ANTIGO) && !l.includes("docs/referencias"));
  if (sobras.length > 0) falhas.push(`${f}: ainda cita ${ANTIGO} (${sobras.length} linha(s))`);
}

// A marca do cliente sai na folha que vai para a faccao: a grafia e a dele.
// Caixa alta era nossa invencao, e o rascunho antigo guarda "OKEY" por dentro.
for (const m of MARCAS) {
  if (m.nome === m.nome.toUpperCase()) falhas.push(`marca "${m.nome}" em caixa alta: use a grafia da marca`);
}
const prototipo = ler("src/components/ficha/ficha-prototipo.tsx");
if (/textoOuTraco\(f\.marca\)/.test(prototipo)) {
  falhas.push("o cabecalho mostra a marca guardada no rascunho: ficha antiga sairia com a grafia velha");
}

// Os fatores de preco da marca. Sao dois numeros por marca e multiplicam
// dinheiro: trocados de lugar, a peca sai a 3,3x no varejo e a 7,2x no
// atacado, e a conta nao parece errada em lugar nenhum da tela.
for (const m of MARCAS) {
  if (!(m.atacado > 1)) falhas.push(`marca "${m.nome}": fator de atacado ${m.atacado} nao e maior que 1 — venderia abaixo do custo`);
  if (!(m.varejo > m.atacado)) {
    falhas.push(`marca "${m.nome}": varejo (${m.varejo}) nao e maior que atacado (${m.atacado}) — os dois estao trocados`);
  }
}
if (precoSugerido(100, MARCAS[0]) === null) falhas.push("precoSugerido nao calculou com custo e marca validos");
const okey = precoSugerido(100, MARCAS[0]);
if (okey !== null && Math.abs(okey.atacado - 100 * MARCAS[0].atacado) > 1e-9) {
  falhas.push("precoSugerido nao multiplica o custo pelo fator da marca");
}
// Peca sem custo nao tem preco sugerido: zero vezes qualquer fator e zero, e
// "R$ 0,00 no varejo" e pior do que nao dizer nada.
if (precoSugerido(0, MARCAS[0]) !== null) falhas.push("precoSugerido deu preco para peca sem custo");
if (precoSugerido(100, null) !== null) falhas.push("precoSugerido deu preco para marca que nao esta na lista");

// Derivado, nunca gravado: guardado, o preco sugerido discordaria do custo na
// primeira materia-prima que mudasse de valor. Mesma regra do total do
// pre-custo e do tempo na coluna do quadro.
for (const arquivo of ["prisma/schema.prisma", "src/lib/ficha.ts"]) {
  if (/precoSugerido|atacadoSugerido|varejoSugerido/.test(ler(arquivo))) {
    falhas.push(`${arquivo}: o preco sugerido virou campo gravado — ele e conta, nao dado`);
  }
}
const preCusto = ler("src/components/ficha/folha-pre-custo.tsx");
// A chamada, nao a mencao: so o `import` ja faria o nome aparecer no arquivo
// com a conta desligada logo abaixo.
if (!/precoSugerido\(/.test(preCusto)) {
  falhas.push("a folha do Pre Custo nao mostra o preco sugerido: o fator da marca fica sem uso");
}
if (/total \* |\* 3\.3|\* 7\.2|\* 2\.84|\* 5\.5/.test(preCusto)) {
  falhas.push("a folha do Pre Custo multiplica na mao: o fator tem de sair de MARCAS");
}

if (falhas.length) {
  console.error(`marca: ${falhas.length} falha(s)`);
  for (const f of falhas) console.error(`  - ${f}`);
  process.exit(1);
}
console.log(
  `marca: ${MARCA} escrita em dois tons, "Board" em destaque, logo e icone presentes, nome antigo fora do codigo, e as ${MARCAS.length} marcas com fator de atacado e varejo coerentes — preco sugerido derivado na hora, nunca gravado.`,
);
process.exit(0);
