-- CreateTable
CREATE TABLE "ComentarioOrdem" (
    "id" TEXT NOT NULL,
    "numero" TEXT NOT NULL,
    "usuarioId" TEXT,
    "texto" TEXT NOT NULL,
    "criadaEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ComentarioOrdem_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ComentarioOrdem_numero_criadaEm_idx" ON "ComentarioOrdem"("numero", "criadaEm");

-- AddForeignKey
ALTER TABLE "ComentarioOrdem" ADD CONSTRAINT "ComentarioOrdem_numero_fkey" FOREIGN KEY ("numero") REFERENCES "OrdemProducao"("numero") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ComentarioOrdem" ADD CONSTRAINT "ComentarioOrdem_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;
