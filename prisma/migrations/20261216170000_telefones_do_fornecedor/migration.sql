-- O contato vira o primeiro telefone: RENAME e nao DROP+ADD, para o que a
-- casa ja anotou continuar no cadastro.
ALTER TABLE "Fornecedor" RENAME COLUMN "contato" TO "telefone1";

-- AlterTable
ALTER TABLE "Fornecedor" ADD COLUMN     "telefone2" TEXT NOT NULL DEFAULT '';
