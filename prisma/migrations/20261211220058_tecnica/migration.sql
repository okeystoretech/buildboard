-- AlterTable
ALTER TABLE "Ficha" ADD COLUMN     "calcadores" TEXT[],
ADD COLUMN     "combinacaoAlt" TEXT,
ADD COLUMN     "combinacaoUrl" TEXT,
ADD COLUMN     "gabaritos" TEXT[],
ADD COLUMN     "informacoesPeca" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "tirasAparelho" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "tirasComprimentoLargura" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "tirasQuantidade" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "tirasSentido" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "tirasTecido" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "viesAparelho" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "viesComprimentoLargura" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "viesQuantidade" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "viesSentido" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "viesTecido" TEXT NOT NULL DEFAULT '';

-- CreateTable
CREATE TABLE "Aviamento" (
    "fichaReferencia" TEXT NOT NULL,
    "ordem" INTEGER NOT NULL,
    "nome" TEXT NOT NULL,
    "tamanho" TEXT NOT NULL,
    "codigo" TEXT NOT NULL,
    "quantidade" TEXT NOT NULL,

    CONSTRAINT "Aviamento_pkey" PRIMARY KEY ("fichaReferencia","ordem")
);

-- CreateTable
CREATE TABLE "Agulha" (
    "fichaReferencia" TEXT NOT NULL,
    "ordem" INTEGER NOT NULL,
    "maquina" TEXT NOT NULL,
    "agulha" TEXT NOT NULL,

    CONSTRAINT "Agulha_pkey" PRIMARY KEY ("fichaReferencia","ordem")
);

-- CreateTable
CREATE TABLE "Acabamento" (
    "fichaReferencia" TEXT NOT NULL,
    "ordem" INTEGER NOT NULL,
    "tipo" TEXT NOT NULL,
    "cor" TEXT NOT NULL,
    "fornecedor" TEXT NOT NULL,
    "codigoCor" TEXT NOT NULL,

    CONSTRAINT "Acabamento_pkey" PRIMARY KEY ("fichaReferencia","ordem")
);

-- AddForeignKey
ALTER TABLE "Aviamento" ADD CONSTRAINT "Aviamento_fichaReferencia_fkey" FOREIGN KEY ("fichaReferencia") REFERENCES "Ficha"("referencia") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Agulha" ADD CONSTRAINT "Agulha_fichaReferencia_fkey" FOREIGN KEY ("fichaReferencia") REFERENCES "Ficha"("referencia") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Acabamento" ADD CONSTRAINT "Acabamento_fichaReferencia_fkey" FOREIGN KEY ("fichaReferencia") REFERENCES "Ficha"("referencia") ON DELETE CASCADE ON UPDATE CASCADE;
