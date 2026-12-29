import { existsSync } from "node:fs";
import { ler } from "../ler";
import { NAVEGACAO, ROTA_INICIAL, ativoNoGrupo, resolverLocalizacao, somaContadores } from "@/lib/nav";
import { DatabaseCog } from "lucide-react";
import { ShieldArrowRightEnter } from "@/components/ui/icones";

const falhas: string[] = [];
const grupos = NAVEGACAO.map((g) => g.grupo);
// "Visão geral" saiu em 22/12/2026 com o Painel, a unica ferramenta dele.
const esperados = ["Produção", "Planejamento e insumos", "Sistema"];

if (grupos.join(" | ") !== esperados.join(" | ")) {
  falhas.push(`grupos: ${grupos.join(", ")} — esperado ${esperados.join(", ")}`);
}

const vistos = new Set<string>();
const itens = NAVEGACAO.flatMap((g) => g.itens);

for (const item of itens) {
  if (!item.href.startsWith("/")) falhas.push(`href "${item.href}" nao comeca com /`);
  if (vistos.has(item.href)) falhas.push(`href duplicado: ${item.href}`);
  vistos.add(item.href);

  // Menu que leva a 404 e bug, nao pendencia.
  const pagina = `src/app/(app)${item.href}/page.tsx`;
  if (!existsSync(pagina)) falhas.push(`${item.href}: falta ${pagina}`);

  // Sentence case: primeira maiuscula, resto nao em caixa alta.
  const primeira = item.rotulo[0];
  if (primeira !== primeira.toUpperCase()) falhas.push(`rotulo "${item.rotulo}" nao comeca com maiuscula`);
  const resto = item.rotulo.slice(1);
  if (resto !== resto.toLowerCase() && !/^[A-Z][a-zà-ú]+( (e|de|da|do|por) )?/.test(item.rotulo)) {
    falhas.push(`rotulo "${item.rotulo}" nao esta em sentence case`);
  }
  if (item.rotulo === item.rotulo.toUpperCase()) falhas.push(`rotulo "${item.rotulo}" esta em caixa alta`);
}

if (!vistos.has(ROTA_INICIAL)) falhas.push(`ROTA_INICIAL ${ROTA_INICIAL} nao esta na navegacao`);

// A topbar: modulo de um item so vira link direto, nunca menu de uma linha.
// Quando um grupo cresce de 1 para 2 itens o componente muda de forma sozinho,
// e e aqui que se ve que isso aconteceu.
const diretos = NAVEGACAO.filter((g) => g.itens.length === 1).map((g) => g.grupo);
console.log(`  topbar: ${diretos.length} modulo(s) como link direto (${diretos.join(", ") || "nenhum"})`);

for (const grupo of NAVEGACAO) {
  const primeiro = grupo.itens[0].href;
  if (!ativoNoGrupo(grupo, primeiro)) falhas.push(`${grupo.grupo}: ativoNoGrupo falhou para ${primeiro}`);
  if (!ativoNoGrupo(grupo, `${primeiro}/123`)) falhas.push(`${grupo.grupo}: ativoNoGrupo ignora rota filha`);
  if (ativoNoGrupo(grupo, "/rota-que-nao-existe")) falhas.push(`${grupo.grupo}: ativoNoGrupo deu positivo falso`);
  // Prefixo nao basta: /ordens nao pode acender por causa de /ordens-antigas.
  if (ativoNoGrupo(grupo, `${primeiro}-outra`)) falhas.push(`${grupo.grupo}: ativoNoGrupo casa prefixo solto`);

  const esperado = grupo.itens.reduce((t, i) => t + (i.contador ?? 0), 0);
  const soma = somaContadores(grupo);
  const temContador = grupo.itens.some((i) => i.contador !== undefined);
  if (temContador && soma !== esperado) falhas.push(`${grupo.grupo}: somaContadores deu ${soma}, esperado ${esperado}`);
  if (!temContador && soma !== undefined) falhas.push(`${grupo.grupo}: somaContadores devia ser undefined sem contador`);
}

