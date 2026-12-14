// O README: o que um clone precisa para subir.
//
// O risco aqui nao aparece em tela nenhuma — aparece na maquina de quem
// clonou. Este projeto nao sobe com `npm run dev` recem-baixado: falta o
// `.env`, falta o banco e falta o cliente do Prisma, que e gerado para dentro
// de uma pasta ignorada pelo git. Sem isso escrito, a pessoa recebe
// "DATABASE_URL ausente" ou um import que nao resolve e vai procurar o
// defeito no codigo.
//
// E documentacao envelhece calada: variavel nova no codigo nao quebra teste
// nenhum, so o paragrafo que a explicava. Por isso a regra sai do proprio
// codigo, e nao de uma lista escrita a mao.
import { readdirSync } from "node:fs";
import { ler } from "../ler";

const falhas: string[] = [];
const readme = ler("README.md");

// 1. Toda variavel de ambiente que o codigo le tem de estar escrita no README.
//
// `src/generated` fica de fora: e o cliente do Prisma, codigo gerado, e as
// mencoes la dentro sao exemplo de documentacao da biblioteca, nao variavel
// que este projeto exige.
function fontes(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const caminho = `${dir}/${e.name}`;
    if (e.isDirectory()) return caminho === "src/generated" ? [] : fontes(caminho);
    return /\.tsx?$/.test(e.name) ? [caminho] : [];
  });
}

const lidas = new Map<string, string>();
for (const caminho of [...fontes("src"), ...fontes("scripts")]) {
  for (const [, nome] of ler(caminho).matchAll(/process\.env\.([A-Z][A-Z0-9_]*)/g)) {
    if (!lidas.has(nome)) lidas.set(nome, caminho);
  }
}
if (lidas.size === 0) falhas.push("nenhuma variavel de ambiente encontrada no codigo: a regra estaria passando vazia");
for (const [nome, caminho] of lidas) {
  if (!readme.includes(nome)) falhas.push(`${nome} e lida em ${caminho} e nao esta no README: quem clona nao sabe que precisa dela`);
}

// 2. A senha do Postgres nao e lida pelo codigo — e pelo compose, com `:?`,
// que recusa subir sem ela. Fica de fora da varredura acima e e justamente a
// primeira parede de quem clona.
for (const [, nome] of ler("docker-compose.yml").matchAll(/\$\{([A-Z][A-Z0-9_]*)/g)) {
  if (!readme.includes(nome)) falhas.push(`${nome} e exigida pelo docker-compose.yml e nao esta no README`);
}

// 3. O cliente do Prisma e gerado para uma pasta ignorada pelo git, entao um
// clone nao tem o cliente e o `npm run dev` nao o gera (so o build gera). A
// regra e presa ao .gitignore: no dia em que a pasta for versionada, o passo
// deixa de ser necessario e esta regra sai junto.
if (/^\/src\/generated$/m.test(ler(".gitignore")) && !/prisma generate/.test(readme)) {
  falhas.push("src/generated nao vai para o git e o README nao manda rodar `prisma generate`: o clone nao compila");
}

// 4. O README de fabrica do create-next-app passou meses aqui sem falar do
// projeto. Ele volta inteiro em qualquer `create-next-app` futuro.
if (/bootstrapped with|Deploy on Vercel/.test(readme)) {
  falhas.push("o README voltou a ser o de fabrica do create-next-app: nao diz nada deste projeto");
}

if (falhas.length) {
  console.error(`readme: ${falhas.length} falha(s)`);
  for (const f of falhas) console.error(`  - ${f}`);
  process.exit(1);
}
console.log(
  `readme: as ${lidas.size} variaveis que o codigo le e a que o compose exige estao escritas, com o passo do prisma generate que o clone precisa.`,
);
process.exit(0);
