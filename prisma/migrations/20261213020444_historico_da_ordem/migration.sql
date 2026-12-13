-- CreateTable
CREATE TABLE "EventoOrdem" (
    "id" TEXT NOT NULL,
    "numero" TEXT NOT NULL,
    "usuarioId" TEXT,
    "quando" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "tipo" TEXT NOT NULL,
    "campo" TEXT NOT NULL DEFAULT '',
    "de" TEXT NOT NULL DEFAULT '',
    "para" TEXT NOT NULL DEFAULT '',

    CONSTRAINT "EventoOrdem_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "EventoOrdem_numero_quando_idx" ON "EventoOrdem"("numero", "quando");

-- AddForeignKey
ALTER TABLE "EventoOrdem" ADD CONSTRAINT "EventoOrdem_numero_fkey" FOREIGN KEY ("numero") REFERENCES "OrdemProducao"("numero") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EventoOrdem" ADD CONSTRAINT "EventoOrdem_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;