// A barra lateral recolhida e so icones. O rotulo do link sai do olho por
// opacidade, nunca com `hidden`: `display: none` tiraria o nome do link e o
// leitor de tela anunciaria seis links sem nome. Nem com sr-only (28/12/2026):
// ele sumia de uma vez ao fechar, antes de a largura encolher.
const fonteNav = ler("src/components/shell/nav.tsx");
const linkDoItemFonte = (f: string) => /<Link\s+key=\{item\.href\}[\s\S]*?className="([^"]*)"/.exec(f)?.[1] ?? "";
const rotuloDoItem = /<span className="([^"]*)">\{item\.rotulo\}<\/span>/.exec(fonteNav)?.[1] ?? "";
if (rotuloDoItem.split(" ").some((c) => c === "lg:recolhido:hidden" || c === "lg:recolhido:sr-only")) {
  falhas.push("o rotulo do item some da barra recolhida por display/sr-only: o link perde o nome ou o fechar salta");
}
// Ao abrir (video de 23/12/2026) o rotulo aparecia na barra ainda estreita e
// quebrava em tres linhas, empurrando os icones para baixo e puxando de volta.
// Agora ele nao quebra (a borda corta enquanto a barra cresce) e surge
// esmaecendo junto com a largura.
for (const classe of ["whitespace-nowrap", "lg:recolhido:opacity-0", "transition-opacity", "duration-surface-enter"]) {
  if (!rotuloDoItem.split(" ").includes(classe)) falhas.push(`o rotulo do item perdeu ${classe}: volta a quebrar ou a saltar ao abrir a barra`);
}
// Fechar a barra salta quando o icone se centraliza na barra ainda larga
// (28/12/2026): o ladrilho ja cai no mesmo x nos dois estados.
if (/lg:recolhido:justify-center/.test(linkDoItemFonte(fonteNav)) || /lg:recolhido:justify-center/.test(ler("src/components/shell/app-shell.tsx"))) {
  falhas.push("a barra recolhida voltou a centralizar os icones: ao fechar eles pulam para o meio e voltam deslizando");
}
// Fechada, os icones ficavam longe demais (48px por linha e 88px entre grupos).
// A linha tem 40px no mouse e 44px no toque, e o vao entre grupos e de 8px.
const linkDoItem = /<Link\s+key=\{item\.href\}[\s\S]*?className="([^"]*)"/.exec(fonteNav)?.[1] ?? "";
if (!linkDoItem.split(" ").includes("min-h-10") || !linkDoItem.includes("[@media(pointer:coarse)]:min-h-touch")) {
  falhas.push("a linha do item da barra nao tem 40px no mouse e 44px no toque");
}
if (!/<nav aria-label="Navegação principal" className="flex flex-col gap-gutter-sm">/.test(fonteNav)) {
  falhas.push("o vao entre os grupos da barra nao e de 8px: os icones fechados voltam a se espalhar");
}
// A barra do desktop nasce expandida (`w-sidebar`) e recolhe/expande para
// `w-16` pelo botao de alternancia (`data-recolhido="true"`).
const variante = /addVariant\("recolhido",\s*(['"])(.*?)\1\)/.exec(ler("tailwind.config.ts"))?.[2] ?? "";
if (!variante.includes('.trilho-recolhivel[data-recolhido="true"]')) {
  falhas.push('a variante "recolhido" deixou de acompanhar .trilho-recolhivel[data-recolhido="true"]');
}
const casca = ler("src/components/shell/app-shell.tsx");
// O atalho de teclado para pular a barra, e o alvo dele.
if (!/<a\s+href="#conteudo"/.test(casca) || !/<main id="conteudo" tabIndex=\{-1\}/.test(casca)) {
  falhas.push("app-shell: sumiu o \"Pular para o conteúdo\" ou o <main> que ele alcanca");
}
if (!/const \[recolhida,\s*setRecolhida\] = useState\(false\)/.test(casca)) {
  falhas.push("app-shell: a barra lateral deixou de iniciar expandida (useState(false))");
}
if (!/data-recolhido=\{recolhida \? "true" : "false"\}/.test(casca) || !/recolhida \? "w-16" : "w-sidebar"/.test(casca)) {
  falhas.push("app-shell: a barra lateral nao alterna entre w-sidebar e w-16 com data-recolhido");
}
if (!/aria-expanded=\{!recolhida\}/.test(casca) || !/aria-label=\{recolhida \? "Expandir barra lateral" : "Recolher barra lateral"\}/.test(casca)) {
  falhas.push("app-shell: o botao de recolher/expandir perdeu aria-expanded ou aria-label");
}
if (!casca.includes("motion-reduce:transition-none")) {
  falhas.push("app-shell: a transicao da barra lateral perdeu motion-reduce:transition-none");
}

// Trocar de rota fecha o <dialog> que ficou aberto na pagina escondida pelo
// <Activity>: modal escondido deixa a pagina nova inerte ("Ir à ficha", 22/12/2026).
const shell = ler("src/components/shell/app-shell.tsx");
if (!/<FecharDialogosEscondidos \/>/.test(shell) || !/d\.open && !d\.checkVisibility\(\)\) d\.close\(\)/.test(shell)) {
  falhas.push("app-shell: trocar de rota deixou de fechar o dialogo modal da pagina escondida");
}
// A senha de admin mora no layout, sempre visivel, e a regra acima nao a pega:
// sem isto ela seguia o Voltar do navegador e apagava o item da pagina deixada.
const senhaAdmin = ler("src/components/shell/contexto-senha-admin.tsx");
if (!/<CancelarNaTrocaDeRota dialogo=\{dialogo\} \/>/.test(senhaAdmin) || !/useEffect\(\(\) => dialogo\.current\?\.close\(\), \[dialogo, caminho\]\)/.test(senhaAdmin)) {
  falhas.push("senha de admin: trocar de rota deixou de cancelar o pedido de senha da pagina deixada");
}
// Desistir da senha devolve o foco a quem pediu: a tela costuma desligar o botao
// enquanto espera, e o foco caia no <body>, fora ate do dialogo aberto.
if (!/if \(r === null && resolver\.current !== null\) devolverFoco\(origem\.current\)/.test(senhaAdmin)) {
  falhas.push("senha de admin: desistir deixou de devolver o foco ao botao que pediu");
}
// E a tela fica no passo de confirmar: sumir com o botao confirmado perdia o foco.
for (const [arquivo, estado] of [
  ["src/components/compras/lista-compras.tsx", "setConfirmando"],
  ["src/components/compras/lista-fornecedores.tsx", "setConfirmando"],
  ["src/components/ficha/tabela-catalogo.tsx", "setAExcluir"],
]) {
  if (new RegExp(`${estado}\\(null\\);\\s*if \\(r === null\\) return;`).test(ler(arquivo))) {
    falhas.push(`${arquivo}: desistir da senha some com o botao de confirmar e o foco cai na pagina`);
  }
}

// Os icones pedidos pela casa em 23/12/2026: o escudo com a seta de entrar
// para o Controle de Entrada, e o banco com a engrenagem para a Gestao.
const icone = (href: string) => itens.find((i) => i.href === href)?.icone;
if (icone("/estoque") !== ShieldArrowRightEnter) falhas.push("o Controle de Entrada nao usa o shield-arrow-right-enter");

// O quadro de producao se chama Build.it (pedido de 23/12/2026): no menu, no
// titulo da pagina e nos textos que falam da ferramenta pelo nome.
if (itens.find((i) => i.href === "/ordens")?.rotulo !== "Build.it") falhas.push("o item /ordens do menu nao se chama Build.it");
for (const arquivo of ["src/app/(app)/ordens/page.tsx", "src/components/ficha/ficha-prototipo.tsx", "src/lib/nav.ts"]) {
  const texto = ler(arquivo).split("\n").filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l)).join("\n");
  if (/quadro de produ[cç][aã]o/i.test(texto)) falhas.push(`${arquivo}: a tela ainda diz "Quadro de Produção" — a ferramenta se chama Build.it`);
}
if (!ler("src/app/(app)/ordens/page.tsx").includes('<h1 className="sr-only">Build.it</h1>')) falhas.push("a pagina /ordens nao se titula Build.it");
if (icone("/estoque-tecidos") !== DatabaseCog) falhas.push("a Gestao de Estoque nao usa o database-cog");

