-- AlterTable
ALTER TABLE "Compra" DROP COLUMN "composicao",
DROP COLUMN "fornecedor",
DROP COLUMN "gramatura",
ADD COLUMN     "composicoes" TEXT[],
ADD COLUMN     "fornecedorId" TEXT NOT NULL,
ADD COLUMN     "gramaturas" TEXT[],
ALTER COLUMN "numero" DROP DEFAULT;
DROP SEQUENCE "Compra_numero_seq";

-- CreateTable
CREATE TABLE "Fornecedor" (
    "id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "contato" TEXT NOT NULL DEFAULT '',
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Fornecedor_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Fornecedor_nome_key" ON "Fornecedor"("nome");

-- AddForeignKey
ALTER TABLE "Compra" ADD CONSTRAINT "Compra_fornecedorId_fkey" FOREIGN KEY ("fornecedorId") REFERENCES "Fornecedor"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

