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
export async function abrirSessao(
  usuario: unknown,
  senha: unknown,
): Promise<{ ok: true; precisaTrocarSenha: boolean } | { ok: false; erro: string }> {
  const recusa = { ok: false, erro: "Usuário ou senha não confere." } as const;
  if (typeof usuario !== "string" || typeof senha !== "string") return recusa;

  const pessoa = await prisma.usuario.findUnique({ where: { usuario: usuario.trim() } });
  if (pessoa === null || !conferirSenha(senha, pessoa.senhaHash)) return recusa;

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