// A paginacao e um pouco menor que o botao de icone da linha (23/12/2026):
// todo botao dentro de um <nav> de paginacao usa o tamanho `pagina`.
for (const arquivo of [
  "src/components/ui/data-table.tsx",
  "src/components/estoque/rolos/lista-rolos.tsx",
  "src/components/estoque/rolos/painel-balanco.tsx",
  "src/components/ficha/cartoes-ficha.tsx",
]) {
  const bloco = /<nav[^>]*aria-label=[^>]*Paginação[\s\S]*?<\/nav>/.exec(ler(arquivo))?.[0] ?? "";
  if (bloco === "") falhas.push(`${arquivo}: a paginacao nao foi achada; ajuste esta checagem`);
  else if (bloco.includes('size="icon"') || !bloco.includes('size="pagina"')) {
    falhas.push(`${arquivo}: a paginacao nao usa o tamanho menor "pagina"`);
  }
}
if (!/pagina: "[^"]*h-8[^"]*\[@media\(pointer:coarse\)\]:size-11/.test(ler("src/components/ui/button.tsx"))) {
  falhas.push('o tamanho "pagina" do botao sumiu, ou perdeu os 44px no toque');
}

// Toda tabela alinha titulo e dado a esquerda, numero tambem (pedido de
// 23/12/2026). A DataTable nao tem mais coluna "numerica" que vire a direita.
const TABELAS = [
  "src/components/ui/data-table.tsx",
  "src/components/compras/lista-compras.tsx",
  "src/components/compras/lista-fornecedores.tsx",
  "src/components/estoque/painel-estoque.tsx",
  "src/components/estoque/devolucoes.tsx",
  "src/components/estoque/conferencia-pedido.tsx",
  "src/components/estoque/rolos/lista-rolos.tsx",
  "src/components/estoque/rolos/painel-balanco.tsx",
  "src/components/ficha/tabela-catalogo.tsx",
];
for (const arquivo of TABELAS) {
  const fonte = ler(arquivo);
  if (/\btext-right\b/.test(fonte)) falhas.push(`${arquivo}: tabela com coluna alinhada a direita — o combinado e tudo a esquerda`);
  if (/\bnumerica\??:|c\.numerica/.test(fonte)) falhas.push(`${arquivo}: ainda marca coluna "numerica", que alinhava a direita`);
}
if (/<td[^>]*>\s*<div className="inline-flex items-center justify-end/.test(ler("src/components/estoque/rolos/lista-rolos.tsx"))) {
  falhas.push("lista-rolos: as acoes da linha encostam a direita da celula");
}

