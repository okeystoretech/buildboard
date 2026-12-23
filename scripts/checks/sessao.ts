// A porta do sistema. O risco aqui nao e a tela: e uma Server Action que
// alguem esqueceu de guardar.
//
// Esconder o botao no navegador nao protege nada — Server Action e endpoint
// proprio, e quem sabe o nome dela a chama direto, sem passar por tela
// nenhuma. Por isso este portao le TODOS os arquivos de acao e exige que cada
// funcao exportada comece exigindo sessao, ferramenta ou edicao. Uma acao nova
// sem guarda derruba o portao, que e a unica coisa que impede o esquecimento.
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { prisma } from "@/lib/db";
import { ABAS_FICHA } from "@/lib/ficha";
import { navegacaoPara, primeiraRota, NAVEGACAO, ROTA_INICIAL } from "@/lib/nav";
import {
  anotarErro,
  bloqueioDeMinutos,
  conferirBloqueio,
  COOKIE_SESSAO,
  HORAS_SESSAO,
  limparTentativas,
  precisaRenovar,
  sessaoValida,
  TENTATIVAS_ATE_BLOQUEIO,
  validadeNova,
} from "@/lib/sessao";
import { FERRAMENTA_FICHA } from "@/lib/usuarios";
import { cifrarSenha } from "@/lib/usuarios-db";

const falhas: string[] = [];

/**
 * Tira comentarios do codigo antes de procurar a guarda nele.
 *
 * Sem isto o portao le texto e nao codigo: uma linha comentada com
 * `await exigirEdicao(` faz passar uma acao que nao guarda nada, e um
 * comentario qualquer contendo "await " faz falhar uma que guarda. Cadeia
 * dentro de texto entre aspas nao e tratada de proposito — nenhuma acao tem
 * `//` dentro de string, e o portao confere isso logo abaixo.
 */
function semComentarios(texto: string): string {
  return texto.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/[^\n]*/g, "");
}

// Quem este portao criou, para a limpeza apagar exatamente isso.
const criados: string[] = [];
const tentativas: string[] = [];
const limpar = async () => {
  await prisma.usuario.deleteMany({ where: { id: { in: criados } } });
  await prisma.tentativaLogin.deleteMany({ where: { usuario: { in: tentativas } } });
};
const ler = (caminho: string) => readFileSync(caminho, "utf8");

