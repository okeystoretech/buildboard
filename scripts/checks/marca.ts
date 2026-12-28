// A marca e "Build.Board" e o destaque e sempre de "Board". Regra de marca nao
// se defende sozinha: quem uniformizar os dois tons, inverter o destaque ou
// trazer o nome antigo de volta esbarra aqui antes de ir para a tela.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { ler } from "../ler";
import { MARCAS, precoSugerido } from "@/lib/marcas";

const MARCA = "Build.Board";
const ANTIGO = "AtelierFlow";
// A marca segue o padrao das irmas da casa (Build.Connect, Build.Flow):
// prefixo no neutro escuro, segunda palavra na cor do produto, as DUAS em
// negrito. A distancia e so de COR — foi uma decisao do usuario em 21/12/2026,
// e substitui a regra antiga de separar tambem por peso.
//
// Com a distancia reduzida a uma dimensao, essa dimensao tem de ser forte: o
// destaque tem contraste medido nos dois temas (portao `contraste`, par
// trilho / on-trilho-variant), e nao so "um tom mais claro".
// A marca mora no trilho (barra lateral e barra do celular): o prefixo e a
// tinta do trilho e o destaque e o aco dele, `on-trilho-variant` — 5,7:1 na
// barra branca do claro e 8:1 na barra do noturno. O dourado saiu da marca com
// a barra branca (paleta Nevoa, 22/12/2026): nela ele dava 2,2:1.
const PREFIXO_TOM = "text-on-trilho";
const DESTAQUE_TOM = "text-on-trilho-variant";
// `secondary` NAO serve de destaque: e o aco nos dois temas, e sobre a barra
// do noturno da 2,3:1.
const PROIBIDO_DESTAQUE = "text-secondary";
const PREFIXO_PESO = "font-bold";
const DESTAQUE_PESO = "font-bold";

const falhas: string[] = [];
const shell = ler("src/components/shell/app-shell.tsx");

// O par de spans e a marca escrita: prefixo e destaque separados por tom e
// por peso. As classes sao lidas uma a uma, nao como string inteira: a ordem
// delas no atributo nao e regra, e comparar o texto todo tornaria a
// conferencia falsa a cada classe nova (um `truncate`, um `tracking-*`).
const classesDe = (texto: string): string[] | null => {
  const m = shell.match(new RegExp(`<span className="([^"]*)">${texto.replace(".", "\\.")}</span>`));
  return m === null ? null : m[1].split(/\s+/).filter(Boolean);
};
const achar = (classes: string[] | null, prefixo: string): string | null =>
  classes === null ? null : (classes.find((c) => c.startsWith(prefixo)) ?? null);

const classesPrefixo = classesDe("Build.");
const classesDestaque = classesDe("Board");
// `text-` e nao `text-on-`: o destaque deixou de ser tom de superficie. Os
// dois spans so carregam cor e peso — o `text-headline-md` mora no pai.
const tomPrefixo = achar(classesPrefixo, "text-");
const tomDestaque = achar(classesDestaque, "text-");
const pesoPrefixo = achar(classesPrefixo, "font-");
const pesoDestaque = achar(classesDestaque, "font-");

if (classesPrefixo === null) falhas.push('a topbar nao escreve "Build." em span proprio');
if (classesDestaque === null) falhas.push('a topbar nao escreve "Board" em span proprio');
if (classesPrefixo !== null && classesDestaque !== null) {
  if (tomPrefixo === null) falhas.push('"Build." nao declara tom proprio: herdaria o do destaque');
  if (tomDestaque === null) falhas.push('"Board" nao declara tom proprio');
  if (tomPrefixo !== null && tomDestaque !== null) {
    if (tomPrefixo === tomDestaque) falhas.push(`"Build." e "Board" no mesmo tom (${tomPrefixo}) — Board perde o destaque`);
    if (tomPrefixo !== PREFIXO_TOM) falhas.push(`"Build." devia usar ${PREFIXO_TOM}, usa "${tomPrefixo}"`);
    if (tomDestaque !== DESTAQUE_TOM) falhas.push(`"Board" devia usar ${DESTAQUE_TOM}, usa "${tomDestaque}"`);
    // Com a separacao reduzida a cor, o destaque nao pode ser um verde que
    // some num dos temas. Esta e a unica cor que ja reprovou aqui.
    if (tomDestaque === PROIBIDO_DESTAQUE) {
      falhas.push(`"Board" em ${PROIBIDO_DESTAQUE}: esse verde nao inverte e da 2,11:1 no noturno — use ${DESTAQUE_TOM}`);
    }
  }
  if (pesoPrefixo === null) falhas.push(`"Build." nao declara peso proprio: devia ser ${PREFIXO_PESO}`);
  if (pesoDestaque === null) falhas.push(`"Board" nao declara peso proprio: devia ser ${DESTAQUE_PESO}`);
  if (pesoPrefixo !== null && pesoDestaque !== null) {
    if (pesoPrefixo !== PREFIXO_PESO) falhas.push(`"Build." devia usar ${PREFIXO_PESO}, usa "${pesoPrefixo}"`);
    if (pesoDestaque !== DESTAQUE_PESO) falhas.push(`"Board" devia usar ${DESTAQUE_PESO}, usa "${pesoDestaque}"`);
  }
}

