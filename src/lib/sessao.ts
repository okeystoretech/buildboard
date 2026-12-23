// A porta do sistema: quem entrou, o que essa pessoa alcanca, e o que ela
// pode mexer.
//
// Tudo aqui e de servidor. O navegador guarda so o token da sessao, num
// cookie que o JavaScript da pagina nao le (httpOnly) — permissao conferida
// no cliente e sugestao, nao controle: quem fala com a Server Action direto
// nao passa pela tela.
// Sem o pacote "server-only": next/headers e node:crypto ja recusam o
// navegador, e um pacote a mais so para a mensagem de erro ficar bonita nao
// paga o seu peso.
import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { primeiraRota } from "@/lib/nav";
import { prisma } from "@/lib/db";
import { contarAtrasadas } from "@/lib/ordens-db";
import { conferirSenha } from "@/lib/usuarios-db";
import {
  abasDe,
  ferramentasDe,
  podeExcluir,
  type Perfil,
  type ResumoUsuario,
} from "@/lib/usuarios";

export const COOKIE_SESSAO = "bb_sessao";

// Doze horas: a sessao cobre um turno inteiro. Renovada quando falta menos de
// uma hora, para ninguem ser posto para fora no meio de uma ficha — o
// rascunho fica no navegador, mas a interrupcao e real.
export const HORAS_SESSAO = 12;
const RENOVAR_COM_MENOS_DE_MS = 60 * 60 * 1000;

export type SessaoAtiva = {
  readonly token: string;
  readonly usuario: ResumoUsuario;
  readonly ferramentas: readonly string[];
  readonly abas: readonly string[];
  readonly podeExcluir: boolean;
};

export function validadeNova(agora = new Date()): Date {
  return new Date(agora.getTime() + HORAS_SESSAO * 60 * 60 * 1000);
}

/** Se a sessao ainda vale neste instante. */
export function sessaoValida(expiraEm: Date, agora = new Date()): boolean {
  return expiraEm.getTime() > agora.getTime();
}

/** Se vale a pena renovar: perto do fim, e so ai, para nao gravar a cada clique. */
export function precisaRenovar(expiraEm: Date, agora = new Date()): boolean {
  return expiraEm.getTime() - agora.getTime() < RENOVAR_COM_MENOS_DE_MS;
}

function comoSessao(linha: {
  token: string;
  usuario: {
    id: string;
    nome: string;
    sobrenome: string;
    usuario: string;
    perfil: string | null;
    ferramentas: string[];
    abasFicha: string[];
    precisaTrocarSenha: boolean;
  };
}): SessaoAtiva {
  const u: ResumoUsuario = {
    id: linha.usuario.id,
    nome: linha.usuario.nome,
    sobrenome: linha.usuario.sobrenome,
    usuario: linha.usuario.usuario,
    perfil: (linha.usuario.perfil as Perfil | null) ?? null,
    ferramentas: linha.usuario.ferramentas,
    abasFicha: linha.usuario.abasFicha,
    precisaTrocarSenha: linha.usuario.precisaTrocarSenha,
  };
  return {
    token: linha.token,
    usuario: u,
    ferramentas: ferramentasDe(u),
    abas: abasDe(u),
    podeExcluir: podeExcluir(u),
  };
}

/** A sessao de quem esta pedindo a pagina, ou null. Nao redireciona. */
export async function sessaoAtual(): Promise<SessaoAtiva | null> {
  const token = (await cookies()).get(COOKIE_SESSAO)?.value;
  if (!token) return null;

  const linha = await prisma.sessao.findUnique({ where: { token }, include: { usuario: true } });
  if (linha === null) return null;
  if (!sessaoValida(linha.expiraEm)) {
    // Sessao vencida sai da tabela: deixa-la ali so acumularia lixo que
    // continua parecendo acesso para quem olha o banco.
    await prisma.sessao.deleteMany({ where: { token } });
    return null;
  }
  if (precisaRenovar(linha.expiraEm)) {
    await prisma.sessao.update({ where: { token }, data: { expiraEm: validadeNova() } });
  }
  return comoSessao(linha);
}