// 1. Toda Server Action guardada. acoes-sessao.ts e a propria porta: entrar e
// criar o primeiro acesso acontecem justamente por quem ainda nao tem sessao.
const PORTA = "acoes-sessao.ts";
const SEM_GUARDA = new Set(["entrar", "sair", "criarPrimeiroAdmin"]);
for (const arquivo of readdirSync("src/lib").filter((f) => f.startsWith("acoes-") && f.endsWith(".ts"))) {
  const caminho = join("src/lib", arquivo);
  const bruto = ler(caminho);
  if (!bruto.startsWith('"use server"')) {
    falhas.push(`${arquivo} esta entre as acoes e nao e "use server"`);
    continue;
  }
  // Comentario fora antes de qualquer coisa. Este portao procura a guarda no
  // texto, e texto nao distingue codigo de comentario: uma linha comentada
  // escrevendo `await exigirEdicao(` faria uma acao sem guarda nenhuma passar
  // como guardada.
  const fonte = semComentarios(bruto);
  // Corta no inicio de cada acao e olha o comeco de cada pedaco: a guarda e a
  // primeira linha, e casar corpo inteiro com expressao regular quebra no
  // primeiro corpo mais comprido que o esperado.
  //
  // As duas formas de declarar, e nao so `export async function`: "use
  // server" exporta tambem `export const x = async () => {}`, e uma acao
  // escrita assim ficava invisivel para todos os asserts deste arquivo.
  const pedacos = fonte.split(/export (?:async function |const (?=[A-Za-z_$][\w$]*\s*=\s*async))/).slice(1);
  for (const pedaco of pedacos) {
    const nome = pedaco.slice(0, pedaco.search(/[(\s=]/)).trim();
    if (arquivo === PORTA && SEM_GUARDA.has(nome)) continue;
    const guarda = pedaco.slice(0, 600);
    if (!/await (exigir(Sessao|Ferramenta|Edicao|Exclusao)|autorizarExclusao)\(/.test(guarda)) {
      falhas.push(`${arquivo}: ${nome} nao exige sessao — quem chamar a acao direto passa`);
      continue;
    }
    // E tem de ser o PRIMEIRO await da acao. `enviarCroqui` guardava dentro
    // do catch: o envio que dava certo gravava no disco sem permissao
    // nenhuma, e so o que falhava era barrado. Guarda depois do trabalho nao
    // e guarda — e um aviso depois do estrago.
    const primeiroAwait = pedaco.indexOf("await ");
    if (!/^await (exigir(Sessao|Ferramenta|Edicao|Exclusao)|autorizarExclusao)\(/.test(pedaco.slice(primeiroAwait))) {
      falhas.push(`${arquivo}: ${nome} faz trabalho antes de exigir permissao — a guarda nao e a primeira linha`);
    }
    // Acao que apaga pede autorizarExclusao: o perfil que apaga (o User nao
    // apaga) E a senha de um administrador (22/12/2026). O nome da funcao e o
    // que denuncia — apagar, remover, excluir, tirar. "tirar" entrou com o
    // anexo do lote, que apagava so com o perfil de edicao.
    if (/^(apagar|remover|excluir|tirar)/i.test(nome) && !/await autorizarExclusao\(/.test(guarda)) {
      falhas.push(`${arquivo}: ${nome} apaga sem a senha de um administrador`);
    }
  }
}

// 1b. A trava de toda exclusao. A sessao deixada aberta na mesa e o risco
// real da confeccao: a trava exige o perfil que apaga, confere a senha contra
// os administradores (e nao contra quem esta na sessao), e cai no bloqueio do
// login a cada senha errada — sem ele, a sessao aberta chutaria senha de admin
// sem fim.
const fonteSessao = semComentarios(ler("src/lib/sessao.ts"));
const trava = fonteSessao.slice(fonteSessao.indexOf("export async function autorizarExclusao"));
const corpoTrava = trava.slice(0, trava.indexOf("\n}\n"));
for (const [regra, oQue] of [
  [/await exigirExclusao\(/, "nao exige o perfil que apaga"],
  [/perfil: "admin"/, "nao confere a senha contra os administradores"],
  [/conferirSenha\(senha, /, "nao confere a senha"],
  [/conferirBloqueio\(/, "nao respeita o bloqueio por tentativas"],
  [/anotarErro\(/, "nao conta a senha errada no bloqueio"],
] as const) {
  if (!regra.test(corpoTrava)) falhas.push(`autorizarExclusao ${oQue}`);
}

// 2. Toda pagina do app atras de uma porta. O layout ja exige sessao; isto e
// a ferramenta: quem digita /relatorios sem ter a ferramenta e mandado de
// volta em vez de ver a tela.
function paginas(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? paginas(join(dir, e.name)) : e.name === "page.tsx" ? [join(dir, e.name)] : [],
  );
}
const doApp = paginas("src/app/(app)");
if (doApp.length < 8) falhas.push(`so ${doApp.length} paginas encontradas no grupo (app): o portao esta olhando o lugar errado`);
for (const caminho of doApp) {
  const fonte = ler(caminho);
  if (!/exigirFerramentaNaPagina\(|<Porta ferramenta=/.test(fonte)) {
    falhas.push(`${caminho} nao tem porta: a ferramenta nao e conferida`);
  }
}
// O layout nao pode voltar a esperar a sessao no corpo: com cacheComponents
// isso prende {children} inteiro atras do pedido e o build para.
const layout = ler("src/app/(app)/layout.tsx");
if (/await\s+sessao/.test(layout)) {
  falhas.push("o layout do app voltou a esperar a sessao no corpo: prende a rota inteira e quebra o build");
}
if (!layout.includes("ProvedorSessao")) falhas.push("o layout do app nao entrega a sessao para a tela");

// 2b. Tela que oferece exclusao pergunta quem pode excluir. O servidor recusa
// de qualquer jeito; o que isto evita e oferecer um caminho que termina em
// erro — foi assim que a gaveta do catalogo apareceu oferecendo "Excluir
// linha" para o perfil User.
function componentes(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? componentes(join(dir, e.name)) : e.name.endsWith(".tsx") ? [join(dir, e.name)] : [],
  );
}
// O dialogo da senha de admin nao oferece nada: so abre quando uma tela que
// ja perguntou podeExcluir o chama, e o "Excluir" dele confirma o pedido dela.
const SO_CONFIRMA = new Set([join("src/components/shell", "contexto-senha-admin.tsx")]);
for (const caminho of componentes("src/components")) {
  if (SO_CONFIRMA.has(caminho)) continue;
  const fonte = ler(caminho);
  const oferece = /aria-label="Excluir|>\s*Excluir|"Excluir"/.test(fonte);
  if (oferece && !fonte.includes("podeExcluir")) {
    falhas.push(`${caminho} oferece excluir sem perguntar podeExcluir: o perfil User veria o botao`);
  }
}

// 3. O croqui e o desenho da peca do cliente: a rota que o entrega byte a
// byte nao pode servir quem nao entrou.
const rota = ler("src/app/croqui/[arquivo]/route.ts");
if (!/sessaoAtual\(\)/.test(rota) || !/ferramentas\.includes\(/.test(rota) || !rota.includes('"/ficha-tecnica"')) {
  falhas.push("a rota do croqui voltou a servir sem sessao: quem tiver o endereco baixa a peca do cliente");
}
// As portas do cofre sao lista fechada, e esta escrita aqui tambem de
// proposito: a descricao de uma OP leva imagem do mesmo cofre, entao /ordens
// entrou, e a amostra da cor de um pedido mora nele tambem, entao /compras.
// Qualquer porta nova amplia quem baixa a peca do cliente, e abri-la tem de
// custar uma linha neste portao — nao pode passar despercebida.
const PORTAS_DO_COFRE = ['"/ficha-tecnica"', '"/ordens"', '"/compras"'];
for (const porta of rota.match(/"\/[a-z-]+"/g) ?? []) {
  if (!PORTAS_DO_COFRE.includes(porta)) {
    falhas.push(`a rota do croqui serve ${porta}, que nao esta na lista acordada de portas do cofre`);
  }
}

// 4. O cookie: so do servidor, e nao viaja para outro site.
const sessao = ler("src/lib/sessao.ts");
if (!/httpOnly: true/.test(sessao)) falhas.push("cookie de sessao sem httpOnly: o JavaScript da pagina leria o token");
if (!/sameSite: "lax"/.test(sessao)) falhas.push("cookie de sessao sem sameSite");
if (!/secure: process\.env\.NODE_ENV === "production"/.test(sessao)) {
  falhas.push("cookie de sessao sem secure em producao: o token viajaria em http");
}
if (COOKIE_SESSAO.trim() === "") falhas.push("o cookie de sessao esta sem nome");

// 4b. Trocar a senha fecha as outras sessoes da pessoa, como a redefinicao:
// senha trocada com a sessao velha ainda valendo nao troca nada.
const acoesSessao = ler("src/lib/acoes-sessao.ts");
if (!/deleteMany\(\{ where: \{ usuarioId: pessoa\.id, token: \{ not: s\.token \} \} \}\)/.test(acoesSessao)) {
  falhas.push("trocar a senha no primeiro acesso nao fecha as outras sessoes: a troca nao expulsa ninguem");
}

// 5. O relogio da sessao.
const agora = new Date("2027-01-01T12:00:00Z");
const validade = validadeNova(agora);
if (validade.getTime() - agora.getTime() !== HORAS_SESSAO * 3600_000) {
  falhas.push(`a sessao nasce com validade diferente de ${HORAS_SESSAO}h`);
}
if (!sessaoValida(validade, agora)) falhas.push("sessao recem-aberta deu por vencida");
if (sessaoValida(new Date(agora.getTime() - 1000), agora)) falhas.push("sessao vencida passou por valida");
if (precisaRenovar(validade, agora)) falhas.push("sessao recem-aberta pediu renovacao: gravaria a cada clique");
if (!precisaRenovar(new Date(agora.getTime() + 60_000), agora)) {
  falhas.push("sessao a um minuto do fim nao pediu renovacao: a pessoa cai no meio do trabalho");
}

// 6. A navegacao mostra so o que a pessoa alcanca — e nada mais, nem por um
// instante. Grupo que fica vazio sai junto, senao abre um menu em branco.
const sohFicha = navegacaoPara([FERRAMENTA_FICHA]);
if (sohFicha.flatMap((g) => g.itens).length !== 1) {
  falhas.push(`com uma ferramenta a navegacao mostrou ${sohFicha.flatMap((g) => g.itens).length} itens`);
}
if (sohFicha.some((g) => g.itens.length === 0)) falhas.push("a navegacao deixou um grupo sem item nenhum");
if (navegacaoPara([]).length !== 0) falhas.push("sem ferramenta nenhuma a navegacao ainda desenhou algo");
const todas = NAVEGACAO.flatMap((g) => g.itens.map((i) => i.href));
if (navegacaoPara(todas).flatMap((g) => g.itens).length !== todas.length) {
  falhas.push("com todas as ferramentas a navegacao perdeu item");
}
if (primeiraRota([FERRAMENTA_FICHA]) !== FERRAMENTA_FICHA) falhas.push("primeiraRota nao achou a unica ferramenta");
// A Ficha Tecnica abre o menu desde 22/12/2026, mas a casa continua entrando
// pelo quadro: a ordem do menu e de leitura, nao a porta de entrada.
if (primeiraRota(todas) !== ROTA_INICIAL) falhas.push("quem alcanca o quadro deixou de entrar por ele: a ordem do menu virou a porta de entrada");

// 6b. A ficha aberta do quadro (22/12/2026) passa pela porta do QUADRO, e
// por isso so le: sem abas editaveis, no modo leitura, e sem os dados do
// Pre-custo no payload — quem tem so o quadro nao alcanca custo nenhum.
const fichaDoQuadro = ler("src/app/(app)/ordens/ficha/[referencia]/page.tsx");
if (!/exigirFerramentaNaPagina\("\/ordens"\)/.test(fichaDoQuadro)) {
  falhas.push("a ficha aberta do quadro deixou de exigir a ferramenta do quadro");
}
if (!/abasPermitidas=\{\[\]\}/.test(fichaDoQuadro) || !/\bleitura\b/.test(fichaDoQuadro)) {
  falhas.push("a ficha aberta do quadro deixou de ser so leitura");
}
if (!/materiasPrimas: \[\]/.test(fichaDoQuadro)) {
  falhas.push("a ficha aberta do quadro manda as materias-primas do Pre-custo para o navegador");
}

// 7. A ficha desenha as oito abas, na ordem do papel — a quebra de pagina se
// decide pela posicao nela. Ate 13/12 ela desenhava so as liberadas; desde
// 14/12 a aba que a pessoa nao tem aparece e nasce bloqueada, porque quem
// abre a ficha precisa ver a peca inteira. Que o bloqueio existe e funciona e
// assunto do portao permissao-aba; aqui so se confere que a sessao continua
// chegando ate a tela, e que a lista nao deixou de sair de ABAS_FICHA.
const fichaTsx = ler("src/components/ficha/ficha-prototipo.tsx");
if (!/abasPermitidas/.test(fichaTsx)) falhas.push("a ficha nao recebe mais as abas permitidas");
// O modo leitura (a ficha aberta do quadro) tira so o Pre-custo, e da mesma lista.
if (!/const abas = leitura \? ABAS_FICHA\.filter\(\(a\) => a\.id !== "pre-custo"\) : ABAS_FICHA;/.test(fichaTsx)) {
  falhas.push("as abas da ficha deixaram de sair de ABAS_FICHA: a ordem do papel sai junto");
}
if (!/bloqueada\(/.test(fichaTsx)) {
  falhas.push("a ficha nao usa mais as abas da sessao: ou voltou a esconder a aba, ou parou de bloquea-la");
}
if (ABAS_FICHA.length !== 8) falhas.push(`a ficha tem ${ABAS_FICHA.length} abas: a permissao por aba conta 8`);

// 12. A porta conta tentativa errada e fecha por um tempo.
//
// Sem isto nada custa nada a quem erra: a senha que a pessoa escolhe no
// primeiro acesso tem 8 caracteres, e 8 caracteres sem contador caem em forca
// bruta. Importa no dia em que o sistema sair da rede da casa, e sai barato
// agora.
//
// O bloqueio cresce em vez de ser fixo. Fechar 15 minutos no terceiro erro
// puniria quem errou a tecla com o Caps travado; nao fechar nunca deixa a
// porta aberta. Entao: 3 erros fecham por 1 minuto, cada erro depois dobra, e
// o teto segura em 15.
for (const [erros, esperado] of [[0, 0], [1, 0], [2, 0], [3, 1], [4, 2], [5, 4], [6, 8], [7, 15], [8, 15], [40, 15]] as const) {
  const deu = bloqueioDeMinutos(erros);
  if (deu !== esperado) falhas.push(`bloqueioDeMinutos(${erros}) deu ${deu}, esperado ${esperado}`);
}
if (TENTATIVAS_ATE_BLOQUEIO !== 3) {
  falhas.push(`a porta fecha em ${TENTATIVAS_ATE_BLOQUEIO} tentativas, e o combinado sao 3`);
}

async function main() {
  // 8. Ida e volta pelo banco: a sessao vence, some ao vencer e cai junto com
  // o usuario. Sem o cascade, apagar alguem deixaria a sessao dele aberta.
  const usuario = await prisma.usuario.create({
    data: {
      nome: "Portao",
      sobrenome: `Sessao${Date.now()}`,
      usuario: `PortaoSessao${Date.now()}#BB`,
      senhaHash: cifrarSenha("qualquer-uma", 1024),
      perfil: "user",
      ferramentas: [],
      abasFicha: [],
    },
  });
  criados.push(usuario.id);
  await prisma.sessao.create({ data: { token: `t-${usuario.id}`, usuarioId: usuario.id, expiraEm: validadeNova() } });
  const vencida = await prisma.sessao.create({
    data: { token: `v-${usuario.id}`, usuarioId: usuario.id, expiraEm: new Date(Date.now() - 1000) },
  });
  if (sessaoValida(vencida.expiraEm)) falhas.push("sessao gravada vencida passou por valida");

  await prisma.usuario.delete({ where: { id: usuario.id } });
  const sobraram = await prisma.sessao.count({ where: { usuarioId: usuario.id } });
  if (sobraram !== 0) {
    falhas.push(`${sobraram} sessao(oes) sobreviveram ao usuario excluido: o acesso dele continuaria aberto`);
  }

  // 13. O contador, contra o banco. Tres erros fecham a porta, e enquanto ela
  // esta fechada nem a senha certa entra — senao o bloqueio seria so um aviso.
  const chave = `__portao_tentativa_${Date.now()}__`;
  tentativas.push(chave);
  for (let i = 0; i < 2; i += 1) await anotarErro(chave);
  if ((await conferirBloqueio(chave)).bloqueado) falhas.push("a porta fechou antes da terceira tentativa");
  await anotarErro(chave);
  const fechada = await conferirBloqueio(chave);
  if (!fechada.bloqueado) falhas.push("tres tentativas erradas nao fecharam a porta");
  if (fechada.minutos < 1) falhas.push(`a porta fechou por ${fechada.minutos} minuto(s): bloqueio de zero nao bloqueia`);

  // Entrar limpa o contador: quem acerta depois de errar duas vezes nao fica
  // a uma tecla de ser trancado para sempre.
  await limparTentativas(chave);
  if ((await conferirBloqueio(chave)).bloqueado) falhas.push("entrar nao limpou o contador de tentativas");
  await anotarErro(chave);
  if ((await conferirBloqueio(chave)).bloqueado) falhas.push("o contador nao voltou a zero: um erro depois de entrar ja trancou");

  // Usuario que nao existe conta igual. Contar so para quem existe
  // transformaria o bloqueio num detector de nomes: quem nunca tranca, nao
  // esta cadastrado.
  const fantasma = `__portao_fantasma_${Date.now()}__`;
  tentativas.push(fantasma);
  for (let i = 0; i < TENTATIVAS_ATE_BLOQUEIO; i += 1) await anotarErro(fantasma);
  if (!(await conferirBloqueio(fantasma)).bloqueado) {
    falhas.push("usuario inexistente nao e contado: quem nunca tranca esta dizendo que nao existe");
  }

  // O que este portao contou sai do banco tambem quando ele passa: `limpar`
  // so roda no caminho do erro, e contador de tentativa sobrando se acumula a
  // cada `npm run check` ate o expurgo de 24h levar.
  await limpar();

  await prisma.$disconnect();
  if (falhas.length > 0) {
    console.error(`sessao: ${falhas.length} falha(s)`);
    for (const f of falhas) console.error(`  - ${f}`);
    process.exit(1);
  }
  console.log(
    `sessao: ${doApp.length} paginas atras de porta, toda Server Action exigindo sessao e toda que apaga exigindo exclusao, toda exclusao (apagar, remover, excluir, tirar) com o perfil que apaga e a senha de um administrador, sob o bloqueio de tentativas do login, nenhuma tela oferecendo excluir a quem nao exclui, croqui so para quem entrou, cookie httpOnly/sameSite/secure, sessao de ${HORAS_SESSAO}h que vence, renova e cai com o usuario.`,
  );
  process.exit(0);
}

// A limpeza roda tambem quando o portao morre no meio: ele cria gente de
// mentira no banco em que a casa trabalha, e usuario sobrando aparece na tela
// de Configuracoes como pessoa de verdade. Por id, nunca por padrao de nome.
main().catch(async (erro) => {
  await limpar().catch(() => {});
  console.error("sessao: erro —", erro instanceof Error ? erro.message : erro);
  process.exit(1);
});