// A logo voltou em 28/12/2026: a casa escolheu o simbolo A "Quadro". Ele e um
// SVG desenhado nos tokens da marca (`simbolo-marca.tsx`), e nao imagem: o
// tema escuro acompanha. O portao guarda que o simbolo esteja na barra (aberta
// e recolhida usam o mesmo) e na porta, que o nome escrito e o subtitulo
// continuem ao lado dele, e que a aba do navegador use o mesmo desenho.
const simbolo = ler("src/components/shell/simbolo-marca.tsx");
const porta = ler("src/app/login/page.tsx");
if (!/<SimboloMarca\b/.test(shell)) falhas.push("a barra lateral perdeu o simbolo da marca (SimboloMarca)");
if (!/<SimboloMarca\b/.test(porta)) falhas.push("a porta perdeu o simbolo da marca (SimboloMarca)");
if (/<Image\b/.test(shell) || /<Image\b/.test(porta)) {
  falhas.push("a marca voltou a ser imagem: o simbolo e o SVG de simbolo-marca.tsx, que acompanha o tema");
}
if (!/Gestão de confecção/.test(shell)) falhas.push("a marca da barra perdeu o subtitulo \"Gestão de confecção\"");
for (const t of ["fill-marca", "fill-on-marca", "fill-marca-casa", "fill-tertiary"]) {
  if (!new RegExp(`"${t}"`).test(simbolo)) falhas.push(`simbolo-marca.tsx: o quadro perdeu a cor ${t}`);
}
// A aba do navegador: o mesmo quadro, nas cores do claro (o arquivo nao le tema).
if (!existsSync("src/app/icon.svg")) falhas.push("src/app/icon.svg sumiu: a aba do navegador ficou sem o simbolo");
else if (!/#1A3A5C/i.test(ler("src/app/icon.svg")) || !/#C9A86C/i.test(ler("src/app/icon.svg"))) {
  falhas.push("src/app/icon.svg nao e o quadro da marca (marinho #1A3A5C com a casa dourada #C9A86C)");
}
// O icone Apple (tela de inicio do iPhone): PNG de 180x180, quadrado cheio e
// sem transparencia, porque o iOS arredonda sozinho e pinta de preto o
// que for transparente. Le o cabecalho IHDR do proprio arquivo.
if (!existsSync("src/app/apple-icon.png")) falhas.push("src/app/apple-icon.png sumiu: o iPhone volta ao icone padrao");
else {
  const png = readFileSync("src/app/apple-icon.png");
  const ehPng = png.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  if (!ehPng) falhas.push("src/app/apple-icon.png nao e PNG");
  else {
    const [largura, altura, tipoCor] = [png.readUInt32BE(16), png.readUInt32BE(20), png[25]];
    if (largura !== 180 || altura !== 180) falhas.push(`src/app/apple-icon.png tem ${largura}x${altura}: o iOS pede 180x180`);
    if (tipoCor === 4 || tipoCor === 6) falhas.push("src/app/apple-icon.png tem canal de transparencia: o iOS pinta o transparente de preto");
  }
}
// Um icone so: um favicon.ico ou icon.png ao lado disputaria com o SVG.
for (const f of ["src/app/icon.png", "src/app/favicon.ico", "src/components/shell/marca-buildboard.png"]) {
  if (existsSync(f)) falhas.push(`${f}: o icone da aba e o src/app/icon.svg, nao outro arquivo`);
}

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

// A marca do cliente sai na folha que vai para a faccao: a grafia e a dele, e
// em 21/12/2026 a casa ditou OKEY e LOV CLUB, exatamente assim, em caixa alta.
const GRAFIA_DA_CASA = ["OKEY", "LOV CLUB"];
const grafias = MARCAS.map((m) => m.nome as string);
if (grafias.join("|") !== GRAFIA_DA_CASA.join("|")) {
  falhas.push(`marcas escritas como ${grafias.join(", ")}: a casa dita ${GRAFIA_DA_CASA.join(", ")}`);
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
  `marca: ${MARCA} escrita em dois tons, as duas palavras em negrito, "Board" no destaque, simbolo A "Quadro" na barra, na porta, na aba e no icone Apple de 180x180, nome antigo fora do codigo, e as ${MARCAS.length} marcas com fator de atacado e varejo coerentes — preco sugerido derivado na hora, nunca gravado.`,
);
process.exit(0);
