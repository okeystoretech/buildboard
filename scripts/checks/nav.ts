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

// O respiro entre o gatilho e o menu do modulo tem que ser padding de um
// involucro, nunca margem. Como margem ele vira faixa morta: descendo para
// escolher, o ponteiro passa por um pedaco que nao e o botao nem o menu, o
// grupo recebe pointerleave e o menu fecha na cara de quem ia clicar.
const fonteNav = ler("src/components/shell/nav.tsx");
if (/absolute top-full[^"]*\bmt-/.test(fonteNav)) {
  falhas.push("o menu do modulo abre com margem: o vao vira faixa morta e o menu some ao descer");
}
if (!/absolute top-full[^"]*\bpt-/.test(fonteNav)) {
  falhas.push("o menu do modulo nao cobre o vao do gatilho ate o primeiro item");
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