// Barra superior de localizacao (BUILDBOARD-1081): resolve secoes e rotas
// dinamicas a partir de NAVEGACAO, respeita impressao e prefers-reduced-motion.
const locOrdens = resolverLocalizacao("/ordens");
if (locOrdens.grupo !== "Produção" || locOrdens.trilha.map((t) => t.rotulo).join(" > ") !== "Produção > Build.it") {
  falhas.push(`resolverLocalizacao(/ordens) retornou "${locOrdens.trilha.map((t) => t.rotulo).join(" > ")}"`);
}
const locFicha = resolverLocalizacao("/ficha-tecnica/REF-2048");
if (
  locFicha.trilha.map((t) => t.rotulo).join(" > ") !== "Produção > Ficha Técnica > REF-2048" ||
  locFicha.trilha[1]?.href !== "/ficha-tecnica" ||
  !locFicha.trilha[2]?.mono
) {
  falhas.push("resolverLocalizacao(/ficha-tecnica/REF-2048) nao montou trilha com link e referencia mono");
}
const locNova = resolverLocalizacao("/ficha-tecnica/pasta/abc123/nova");
if (
  locNova.trilha.map((t) => t.rotulo).join(" > ") !== "Produção > Ficha Técnica > Pasta > Nova ficha" ||
  locNova.trilha[2]?.href !== "/ficha-tecnica/pasta/abc123"
) {
  falhas.push("resolverLocalizacao(/ficha-tecnica/pasta/abc123/nova) nao montou a subrota de nova ficha");
}
const locOrdemFicha = resolverLocalizacao("/ordens/ficha/REF-99");
if (
  locOrdemFicha.trilha.map((t) => t.rotulo).join(" > ") !== "Produção > Build.it > Ficha > REF-99" ||
  !locOrdemFicha.trilha[3]?.mono
) {
  falhas.push("resolverLocalizacao(/ordens/ficha/REF-99) nao montou a subrota de ficha do lote");
}
const locEstoque = resolverLocalizacao("/estoque/ped-123");
if (locEstoque.trilha.map((t) => t.rotulo).join(" > ") !== "Planejamento e insumos > Controle de Entrada > Conferência do pedido") {
  falhas.push("resolverLocalizacao(/estoque/ped-123) nao resolveu a conferencia do pedido");
}

const barraLoc = ler("src/components/shell/barra-localizacao.tsx");
for (const obrigatorio of ["nao-imprime", "motion-reduce:transition-none", 'aria-label="Localização"', 'aria-current="page"']) {
  if (!barraLoc.includes(obrigatorio)) {
    falhas.push(`barra-localizacao.tsx: falta ${obrigatorio}`);
  }
}
if (!casca.includes("<BarraLocalizacao />")) {
  falhas.push("app-shell.tsx: <BarraLocalizacao /> nao esta renderizada no AppShell");
}

if (falhas.length) {
  console.error(`nav: ${falhas.length} falha(s)`);
  for (const f of falhas) console.error(`  - ${f}`);
  process.exit(1);
}
console.log(`nav: ${grupos.length} grupos, ${itens.length} itens, todos com pagina e em sentence case.`);
process.exit(0);
