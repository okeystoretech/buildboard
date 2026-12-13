// Quem usa o sistema, e o que cada um alcanca. O que esta aqui e puro de
// proposito — a lista de ferramentas, a regra dos perfis, o nome de usuario e
// a validacao do cadastro — para o portao scripts/checks/usuarios.ts
// exercitar sem banco nem navegador, e para o formulario usar a mesma regra
// que a Server Action aplica.
//
// A senha nao mora aqui: sortear e conferir senha e coisa de servidor, e vive
// em usuarios-db.ts.
import { z } from "zod";
import { ABAS_FICHA } from "@/lib/ficha";
import { NAVEGACAO } from "@/lib/nav";

export type Ferramenta = { readonly chave: string; readonly nome: string; readonly grupo: string };

// As ferramentas sao a propria navegacao, nao uma segunda lista: uma tela nova
// aparece sozinha no cadastro, e uma lista propria ficaria para tras no dia em
// que alguem acrescentasse um modulo.
export const FERRAMENTAS: readonly Ferramenta[] = NAVEGACAO.flatMap((g) =>
  g.itens.map((i) => ({ chave: i.href, nome: i.rotulo, grupo: g.grupo })),
);

// A ficha e a unica ferramenta que se abre por dentro: liberar a ficha nao
// diz quais das oito abas a pessoa ve.
export const FERRAMENTA_FICHA = "/ficha-tecnica";

export const PERFIS = [
  {
    id: "admin",
    nome: "Admin",
    descricao: "Todas as ferramentas do sistema, com permissão para editar e excluir qualquer item.",
  },
  {
    id: "user",
    nome: "User",
    descricao: "Acesso a tudo e pode editar, sem permissão para excluir nada.",
  },
] as const;
export type Perfil = (typeof PERFIS)[number]["id"];

/**
 * Como o perfil aparece para quem entrou, na barra do topo.
 *
 * "Usuario" e nao "User" como em PERFIS: ali e o rotulo do controle no
 * cadastro, que espelha o nome do perfil no sistema; aqui e o que a pessoa le
 * sobre si mesma, e ela le em portugues. Sem perfil e o terceiro caso do
 * pedido — alcanca so as ferramentas marcadas —, e ele precisa de nome
 * proprio: deixar em branco faria a barra parecer quebrada.
 */
export function nomeDoPerfil(perfil: Perfil | null): string {
  if (perfil === "admin") return "Admin";
  if (perfil === "user") return "Usuário";
  return "Acesso por ferramenta";
}

/** O sufixo da casa no nome de usuario. */
export const SUFIXO_USUARIO = "#BB";

export type Permissoes = {
  readonly perfil: Perfil | null;
  readonly ferramentas: readonly string[];
  readonly abasFicha: readonly string[];
};

/**
 * O nome de usuario, gerado do nome: "Marcos Lucas" vira "MarcosLucas#BB".
 *
 * Sem acento e sem espaco porque e o que a pessoa digita para entrar, e
 * "Joao" e "João" seriam dois logins para a mesma pessoa. Se o nome ja estiver
 * tomado entra um numero antes do sufixo — dois Marcos Lucas na casa e
 * questao de tempo, e o segundo nao pode herdar o login do primeiro.
 */
export function nomeDeUsuario(
  nome: string,
  sobrenome: string,
  tomados: readonly string[] = [],
): string {
  const limpo = `${nome} ${sobrenome}`
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^A-Za-z0-9]/g, "");
  const base = limpo === "" ? "Usuario" : limpo;
  const usados = new Set(tomados);
  let candidato = `${base}${SUFIXO_USUARIO}`;
  for (let n = 2; usados.has(candidato); n++) candidato = `${base}${n}${SUFIXO_USUARIO}`;
  return candidato;
}

/**
 * As ferramentas que a pessoa alcanca.
 *
 * Admin e User abrem tudo — a diferenca entre os dois nao e o que veem, e o
 * que podem mexer. Sem perfil, vale a lista marcada.
 */
export function ferramentasDe(p: Permissoes): readonly string[] {
  return p.perfil === null ? p.ferramentas : FERRAMENTAS.map((f) => f.chave);
}

