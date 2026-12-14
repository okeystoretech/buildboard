// O cadastro de usuario tem dois riscos, e nenhum deles aparece na tela.
//
// O primeiro e a senha: ela e sorteada, mostrada uma vez e tem de chegar ao
// banco so como hash. Senha em claro na coluna, ou hash sem sal, nao muda nada
// no que se ve — muda tudo no dia em que alguem ler a tabela.
//
// O segundo e a permissao: o que a tela marca e o que a Server Action grava
// tem de ser a mesma coisa, e a regra de quem pode editar nao pode depender de
// qual tela faz a pergunta. Por isso ela vive em usuarios.ts, pura, e e aqui
// que ela e exercitada.
import { ABAS_FICHA } from "@/lib/ficha";
import { NAVEGACAO } from "@/lib/nav";
import { prisma } from "@/lib/db";
import {
  abasDe,
  ferramentasDe,
  FERRAMENTAS,
  FERRAMENTA_FICHA,
  nomeDeUsuario,
  podeExcluir,
  SUFIXO_USUARIO,
  UsuarioSchema,
} from "@/lib/usuarios";
import {
  cifrarSenha,
  conferirSenha,
  criarUsuario,
  listarUsuarios,
  redefinirSenha,
  senhaAleatoria,
} from "@/lib/usuarios-db";

const falhas: string[] = [];

// Quem este portao criou, para a limpeza apagar exatamente isso.
const criados: string[] = [];
// Pelo login, que e unico: criarUsuario devolve o nome de usuario, nao o id.
const limpar = () => prisma.usuario.deleteMany({ where: { usuario: { in: criados } } });

// 1. O login sai do nome, sem acento e sem espaco: e o que a pessoa digita
// para entrar, e "Joao" e "João" seriam dois logins para a mesma pessoa.
if (nomeDeUsuario("Marcos", "Lucas") !== `MarcosLucas${SUFIXO_USUARIO}`) {
  falhas.push(`o exemplo do pedido falhou: ${nomeDeUsuario("Marcos", "Lucas")}`);
}
if (nomeDeUsuario("João", "Conceição") !== "JoaoConceicao#BB") {
  falhas.push(`acento devia sair do login: ${nomeDeUsuario("João", "Conceição")}`);
}
if (nomeDeUsuario("Ana Clara", "D'Ávila") !== "AnaClaraDAvila#BB") {
  falhas.push(`espaco e apostrofo deviam sair: ${nomeDeUsuario("Ana Clara", "D'Ávila")}`);
}
// Dois homonimos e questao de tempo, e o segundo nao pode herdar o login do
// primeiro — seria a mesma porta para duas pessoas.
const tomados = ["MarcosLucas#BB", "MarcosLucas2#BB"];
if (nomeDeUsuario("Marcos", "Lucas", tomados) !== "MarcosLucas3#BB") {
  falhas.push(`login repetido devia ganhar numero: ${nomeDeUsuario("Marcos", "Lucas", tomados)}`);
}
if (!nomeDeUsuario("", "").endsWith(SUFIXO_USUARIO)) falhas.push("nome vazio devia gerar login mesmo assim");

// 2. As ferramentas sao a navegacao, nao uma segunda lista que fica para tras.
const naNavegacao = NAVEGACAO.flatMap((g) => g.itens.map((i) => i.href));
if (FERRAMENTAS.length !== naNavegacao.length) {
  falhas.push(`${FERRAMENTAS.length} ferramentas para ${naNavegacao.length} telas: a lista saiu da navegacao`);
}
for (const href of naNavegacao) {
  if (!FERRAMENTAS.some((f) => f.chave === href)) falhas.push(`${href} nao esta entre as ferramentas do cadastro`);
}
if (!naNavegacao.includes(FERRAMENTA_FICHA)) falhas.push("a ficha deixou de ser uma ferramenta da navegacao");

// 3. As tres regras de acesso do pedido, que e o que a tela promete.
const admin = { perfil: "admin" as const, ferramentas: [], abasFicha: [] };
const user = { perfil: "user" as const, ferramentas: [], abasFicha: [] };
const porFerramenta = { perfil: null, ferramentas: [FERRAMENTA_FICHA], abasFicha: ["tecnica"] };

if (ferramentasDe(admin).length !== FERRAMENTAS.length) falhas.push("Admin devia alcancar todas as ferramentas");
if (ferramentasDe(user).length !== FERRAMENTAS.length) falhas.push("User devia alcancar todas as ferramentas");
if (abasDe(admin).length !== ABAS_FICHA.length) falhas.push("Admin devia alcancar todas as abas");
// Os tres editam; o que distingue o User e nao apagar. Nao existe
// `podeEditar`: ela devolveria sempre true, e um if que nunca e falso so
// engana quem le. Se um perfil so-leitura voltar, ela volta com ele.
if (!podeExcluir(admin)) falhas.push("Admin devia poder excluir");
if (podeExcluir(user)) falhas.push("User NAO devia poder excluir — ele edita, mas nao apaga");
if (!podeExcluir(porFerramenta)) falhas.push("sem perfil, quem tem ferramenta marcada tambem exclui");
if (ferramentasDe(porFerramenta).length !== 1) falhas.push("sem perfil, vale a lista marcada e so ela");

