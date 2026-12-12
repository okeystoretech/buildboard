/**
 * Carga de teste: enche uma pasta de fichas para ver com dado de verdade o que
 * so aparece em volume — a paginacao de 15 cards, a largura no celular e a
 * Ficha Tecnica com peca mais cheia que a da planilha.
 *
 * Fora do prisma/seed.ts de proposito: a CI e a base de quem usa nao devem
 * nascer com ficha inventada dentro. Roda a mao:
 *
 *   npm run db:carga            cria a pasta e as 23 fichas
 *   npm run db:carga -- limpar  apaga as fichas e a pasta
 *
 * Ano 2027 para nao gastar numero do pool de 2026, que e o ano de trabalho.
 */
import { CALCADORES, FICHA_EXEMPLO, GABARITOS, type FichaTecnica } from "@/lib/ficha";
import { gravarFicha } from "@/lib/ficha-db";
import { proximaReferencia } from "@/lib/pasta-db";
import { totalDePaginas } from "@/lib/busca";
import { prisma } from "@/lib/db";

const PASTA = { marca: "Okey", ano: 2027, nome: "Carga de teste" } as const;

const PECAS = [
  "Vestido Midi Gola Laço", "Blusa Manga Bufante", "Calça Alfaiataria Reta",
  "Saia Godê Plissada", "Macacão Pantalona", "Blazer Acinturado",
  "Camisa Linho Manga Longa", "Vestido Tubinho Fenda", "Short Cintura Alta",
  "Cropped Canelado", "Vestido Longo Frente Única", "Calça Wide Leg",
  "Kimono Estampado", "Top Drapeado Alças Finas", "Saia Lápis Cós Duplo",
  "Jaqueta Jeans Oversized", "Vestido Chemise Cinto", "Blusa Ombro a Ombro",
  "Pantacourt Elástico", "Colete Alfaiataria", "Vestido Envelope Manga Curta",
  "Regata Gola Alta", "Conjunto Cropped e Saia",
] as const;

// Tres tecidos, todos os calcadores e gabaritos, aviamentos em dobro: e a peca
// mais cheia que a ficha aceita, e e nela que a Ficha Tecnica estoura primeiro.
function cheia(f: FichaTecnica): FichaTecnica {
  return {
    ...f,
    tecidos: [...f.tecidos, { nome: "Forro Bemberg", composicao: "100% Viscose", larguraM: 1.4, consumoM: 1.1 }],
    aviamentos: [...f.aviamentos, ...f.aviamentos.map((a) => ({ ...a, codigo: `${a.codigo}B` }))],
    calcadores: [...CALCADORES],
    gabaritos: [...GABARITOS],
  };
}

async function pastaDaCarga() {
  return prisma.pasta.upsert({
    where: { marca_ano_nome: PASTA },
    create: { ...PASTA },
    update: {},
  });
}

async function criar() {
  const pasta = await pastaDaCarga();

  for (const [i, descricao] of PECAS.entries()) {
    const referencia = await proximaReferencia(PASTA.ano);
    if (referencia === null) throw new Error(`${PASTA.ano} nao tem mais referencia livre.`);

    // Uma a cada quatro sai cheia: o resto fica com o peso da peca da planilha.
    const base: FichaTecnica = { ...FICHA_EXEMPLO, marca: PASTA.marca, colecao: PASTA.nome, referencia, descricao };
    const r = await gravarFicha(i % 4 === 3 ? cheia(base) : base, null, pasta.id);
    if (!r.ok) throw new Error(`${referencia}: ${r.erros.join("; ")}`);
    console.log(`carga: ${referencia} — ${descricao}${i % 4 === 3 ? " (cheia)" : ""}`);
  }

  // A carga so serve se a paginacao de verdade quebrar em mais de uma pagina.
  const total = await prisma.ficha.count({ where: { pastaId: pasta.id } });
  const paginas = totalDePaginas(total);
  if (paginas < 2) throw new Error(`${total} fichas dao ${paginas} pagina: a paginacao continua sem ser exercitada.`);
  console.log(`\ncarga: ${total} fichas em "${pasta.nome}", ${paginas} paginas de card.`);
}

async function limpar() {
  const pasta = await prisma.pasta.findUnique({ where: { marca_ano_nome: PASTA } });
  if (pasta === null) return console.log("carga: nao ha pasta de teste para apagar.");

  // As fichas primeiro: a pasta e Restrict, nao Cascade, justamente para que
  // apagar pasta nunca leve peca embora sem alguem pedir.
  const { count } = await prisma.ficha.deleteMany({ where: { pastaId: pasta.id } });
  await prisma.pasta.delete({ where: { id: pasta.id } });
  console.log(`carga: ${count} fichas e a pasta "${pasta.nome}" apagadas.`);
}

(process.argv.includes("limpar") ? limpar() : criar())
  .catch((erro) => {
    console.error(erro);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