/** As abas da ficha que a pessoa alcanca. Mesma regra das ferramentas. */
export function abasDe(p: Permissoes): readonly string[] {
  return p.perfil === null ? p.abasFicha : ABAS_FICHA.map((a) => a.id);
}

/**
 * Se a pessoa pode excluir.
 *
 * O perfil User edita o que alcanca e nao apaga nada: e o unico limite que
 * resta entre os tres casos, porque editar todos editam. Nao ha funcao
 * `podeEditar` de proposito — ela devolveria sempre `true`, e um `if` que
 * nunca e falso so engana quem le.
 *
 * Criar, redefinir e excluir USUARIO tambem passam por aqui, e nao por
 * edicao: quem pode cadastrar gente cadastra um Admin e vira Admin, o que
 * desfaria o limite sozinho. "Editar dados" e o trabalho do dia — ficha,
 * pasta, catalogo —, nao a administracao de quem entra.
 */
export function podeExcluir(p: Permissoes): boolean {
  return p.perfil !== "user";
}

const texto = z.string().trim().min(1, "Campo obrigatório");
const chavesFerramenta = new Set(FERRAMENTAS.map((f) => f.chave));
const chavesAba = new Set<string>(ABAS_FICHA.map((a) => a.id));

/**
 * O cadastro que chega do navegador.
 *
 * A gravacao e Server Action, logo endpoint publico: ferramenta que nao
 * existe nao passa — seria liberar uma rota que ninguem ve na tela —, e um
 * cadastro que nao libera nada nao passa, porque entraria no sistema sem
 * alcancar tela nenhuma.
 */
export const UsuarioSchema = z
  .object({
    nome: texto,
    sobrenome: texto,
    perfil: z.enum(["admin", "user"]).nullable(),
    ferramentas: z.array(z.string()).default([]),
    abasFicha: z.array(z.string()).default([]),
  })
  .superRefine((u, ctx) => {
    for (const f of u.ferramentas) {
      if (!chavesFerramenta.has(f)) {
        ctx.addIssue({ code: "custom", path: ["ferramentas"], message: `Ferramenta desconhecida: ${f}` });
      }
    }
    for (const a of u.abasFicha) {
      if (!chavesAba.has(a)) {
        ctx.addIssue({ code: "custom", path: ["abasFicha"], message: `Aba desconhecida: ${a}` });
      }
    }
    if (u.perfil !== null) return;

    if (u.ferramentas.length === 0) {
      ctx.addIssue({
        code: "custom",
        path: ["ferramentas"],
        message: "Marque Admin, User ou pelo menos uma ferramenta: sem isso a pessoa entra e não alcança nada.",
      });
    }
    // A ficha e a unica que se abre por dentro: liberada sem aba nenhuma, a
    // pessoa abriria a referencia e nao veria folha alguma.
    if (u.ferramentas.includes(FERRAMENTA_FICHA) && u.abasFicha.length === 0) {
      ctx.addIssue({
        code: "custom",
        path: ["abasFicha"],
        message: "Escolha as abas da ficha técnica que esta pessoa pode abrir.",
      });
    }
  });

export type EntradaUsuario = z.infer<typeof UsuarioSchema>;

export type ResumoUsuario = {
  readonly id: string;
  readonly nome: string;
  readonly sobrenome: string;
  readonly usuario: string;
  readonly perfil: Perfil | null;
  readonly ferramentas: readonly string[];
  readonly abasFicha: readonly string[];
  readonly precisaTrocarSenha: boolean;
};

/** Como a lista descreve o acesso de alguem, em uma linha. */
export function resumoDoAcesso(p: Permissoes): string {
  if (p.perfil === "admin") return "Admin · tudo, com editar e excluir";
  if (p.perfil === "user") return "User · tudo, edita mas não exclui";
  const quantas = p.ferramentas.length;
  const abas = p.ferramentas.includes(FERRAMENTA_FICHA) ? `, ${p.abasFicha.length} aba(s) da ficha` : "";
  return `${quantas} ferramenta(s)${abas} · com editar e excluir`;
}
