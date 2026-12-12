// O usuario no banco: sortear a senha, guardar so o hash dela, e gravar o
// cadastro. Fica fora de usuarios.ts porque nada aqui e puro — e crypto e
// Prisma, que nao podem entrar no navegador.
import { randomBytes, randomInt, scryptSync, timingSafeEqual } from "node:crypto";
import { prisma } from "@/lib/db";
import {
  nomeDeUsuario,
  UsuarioSchema,
  type Perfil,
  type ResumoUsuario,
} from "@/lib/usuarios";

// Sem I, O, 0 e 1: a senha nasce para ser lida em voz alta ou colada num
// e-mail, e "l" e "1" na mesma linha viram um chamado de suporte.
const ALFABETO = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
const TAMANHO_SENHA = 12;

// 16384 e o N que o Node recomenda para scrypt interativo. Vai gravado no
// hash para que subir o custo um dia nao invalide as senhas ja gravadas.
const CUSTO = 16384;

export function senhaAleatoria(tamanho = TAMANHO_SENHA): string {
  let s = "";
  // randomInt e do gerador criptografico; Math.random daria senha adivinhavel.
  for (let i = 0; i < tamanho; i++) s += ALFABETO[randomInt(ALFABETO.length)];
  return s;
}

export function cifrarSenha(senha: string, custo = CUSTO): string {
  const sal = randomBytes(16).toString("hex");
  const hash = scryptSync(senha, sal, 64, { N: custo, r: 8, p: 1, maxmem: 128 * custo * 8 * 2 }).toString("hex");
  return `scrypt$${custo}$${sal}$${hash}`;
}

/**
 * Confere a senha contra o hash gravado.
 *
 * timingSafeEqual e nao `===`: a comparacao comum devolve mais cedo no
 * primeiro byte diferente, e o tempo da resposta conta a senha byte a byte
 * para quem mede. Ainda nao ha tela de login que chame isto — existe para
 * quando houver, e para o portao poder exercitar o par cifrar/conferir.
 */
export function conferirSenha(senha: string, gravado: string): boolean {
  const [algoritmo, custo, sal, hash] = gravado.split("$");
  if (algoritmo !== "scrypt" || !custo || !sal || !hash) return false;
  const n = Number(custo);
  if (!Number.isInteger(n) || n < 2) return false;
  const esperado = Buffer.from(hash, "hex");
  const calculado = scryptSync(senha, sal, esperado.length, { N: n, r: 8, p: 1, maxmem: 128 * n * 8 * 2 });
  return esperado.length === calculado.length && timingSafeEqual(esperado, calculado);
}

export type ResultadoUsuario =
  | { ok: true; usuario: string; senha: string }
  | { ok: false; erros: string[] };

export async function listarUsuarios(): Promise<ResumoUsuario[]> {
  const linhas = await prisma.usuario.findMany({ orderBy: { criadoEm: "asc" } });
  return linhas.map((u) => ({
    id: u.id,
    nome: u.nome,
    sobrenome: u.sobrenome,
    usuario: u.usuario,
    perfil: (u.perfil as Perfil | null) ?? null,
    ferramentas: u.ferramentas,
    abasFicha: u.abasFicha,
    precisaTrocarSenha: u.precisaTrocarSenha,
  }));
}

/**
 * Cadastra alguem e devolve o login e a senha, uma vez so.
 *
 * A senha em claro sai daqui e nao volta nunca mais: o banco guarda o hash, e
 * quem cadastrou tem a tela para copiar e mandar. Perdida, so trocando.
 *
 * Com perfil marcado, ferramentas e abas vao vazias para o banco: quem manda
 * e o perfil, e guardar a lista junto criaria duas respostas para "o que esta
 * pessoa alcanca" — livres para discordar no dia em que uma tela nova entrar.
 */
export async function criarUsuario(entrada: unknown): Promise<ResultadoUsuario> {
  const r = UsuarioSchema.safeParse(entrada);
  if (!r.success) return { ok: false, erros: r.error.issues.map((i) => i.message) };
  const dados = r.data;

  const tomados = (await prisma.usuario.findMany({ select: { usuario: true } })).map((u) => u.usuario);
  const usuario = nomeDeUsuario(dados.nome, dados.sobrenome, tomados);
  const senha = senhaAleatoria();

  try {
    await prisma.usuario.create({
      data: {
        nome: dados.nome,
        sobrenome: dados.sobrenome,
        usuario,
        senhaHash: cifrarSenha(senha),
        perfil: dados.perfil,
        ferramentas: dados.perfil === null ? dados.ferramentas : [],
        abasFicha: dados.perfil === null ? dados.abasFicha : [],
      },
    });
  } catch (erro) {
    if (typeof erro === "object" && erro !== null && "code" in erro && erro.code === "P2002") {
      return { ok: false, erros: [`O login ${usuario} acabou de ser usado. Tente de novo.`] };
    }
    throw erro;
  }
  return { ok: true, usuario, senha };
}

/**
 * Sorteia uma senha nova para alguem que perdeu a sua.
 *
 * Fecha as sessoes abertas dessa pessoa junto: senha redefinida com a sessao
 * velha ainda valendo nao redefine nada — quem estava dentro continua dentro.
 *
 * E volta a pedir a pergunta do primeiro acesso, porque e exatamente a mesma
 * situacao: senha sorteada por outra pessoa, que quem recebe deve poder
 * trocar.
 */
export async function redefinirSenha(id: unknown): Promise<ResultadoUsuario> {
  if (typeof id !== "string" || id.trim() === "") return { ok: false, erros: ["Usuário inválido."] };

  const senha = senhaAleatoria();
  try {
    const u = await prisma.usuario.update({
      where: { id },
      data: { senhaHash: cifrarSenha(senha), precisaTrocarSenha: true },
    });
    await prisma.sessao.deleteMany({ where: { usuarioId: id } });
    return { ok: true, usuario: u.usuario, senha };
  } catch {
    return { ok: false, erros: ["Este usuário não existe mais."] };
  }
}

export async function excluirUsuario(id: string): Promise<{ ok: true } | { ok: false; erros: string[] }> {
  try {
    await prisma.usuario.delete({ where: { id } });
    return { ok: true };
  } catch {
    return { ok: false, erros: ["Este usuário não existe mais."] };
  }
}
