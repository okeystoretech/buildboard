// Dois riscos moram aqui. Um: o nome do arquivo vem da URL, e um caminho que
// escape da pasta serve qualquer arquivo do disco. Dois: o url do croqui vai
// para o src de uma <img>, e valor livre vindo do cliente e injecao.
// O resto confere que o sharp faz mesmo o que a tela deixou de fazer.
import { mkdtempSync, rmSync, existsSync, readdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { FichaTecnicaSchema, FICHA_EXEMPLO } from "@/lib/ficha";
import { ler } from "../ler";

const falhas: string[] = [];
const VALIDO = `/croqui/${"a".repeat(64)}.webp`;

// Pasta propria: o portao nao pode sujar os uploads de quem usa o sistema.
const pasta = mkdtempSync(join(tmpdir(), "portao-croqui-"));
process.env.UPLOAD_DIR = pasta;

async function main() {
  // Import tardio de proposito: o modulo le UPLOAD_DIR ao carregar.
  const { caminhoDoCroqui, salvarCroqui, PASTA, LADO_MAXIMO } = await import("@/lib/croqui-arquivo");
  const sharp = (await import("sharp")).default;

  if (PASTA !== resolve(pasta)) falhas.push("o modulo nao respeitou UPLOAD_DIR");

  // Por bytes, nao por caminho: sharp mantem o arquivo aberto e no Windows a
  // pasta temporaria nao sai no fim.
  const gravado = (url: string) => readFileSync(join(pasta, url.split("/").pop()!));

  // 1. Nome que nao seja hash puro nunca vira caminho.
  const recusar = [
    "../../../etc/passwd", "..", "../x.webp", "/etc/passwd", "C:/Windows/win.ini",
    "a/b.webp", "a\\b.webp", "", ".webp", `${"a".repeat(64)}.png`, `${"a".repeat(63)}.webp`,
    `${"a".repeat(65)}.webp`, `${"A".repeat(64)}.webp`, `${"g".repeat(64)}.webp`,
    `${"a".repeat(64)}.webp\u0000.png`, `  ${"a".repeat(64)}.webp`,
  ];
  for (const nome of recusar) {
    if (caminhoDoCroqui(nome) !== null) falhas.push(`caminhoDoCroqui aceitou ${JSON.stringify(nome)}`);
  }
  const bom = caminhoDoCroqui(`${"a".repeat(64)}.webp`);
  if (bom === null) falhas.push("caminhoDoCroqui recusou um nome valido");
  else if (!bom.startsWith(resolve(pasta))) falhas.push(`o caminho saiu da pasta: ${bom}`);

  // 2. Imagem grande e reduzida pelo lado maior, com a proporcao mantida.
  const grande = await sharp({ create: { width: 4000, height: 3000, channels: 3, background: "#cccccc" } }).png().toBuffer();
  const r1 = await salvarCroqui(new Uint8Array(grande));
  if (!/^\/croqui\/[0-9a-f]{64}\.webp$/.test(r1.url)) falhas.push(`url fora do formato: ${r1.url}`);
  const m1 = await sharp(gravado(r1.url)).metadata();
  if (m1.width !== LADO_MAXIMO) falhas.push(`lado maior ficou ${m1.width}, esperado ${LADO_MAXIMO}`);
  if (m1.height !== 1050) falhas.push(`a proporcao nao foi mantida: ${m1.width}x${m1.height}`);
  if (m1.format !== "webp") falhas.push(`formato de saida ${m1.format}`);

  // 3. Imagem pequena nao e ampliada: croqui escaneado nao melhora esticado.
  const pequena = await sharp({ create: { width: 300, height: 200, channels: 3, background: "#ffffff" } }).png().toBuffer();
  const r2 = await salvarCroqui(new Uint8Array(pequena));
  const m2 = await sharp(gravado(r2.url)).metadata();
  if (m2.width !== 300 || m2.height !== 200) falhas.push(`imagem pequena virou ${m2.width}x${m2.height}`);

  // 4. Mesmo conteudo, mesmo arquivo: o nome e o hash do que foi processado.
  const antes = readdirSync(pasta).length;
  const r3 = await salvarCroqui(new Uint8Array(pequena));
  if (r3.url !== r2.url) falhas.push("a mesma imagem gerou dois nomes");
  if (readdirSync(pasta).length !== antes) falhas.push("a mesma imagem gerou arquivo duplicado");

  // 5. Foto de celular deitada: rotate() tem que aplicar a orientacao do EXIF.
  const deitada = await sharp({ create: { width: 400, height: 200, channels: 3, background: "#eeeeee" } })
    .withMetadata({ orientation: 6 })
    .jpeg()
    .toBuffer();
  const r4 = await salvarCroqui(new Uint8Array(deitada));
  const m4 = await sharp(gravado(r4.url)).metadata();
  if (m4.width !== 200 || m4.height !== 400) {
    falhas.push(`EXIF de orientacao ignorado: saiu ${m4.width}x${m4.height}, esperado 200x400`);
  }

  // 6. Transparencia vira branco: no papel, PNG transparente sairia preto.
  const transparente = await sharp({ create: { width: 50, height: 50, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).png().toBuffer();
  const r5 = await salvarCroqui(new Uint8Array(transparente));
  const canto = await sharp(gravado(r5.url)).removeAlpha().raw().toBuffer();
  if (canto[0] !== 255 || canto[1] !== 255 || canto[2] !== 255) {
    falhas.push(`fundo transparente virou rgb(${canto[0]},${canto[1]},${canto[2]}), devia ser branco`);
  }

  // 7. O que nao e imagem nao entra. O SVG e o caso que prova a lista de
  // formatos: o sharp le SVG, e o librsvg por tras busca recurso externo. Texto
  // e bytes vazios o proprio sharp recusa, sem passar pela lista.
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80">'
    + '<image href="file:///etc/passwd" width="80" height="80"/></svg>';
  for (const [nome, bytes] of [
    ["SVG", new TextEncoder().encode(svg)],
    ["texto", new TextEncoder().encode("isto nao e imagem, e um PDF falso")],
    ["vazio", new Uint8Array(0)],
  ] as const) {
    let passou = false;
    try { await salvarCroqui(bytes); passou = true; } catch { /* esperado */ }
    if (passou) falhas.push(`salvarCroqui aceitou ${nome}`);
  }

  // 8. O schema da ficha so aceita caminho da rota propria: e o que impede
  // data:, javascript: e endereco de terceiro de chegar ao src da <img>.
  const comCroqui = (url: string) => FichaTecnicaSchema.safeParse({ ...FICHA_EXEMPLO, croqui: { url, alt: "x" } }).success;
  for (const url of [
    "data:image/png;base64,AAAA",
    "javascript:alert(1)",
    "https://exemplo.invalido/x.webp",
    "//exemplo.invalido/x.webp",
    `/croqui/../../etc/passwd`,
    `/croqui/${"a".repeat(64)}.png`,
    `/croqui/${"a".repeat(64)}.webp?x=1`,
    `/outra/${"a".repeat(64)}.webp`,
    "",
  ]) {
    if (comCroqui(url)) falhas.push(`o schema aceitou croqui com url ${JSON.stringify(url)}`);
  }
  if (!comCroqui(VALIDO)) falhas.push("o schema recusou um caminho de croqui valido");

  // O card da referencia mostra a foto da peca, nao a ficha anotada: a
  // marcacao e camada por cima do <img> (Json em coluna propria), nunca
  // gravada dentro do arquivo. Se um dia o card passar a desenhar marcacao,
  // a lista vira um mural de anotacoes em vez de um catalogo de pecas.
  const card = ler("src/components/ficha/cartoes-ficha.tsx");
  if (!/<img[\s\S]{0,120}src=\{ficha\.croquiUrl\}/.test(card)) {
    falhas.push("o card nao mostra mais o arquivo do croqui");
  }
  if (/marcac/i.test(card)) {
    falhas.push("o card desenha marcacao sobre o croqui: a foto da peca tem que sair limpa");
  }
  if (/<svg|<Croqui/.test(card)) {
    falhas.push("o card monta camada sobre a imagem: so a foto da peca sai ali");
  }
  // A referencia manda no card, acima do nome da peca: e por ela que a casa
  // procura — e o que esta escrito na ficha, na OP e no que se fala. Posicao e
  // corpo juntos na regra, porque so trocar o lugar sem o destaque, ou so o
  // destaque sem o lugar, ja desfaz o que a casa pediu.
  const ondeRef = card.indexOf("textoOuTraco(ficha.referencia)");
  const ondeNome = card.indexOf("textoOuTraco(ficha.descricao)");
  if (ondeRef === -1 || ondeNome === -1) {
    falhas.push("o card perdeu a referencia ou o nome da peca");
  } else if (ondeRef > ondeNome) {
    falhas.push("o nome da peca voltou para cima da referencia no card: a casa procura peca pela referencia");
  } else if (!/<CardTitle className="font-mono text-title-md[\s\S]{0,80}textoOuTraco\(ficha\.referencia\)/.test(card)) {
    falhas.push("a referencia perdeu o destaque no card: ela nao esta no corpo maior da escala");
  }

  // A caixa do card tem a proporcao em que o croqui e desenhado. As duas sao
  // lidas dos arquivos e comparadas em vez de a regra cravar um numero: no dia
  // em que a moldura mudar, o card muda junto ou o portao avisa. Numa caixa em
  // pe o desenho, que e deitado, ficava entre duas faixas vazias que
  // respondiam por metade da altura do card.
  const moldura = ler("src/app/globals.css").match(/\.croqui-caixa \{\s*\n\s*aspect-ratio: (\d+) \/ (\d+);/);
  if (moldura === null) {
    falhas.push("globals.css: .croqui-caixa sem aspect-ratio — nao da para conferir a caixa do card");
  } else {
    const caixas = [...card.matchAll(/aspect-\[(\d+)\/(\d+)\]/g)].map((m) => `${m[1]}/${m[2]}`);
    const esperada = `${moldura[1]}/${moldura[2]}`;
    if (caixas.length === 0) {
      falhas.push("o card perdeu a proporcao da caixa do croqui: a imagem manda na altura e os cards saem desencontrados");
    } else if (caixas.some((c) => c !== esperada)) {
      falhas.push(`a caixa do card (${caixas.join(", ")}) nao tem a proporcao em que o croqui e desenhado (${esperada}): sobra faixa vazia em cima e embaixo do desenho`);
    }
  }


  if (falhas.length) {
    console.error(`croqui: ${falhas.length} falha(s)`);
    for (const x of falhas) console.error(`  - ${x}`);
    process.exit(1);
  }
  console.log(`croqui: ${recusar.length} nomes de travessia recusados, reduz sem ampliar, aplica EXIF, achata transparencia, deduplica por conteudo, recusa nao-imagem, e o schema so aceita a rota propria; o card mostra a foto sem as anotacoes.`);
}

main()
  .catch((erro) => {
    console.error("croqui: erro —", erro instanceof Error ? erro.message : erro);
    process.exitCode = 1;
  })
  .finally(() => {
    if (existsSync(pasta)) rmSync(pasta, { recursive: true, force: true });
  });