// O Banco de Dados nao entra na escolha de abas: ele e gaveta da casa, nao
// aba da ficha. Se um dia virar aba, esta assert cai junto com a promessa.
if (ABAS_FICHA.some((a) => /banco/i.test(a.nome))) {
  falhas.push("o Banco de Dados virou aba da ficha: ele nao pode entrar na permissao por aba");
}

// 4. A fronteira: a gravacao e Server Action, logo endpoint publico.
const recusa = (nome: string, entrada: unknown) => {
  if (UsuarioSchema.safeParse(entrada).success) falhas.push(`o schema aceitou ${nome}`);
};
const aceita = (nome: string, entrada: unknown) => {
  const r = UsuarioSchema.safeParse(entrada);
  if (!r.success) falhas.push(`o schema recusou ${nome}: ${r.error.issues.map((i) => i.message).join("; ")}`);
};
recusa("nome em branco", { nome: " ", sobrenome: "Lucas", perfil: null, ferramentas: ["/painel"], abasFicha: [] });
recusa("sobrenome em branco", { nome: "Marcos", sobrenome: "", perfil: null, ferramentas: ["/painel"], abasFicha: [] });
recusa("ferramenta que nao existe", {
  nome: "Marcos",
  sobrenome: "Lucas",
  perfil: null,
  ferramentas: ["/folha-de-pagamento"],
  abasFicha: [],
});
recusa("aba que nao existe", {
  nome: "Marcos",
  sobrenome: "Lucas",
  perfil: null,
  ferramentas: [FERRAMENTA_FICHA],
  abasFicha: ["banco-de-dados"],
});
recusa("cadastro que nao libera nada", {
  nome: "Marcos",
  sobrenome: "Lucas",
  perfil: null,
  ferramentas: [],
  abasFicha: [],
});
recusa("ficha liberada sem escolher aba", {
  nome: "Marcos",
  sobrenome: "Lucas",
  perfil: null,
  ferramentas: [FERRAMENTA_FICHA],
  abasFicha: [],
});
aceita("Admin sem marcar ferramenta", {
  nome: "Marcos",
  sobrenome: "Lucas",
  perfil: "admin",
  ferramentas: [],
  abasFicha: [],
});
aceita("ferramenta sem ficha, sem escolher aba", {
  nome: "Marcos",
  sobrenome: "Lucas",
  perfil: null,
  ferramentas: ["/estoque"],
  abasFicha: [],
});

// 5. A senha: sorteada de verdade, guardada so como hash e com sal por
// usuario. Sem sal, duas pessoas com a mesma senha teriam o mesmo hash — e
// quebrar um quebraria os dois.
const senha = senhaAleatoria();
if (senha.length !== 12) falhas.push(`a senha sorteada tem ${senha.length} caracteres`);
if (senhaAleatoria() === senhaAleatoria()) falhas.push("duas senhas sorteadas sairam iguais: o sorteio nao sorteia");
if (/[IO01l]/.test(senha)) falhas.push(`a senha tem caractere ambiguo: ${senha}`);
// Custo baixo so aqui: o portao roda a cada push, e 16384 em serie custaria
// segundos para provar o que 2 ja prova.
const hash = cifrarSenha("segredo-da-casa", 1024);
if (hash.includes("segredo-da-casa")) falhas.push("a senha em claro foi parar dentro do hash");
if (cifrarSenha("segredo-da-casa", 1024) === hash) falhas.push("dois hashes da mesma senha sairam iguais: falta sal");
if (!conferirSenha("segredo-da-casa", hash)) falhas.push("conferirSenha recusou a senha certa");
if (conferirSenha("segredo-da-case", hash)) falhas.push("conferirSenha aceitou a senha errada");
if (conferirSenha("segredo-da-casa", "md5$1$x$y")) falhas.push("conferirSenha aceitou hash de outro algoritmo");