/**
 * Abre a sessao de quem acertou usuario e senha.
 *
 * A resposta e a mesma para usuario que nao existe e para senha errada: dizer
 * qual dos dois falhou entrega a lista de quem trabalha na casa a quem estiver
 * tentando.
 */
/** Quantos erros seguidos fecham a porta. */
export const TENTATIVAS_ATE_BLOQUEIO = 3;
const BLOQUEIO_MAXIMO_MIN = 15;
// Tentativa parada ha mais de um dia nao diz mais nada sobre quem esta
// tentando, e guardada so faria a tabela crescer com nome inventado.
const ESQUECER_APOS_MS = 24 * 60 * 60 * 1000;

/**
 * Por quantos minutos a porta fica fechada depois de `erros` tentativas.
 *
 * Cresce em vez de ser fixo. Fechar 15 minutos no terceiro erro puniria quem
 * errou a tecla com o Caps travado, e e assim que um controle de seguranca
 * vira motivo para alguem desliga-lo. Nao fechar nunca deixa a porta aberta
 * para quem tem tempo: a senha que a pessoa escolhe no primeiro acesso tem 8
 * caracteres.
 *
 * Entao 3 erros fecham por 1 minuto, cada erro depois dobra, e o teto segura
 * em 15 — passando disso o bloqueio deixa de proteger e vira um jeito de
 * trancar alguem de fora de proposito, so sabendo o login dela.
 */
export function bloqueioDeMinutos(erros: number): number {
  if (erros < TENTATIVAS_ATE_BLOQUEIO) return 0;
  return Math.min(2 ** (erros - TENTATIVAS_ATE_BLOQUEIO), BLOQUEIO_MAXIMO_MIN);
}

// O que foi digitado, em caixa baixa e com teto de tamanho: a chave vem de
// fora, e campo sem teto vira linha de banco do tamanho que o outro lado
// quiser.
const chaveDaTentativa = (usuario: string) => usuario.trim().toLocaleLowerCase("pt-BR").slice(0, 120);

/** Se a porta esta fechada para este login, e por quantos minutos ainda. */
export async function conferirBloqueio(usuario: string): Promise<{ bloqueado: boolean; minutos: number }> {
  const t = await prisma.tentativaLogin.findUnique({ where: { usuario: chaveDaTentativa(usuario) } });
  if (t?.bloqueadoAte == null) return { bloqueado: false, minutos: 0 };
  const faltam = t.bloqueadoAte.getTime() - Date.now();
  // Arredonda para cima: dizer "0 minutos" a quem ainda nao pode entrar e
  // mandar a pessoa tentar de novo na hora e levar a mesma recusa.
  return faltam <= 0 ? { bloqueado: false, minutos: 0 } : { bloqueado: true, minutos: Math.ceil(faltam / 60_000) };
}

/** Mais uma errada neste login. */
export async function anotarErro(usuario: string): Promise<void> {
  const chave = chaveDaTentativa(usuario);
  // Incremento do banco, e nao ler-somar-gravar: duas tentativas na mesma
  // hora leriam o mesmo numero e a segunda apagaria a primeira — que e
  // exatamente o que quem tenta em paralelo faria para nunca chegar a tres.
  const t = await prisma.tentativaLogin.upsert({
    where: { usuario: chave },
    create: { usuario: chave, erros: 1 },
    update: { erros: { increment: 1 } },
  });
  const minutos = bloqueioDeMinutos(t.erros);
  if (minutos > 0) {
    await prisma.tentativaLogin.update({
      where: { usuario: chave },
      data: { bloqueadoAte: new Date(Date.now() + minutos * 60_000) },
    });
  }
  await prisma.tentativaLogin.deleteMany({ where: { ultimaEm: { lt: new Date(Date.now() - ESQUECER_APOS_MS) } } });
}

/** Entrou: o contador deste login volta a zero. */
export async function limparTentativas(usuario: string): Promise<void> {
  await prisma.tentativaLogin.deleteMany({ where: { usuario: chaveDaTentativa(usuario) } });
}

