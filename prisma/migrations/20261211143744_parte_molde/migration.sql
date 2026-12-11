-- AlterTable
ALTER TABLE "Ficha" ADD COLUMN     "moldeAlt" TEXT,
ADD COLUMN     "moldeUrl" TEXT;

-- CreateTable
CREATE TABLE "ParteMolde" (
    "fichaReferencia" TEXT NOT NULL,
    "numero" INTEGER NOT NULL,
    "nome" TEXT NOT NULL,

    CONSTRAINT "ParteMolde_pkey" PRIMARY KEY ("fichaReferencia","numero")
);

-- AddForeignKey
ALTER TABLE "ParteMolde" ADD CONSTRAINT "ParteMolde_fichaReferencia_fkey" FOREIGN KEY ("fichaReferencia") REFERENCES "Ficha"("referencia") ON DELETE CASCADE ON UPDATE CASCADE;
