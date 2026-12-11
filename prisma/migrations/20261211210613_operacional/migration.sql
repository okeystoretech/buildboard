-- AlterTable
ALTER TABLE "Ficha" ADD COLUMN     "margemCostura" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "observacaoCostura" TEXT NOT NULL DEFAULT '';

-- CreateTable
CREATE TABLE "PassoOperacional" (
    "fichaReferencia" TEXT NOT NULL,
    "ordem" INTEGER NOT NULL,
    "operacao" TEXT NOT NULL,
    "maquina" TEXT NOT NULL,
    "informacao" TEXT NOT NULL,

    CONSTRAINT "PassoOperacional_pkey" PRIMARY KEY ("fichaReferencia","ordem")
);

-- AddForeignKey
ALTER TABLE "PassoOperacional" ADD CONSTRAINT "PassoOperacional_fichaReferencia_fkey" FOREIGN KEY ("fichaReferencia") REFERENCES "Ficha"("referencia") ON DELETE CASCADE ON UPDATE CASCADE;
