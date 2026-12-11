import { FICHA_EXEMPLO } from "@/lib/ficha";
import { paraBanco } from "@/lib/ficha-db";
import { prisma } from "@/lib/db";

// Funcao em vez de await no topo: o tsx compila para CJS, que nao o aceita.
async function semear() {
  const { tecidos, partesMolde, materiasPrimas, medidas, passos, imagens, aviamentos, agulhas, acabamentos, ...campos } =
    paraBanco(FICHA_EXEMPLO);

  // upsert e nao deleteMany: o seed roda tambem contra base que ja tem ficha
  // digitada, e um seed que limpa a tabela apagaria o trabalho de alguem.
  await prisma.ficha.upsert({
    where: { referencia: FICHA_EXEMPLO.referencia },
    create: { ...campos, tecidos, partesMolde, materiasPrimas, medidas, passos, imagens, aviamentos, agulhas, acabamentos },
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
    },
  });

  console.log(`seed: ficha ${FICHA_EXEMPLO.referencia} (${FICHA_EXEMPLO.descricao}) no banco.`);
}

semear()
  .catch((erro) => {
    console.error(erro);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