export async function abrirSessao(
  usuario: unknown,
  senha: unknown,
): Promise<{ ok: true; precisaTrocarSenha: boolean } | { ok: false; erro: string }> {
  const recusa = { ok: false, erro: "Usuário ou senha não confere." } as const;
  if (typeof usuario !== "string" || typeof senha !== "string") return recusa;

  // A porta fechada recusa antes de olhar a senha, e recusa a senha certa
  // junto: bloqueio que deixa a senha certa passar e so um aviso.
  const bloqueio = await conferirBloqueio(usuario);
  if (bloqueio.bloqueado) {
    return {
      ok: false,
      erro: `Muitas tentativas. Tente de novo em ${bloqueio.minutos} minuto${bloqueio.minutos === 1 ? "" : "s"}.`,
    };
  }

  const pessoa = await prisma.usuario.findUnique({ where: { usuario: usuario.trim() } });
  if (pessoa === null || !conferirSenha(senha, pessoa.senhaHash)) {
    // Conta tambem para login que nao existe: contar so para quem existe
    // faria do bloqueio um detector de nomes.
    await anotarErro(usuario);
    return recusa;
  }
  await limparTentativas(usuario);

  const token = randomBytes(32).toString("hex");
  await prisma.sessao.create({ data: { token, usuarioId: pessoa.id, expiraEm: validadeNova() } });
  (await cookies()).set(COOKIE_SESSAO, token, {
    httpOnly: true,
    sameSite: "lax",
    // Em producao o cookie so viaja em https; em desenvolvimento o servidor e
    // http, e exigir https aqui deixaria ninguem entrar na propria maquina.
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: HORAS_SESSAO * 60 * 60,
  });
  return { ok: true, precisaTrocarSenha: pessoa.precisaTrocarSenha };
}

export async function fecharSessao(): Promise<void> {
  const caixa = await cookies();
  const token = caixa.get(COOKIE_SESSAO)?.value;
  if (token) await prisma.sessao.deleteMany({ where: { token } });
  caixa.delete(COOKIE_SESSAO);
}

export class SemPermissao extends Error {
  constructor(mensagem: string) {
    super(mensagem);
    this.name = "SemPermissao";
  }
}

/**
 * Exige alguem logado. E a primeira linha de toda Server Action.
 *
 * Erro e nao redirect: Server Action nao e pagina, e quem a chama sem sessao
 * nao esta navegando — esta falando com o servidor por fora da tela.
 */
export async function exigirSessao(): Promise<SessaoAtiva> {
  const s = await sessaoAtual();
  if (s === null) throw new SemPermissao("Sessão encerrada. Entre de novo.");
  return s;
}

/** Exige alguem logado que alcance a ferramenta. */
export async function exigirFerramenta(chave: string): Promise<SessaoAtiva> {
  const s = await exigirSessao();
  if (!s.ferramentas.includes(chave)) throw new SemPermissao("Você não tem acesso a esta ferramenta.");
  return s;
}

/**
 * Exige quem possa mexer na ferramenta: hoje, quem a alcanca.
 *
 * Os tres perfis editam — o que distingue o User e nao apagar. Existe como
 * funcao propria, e nao como `exigirFerramenta` direto, porque o dia em que
 * houver um perfil so-leitura a regra entra aqui, num lugar so, e nao em
 * dezenas de acoes.
 */
export async function exigirEdicao(chave?: string): Promise<SessaoAtiva> {
  return chave === undefined ? exigirSessao() : exigirFerramenta(chave);
}

/**
 * Exige quem possa excluir. E a unica coisa que o perfil User nao faz.
 *
 * Aqui e que a promessa da tela vira regra — esconder o botao no cliente nao
 * impede ninguem de chamar a Server Action direto.
 */
export async function exigirExclusao(chave?: string): Promise<SessaoAtiva> {
  const s = await exigirEdicao(chave);
  if (!s.podeExcluir) throw new SemPermissao("Seu perfil não exclui: peça a quem administra.");
  return s;
}

