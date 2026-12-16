-- CreateTable
CREATE TABLE "AnexoOrdem" (
    "id" TEXT NOT NULL,
    "numero" TEXT NOT NULL,
    "usuarioId" TEXT,
    "url" TEXT NOT NULL,
    "criadaEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AnexoOrdem_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AnexoOrdem_numero_criadaEm_idx" ON "AnexoOrdem"("numero", "criadaEm");

-- CreateIndex
CREATE UNIQUE INDEX "AnexoOrdem_numero_url_key" ON "AnexoOrdem"("numero", "url");

-- AddForeignKey
ALTER TABLE "AnexoOrdem" ADD CONSTRAINT "AnexoOrdem_numero_fkey" FOREIGN KEY ("numero") REFERENCES "OrdemProducao"("numero") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AnexoOrdem" ADD CONSTRAINT "AnexoOrdem_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;
