import { existsSync } from "node:fs";
import { ler } from "../ler";
import { NAVEGACAO, ROTA_INICIAL, ativoNoGrupo, somaContadores } from "@/lib/nav";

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

// A barra lateral recolhida e so icones. O rotulo do link sai do olho com
// `sr-only`, nunca com `hidden`: `display: none` tiraria o nome do link e o
// leitor de tela anunciaria seis links sem nome.
const fonteNav = ler("src/components/shell/nav.tsx");
if (!/<span className="min-w-0 lg:recolhido:sr-only">\{item\.rotulo\}<\/span>/.test(fonteNav)) {
  falhas.push("o rotulo do item nao fica como sr-only na barra recolhida: o link perde o nome");
}
// A barra do desktop nasce recolhida e abre com o mouse ou com o Tab: e CSS
// puro, sem estado em JS, entao nao pisca no carregamento. Se o `recolhido:`
// voltar a depender de :focus-within, o link clicado prende a barra aberta; se
// perder o foco de teclado, quem navega pelo Tab anda entre icones sem nome.
const variante = /addVariant\("recolhido", "([^"]*)"\)/.exec(ler("tailwind.config.ts"))?.[1] ?? "";
if (!variante.includes(":not(:hover)") || !variante.includes(":not(:has(:focus-visible))")) {
  falhas.push("a barra recolhida deixou de abrir com o mouse e com o foco de teclado");
}
const casca = ler("src/components/shell/app-shell.tsx");
// O atalho de teclado para pular a barra, e o alvo dele.
if (!/<a\s+href="#conteudo"/.test(casca) || !/<main id="conteudo" tabIndex=\{-1\}/.test(casca)) {
  falhas.push("app-shell: sumiu o \"Pular para o conteúdo\" ou o <main> que ele alcanca");
}
if (!/className="trilho trilho-recolhivel absolute[^"]*hover:w-sidebar[^"]*has-\[:focus-visible\]:w-sidebar/.test(casca)) {
  falhas.push("a folha da barra lateral nao cresce por cima do conteudo com o mouse e com o Tab");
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

if (falhas.length) {
  console.error(`nav: ${falhas.length} falha(s)`);
  for (const f of falhas) console.error(`  - ${f}`);
  process.exit(1);
}
console.log(`nav: ${grupos.length} grupos, ${itens.length} itens, todos com pagina e em sentence case.`);
process.exit(0);