/**
 * Toda exclusao do sistema passa por aqui (22/12/2026): o perfil que apaga E
 * a senha de um administrador, qualquer um que exista.
 *
 * A senha nao e de quem esta na sessao: sessao aberta num computador que ficou
 * sozinho basta para um clique, e e um admin que responde pelo que some.
 *
 * Chutar a senha de admin cai no mesmo bloqueio do login, com uma chave por
 * pessoa que pede: sem ele, quem tem sessao aberta teria tentativas sem fim
 * contra a senha de todos os admins de uma vez.
 */
export async function autorizarExclusao(
  chave: string,
  senha: unknown,
): Promise<{ ok: true; sessao: SessaoAtiva } | { ok: false; erros: string[] }> {
  const s = await exigirExclusao(chave);
  if (typeof senha !== "string" || senha === "") {
    return { ok: false, erros: ["Digite a senha de um administrador para confirmar."] };
  }
  const porta = `exclusao:${s.usuario.id}`;
  const bloqueio = await conferirBloqueio(porta);
  if (bloqueio.bloqueado) {
    return {
      ok: false,
      erros: [`Muitas tentativas. Tente de novo em ${bloqueio.minutos} minuto${bloqueio.minutos === 1 ? "" : "s"}.`],
    };
  }
  const admins = await prisma.usuario.findMany({ where: { perfil: "admin" }, select: { senhaHash: true } });
  if (!admins.some((a) => conferirSenha(senha, a.senhaHash))) {
    await anotarErro(porta);
    return { ok: false, erros: ["Essa não é a senha de um administrador."] };
  }
  await limparTentativas(porta);
  return { ok: true, sessao: s };
}

/**
 * A porta de uma pagina: exige sessao e acesso a ferramenta.
 *
 * Redireciona em vez de dar erro, ao contrario das Server Actions: aqui quem
 * chega esta navegando, e uma tela de erro no lugar de uma pagina que ela nao
 * alcanca so diz "existe algo aqui que voce nao ve". Vai para a primeira
 * ferramenta que ela tem — o schema garante que ha pelo menos uma.
 */
export async function exigirFerramentaNaPagina(chave: string): Promise<SessaoAtiva> {
  const s = await sessaoAtual();
  if (s === null) redirect("/login");
  if (!s.ferramentas.includes(chave)) redirect(primeiraRota(s.ferramentas));
  return s;
}

/**
 * O selo de atraso da barra lateral: quantos lotes vencidos, ou null para quem
 * nao alcanca o quadro.
 *
 * A permissao e conferida aqui, no servidor, e nao escondendo o selo no
 * cliente: quem nao tem o quadro nao recebe nem o numero. Fica em dia sem
 * mecanismo proprio: o quadro chama router.refresh() a cada movimento e a cada
 * aviso de outra pessoa, e o refresh refaz o layout junto.
 */
export async function atrasadasDaTela(): Promise<number | null> {
  const s = await sessaoAtual();
  if (s === null || !s.ferramentas.includes("/ordens")) return null;
  return contarAtrasadas(new Date());
}

/**
 * O recorte da sessao que a tela desenha.
 *
 * Sem sessao, redireciona para a porta: redirect interrompe a renderizacao,
 * entao esta funcao so devolve alguem de fato logado.
 */
export async function sessaoDaTela(): Promise<{
  nome: string;
  sobrenome: string;
  usuario: string;
  perfil: Perfil | null;
  ferramentas: readonly string[];
  podeExcluir: boolean;
}> {
  const s = await sessaoAtual();
  if (s === null) redirect("/login");
  if (s.usuario.precisaTrocarSenha) redirect("/primeiro-acesso");
  return {
    nome: s.usuario.nome,
    sobrenome: s.usuario.sobrenome,
    usuario: s.usuario.usuario,
    perfil: s.usuario.perfil,
    ferramentas: s.ferramentas,
    podeExcluir: s.podeExcluir,
  };
}

/** Quantas pessoas existem. Zero significa sistema recem-instalado. */
export function contarUsuarios(): Promise<number> {
  return prisma.usuario.count();
}
