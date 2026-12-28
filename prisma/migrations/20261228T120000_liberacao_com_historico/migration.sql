-- Quantidade de provas e de repilotagens no cabecalho da ficha, e o historico
-- dos tres campos de liberacao (com a data de liberacao). Ficha que ja existia
-- comeca com zero nas duas contagens e sem historico.
-- AlterTable
ALTER TABLE "Ficha" ADD COLUMN     "quantidadeProvas" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "quantidadeRepilotagens" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "EventoFicha" (
    "id" TEXT NOT NULL,
    "fichaReferencia" TEXT NOT NULL,
    "usuarioId" TEXT,
    "quando" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "campo" TEXT NOT NULL,
    "de" TEXT NOT NULL DEFAULT '',
    "para" TEXT NOT NULL DEFAULT '',

    CONSTRAINT "EventoFicha_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "EventoFicha_fichaReferencia_quando_idx" ON "EventoFicha"("fichaReferencia", "quando");

-- AddForeignKey
ALTER TABLE "EventoFicha" ADD CONSTRAINT "EventoFicha_fichaReferencia_fkey" FOREIGN KEY ("fichaReferencia") REFERENCES "Ficha"("referencia") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EventoFicha" ADD CONSTRAINT "EventoFicha_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

