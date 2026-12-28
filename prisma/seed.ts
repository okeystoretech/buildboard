import { readFileSync } from "node:fs";
import { FICHA_EXEMPLO } from "@/lib/ficha";
import { paraBanco } from "@/lib/ficha-db";
import { semearCatalogo } from "@/lib/catalogo-db";
import type { TabelaCatalogo } from "@/lib/catalogo";
import { prisma } from "@/lib/db";

// O catalogo da casa, convertido da planilha "BANCO DE DADOS" por
// scripts/catalogo/planilha-para-json.py. Entra uma vez em cada tabela vazia;
// depois disso quem manda e a tela.
const CATALOGO: Record<string, TabelaCatalogo> = {
  operacional: "operacao",
  codigosMedida: "codigoMedida",
  aviamentos: "aviamento",
  tecidos: "tecido",
  costura: "precoCostura",
  precoVenda: "precoVenda",
  medidasBase: "medidaBase",
};

// Funcao em vez de await no topo: o tsx compila para CJS, que nao o aceita.
async function semear() {
  const { tecidos, partesMolde, materiasPrimas, medidas, passos, imagens, aviamentos, agulhas, acabamentos, tiras, ...campos } =
    paraBanco(FICHA_EXEMPLO);

  // A ficha so existe dentro de uma pasta, e a da planilha e a colecao da
  // propria ficha de exemplo: marca Okey, "1o Dezembro", ano da referencia.
  const ano = Number(FICHA_EXEMPLO.referencia.slice(-4));
  const pasta = await prisma.pasta.upsert({
    where: { marca_ano_nome: { marca: FICHA_EXEMPLO.marca, ano, nome: FICHA_EXEMPLO.colecao } },
    create: { marca: FICHA_EXEMPLO.marca, ano, nome: FICHA_EXEMPLO.colecao },
    update: {},
  });

  // upsert e nao deleteMany: o seed roda tambem contra base que ja tem ficha
  // digitada, e um seed que limpa a tabela apagaria o trabalho de alguem.
  await prisma.ficha.upsert({
    where: { referencia: FICHA_EXEMPLO.referencia },
    create: { ...campos, pastaId: pasta.id, tecidos, partesMolde, materiasPrimas, medidas, passos, imagens, aviamentos, agulhas, acabamentos, tiras },
    // Os tecidos saem e voltam: sao identificados por (ficha, ordem) e um
    // update parcial deixaria sobra se a ficha de exemplo encolher.
    update: {
      ...campos,
      tecidos: { deleteMany: {}, ...tecidos },
      partesMolde: { deleteMany: {}, ...partesMolde },
      materiasPrimas: { deleteMany: {}, ...materiasPrimas },
      medidas: { deleteMany: {}, ...medidas },
      passos: { deleteMany: {}, ...passos },
      imagens: { deleteMany: {}, ...imagens },
      aviamentos: { deleteMany: {}, ...aviamentos },
      agulhas: { deleteMany: {}, ...agulhas },
      acabamentos: { deleteMany: {}, ...acabamentos },
      tiras: { deleteMany: {}, ...tiras },
    },
  });

  // pastaId fica fora do update de proposito: numa base que ja roda, a ficha
  // pode ter sido movida de pasta, e o seed nao desfaz isso.
  console.log(`seed: ficha ${FICHA_EXEMPLO.referencia} (${FICHA_EXEMPLO.descricao}) na pasta ${pasta.nome}.`);

  const bruto = JSON.parse(readFileSync(new URL("catalogo.json", import.meta.url), "utf8")) as Record<
    string,
    Record<string, string>[]
  >;
  for (const [chave, tabela] of Object.entries(CATALOGO)) {
    const linhas = bruto[chave] ?? [];
    const postas = await semearCatalogo(tabela, linhas);
    console.log(`seed: ${tabela} — ${postas === 0 ? `já tinha dado, ${linhas.length} linhas ignoradas` : `${postas} linhas`}`);
  }
}

semear()
  .catch((erro) => {
    console.error(erro);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