async function main() {
  // 6. Ida e volta pelo banco de verdade: o que a tela marca e o que fica
  // gravado, e a senha em claro nao esta em lugar nenhum da linha.
  const nome = "Portao";
  const sobrenome = `Teste${Date.now()}`;
  const r = await criarUsuario({
    nome,
    sobrenome,
    perfil: null,
    ferramentas: [FERRAMENTA_FICHA, "/estoque"],
    abasFicha: ["prototipo", "medidas"],
  });
  if (r.ok) criados.push(r.usuario);
  if (!r.ok) {
    falhas.push(`criarUsuario recusou um cadastro valido: ${r.erros.join("; ")}`);
  } else {
    const linha = await prisma.usuario.findUnique({ where: { usuario: r.usuario } });
    if (linha === null) {
      falhas.push("o usuario criado nao foi encontrado no banco");
    } else {
      if (linha.senhaHash.includes(r.senha)) falhas.push("a senha em claro foi gravada junto do hash");
      if (!conferirSenha(r.senha, linha.senhaHash)) falhas.push("o hash gravado nao confere com a senha entregue");
      if (!linha.precisaTrocarSenha) falhas.push("o cadastro devia nascer pedindo troca de senha no primeiro acesso");
      if (linha.ferramentas.length !== 2 || linha.abasFicha.length !== 2) {
        falhas.push(`permissao nao sobreviveu a gravacao: ${linha.ferramentas.length} ferramenta(s), ${linha.abasFicha.length} aba(s)`);
      }
      if (!(await listarUsuarios()).some((u) => u.usuario === r.usuario)) {
        falhas.push("o usuario criado nao aparece na lista da tela");
      }
    }
    // Redefinir sorteia outra senha, derruba a antiga e fecha as sessoes
    // abertas: senha nova com a sessao velha ainda valendo nao redefine nada.
    if (linha !== null) {
      await prisma.sessao.create({
        data: { token: `portao-${linha.id}`, usuarioId: linha.id, expiraEm: new Date(Date.now() + 3600_000) },
      });
      const nova = await redefinirSenha(linha.id);
      if (!nova.ok) {
        falhas.push(`redefinirSenha recusou um usuario que existe: ${nova.erros.join("; ")}`);
      } else {
        if (nova.senha === r.senha) falhas.push("a senha redefinida saiu igual a anterior");
        if (nova.usuario !== r.usuario) falhas.push("redefinir trocou o login junto com a senha");
        const depois = await prisma.usuario.findUniqueOrThrow({ where: { id: linha.id } });
        if (conferirSenha(r.senha, depois.senhaHash)) falhas.push("a senha antiga continua valendo depois de redefinir");
        if (!conferirSenha(nova.senha, depois.senhaHash)) falhas.push("a senha nova nao confere com o hash gravado");
        if (!depois.precisaTrocarSenha) falhas.push("redefinir devia voltar a pedir a troca no primeiro acesso");
        if ((await prisma.sessao.count({ where: { usuarioId: linha.id } })) !== 0) {
          falhas.push("a sessao aberta sobreviveu a redefinicao: quem estava dentro continua dentro");
        }
      }
    }
    if ((await redefinirSenha("nao-existe")).ok) falhas.push("redefinirSenha aceitou um id que nao existe");

    // Com perfil marcado a lista vai vazia para o banco: quem manda e o
    // perfil, e guardar os dois criaria duas respostas para a mesma pergunta.
    const comPerfil = await criarUsuario({
      nome,
      sobrenome: `${sobrenome}Admin`,
      perfil: "admin",
      ferramentas: [FERRAMENTA_FICHA],
      abasFicha: ["prototipo"],
    });
    if (comPerfil.ok) criados.push(comPerfil.usuario);
    if (comPerfil.ok) {
      const linha = await prisma.usuario.findUnique({ where: { usuario: comPerfil.usuario } });
      if (linha !== null && (linha.ferramentas.length > 0 || linha.abasFicha.length > 0)) {
        falhas.push("Admin gravou lista de ferramentas: duas respostas para o que a pessoa alcanca");
      }
      await prisma.usuario.delete({ where: { usuario: comPerfil.usuario } });
    } else {
      falhas.push(`criarUsuario recusou um Admin valido: ${comPerfil.erros.join("; ")}`);
    }
    await prisma.usuario.deleteMany({ where: { usuario: r.usuario } });
  }

  await prisma.$disconnect();
  if (falhas.length > 0) {
    console.error(`usuarios: ${falhas.length} falha(s)`);
    for (const f of falhas) console.error(`  - ${f}`);
    process.exit(1);
  }
  console.log(
    `usuarios: login do nome com ${SUFIXO_USUARIO} e sem acento, ${FERRAMENTAS.length} ferramentas vindas da navegacao, as tres regras de acesso (os tres editam, so o User nao exclui), fronteira recusa ferramenta e aba que nao existem, senha sorteada com sal e so em hash, redefinicao que derruba a antiga e fecha a sessao — conferido contra o banco.`,
  );
  process.exit(0);
}

// A limpeza roda tambem quando o portao morre no meio: ele cria gente de
// mentira no banco em que a casa trabalha, e usuario sobrando aparece na tela
// de Configuracoes como pessoa de verdade. Por id, nunca por padrao de nome.
main().catch(async (erro) => {
  await limpar().catch(() => {});
  console.error("usuarios: erro —", erro instanceof Error ? erro.message : erro);
  process.exit(1);
});
