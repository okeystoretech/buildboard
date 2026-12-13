-- CreateTable
CREATE TABLE "OrdemProducao" (
    "numero" TEXT NOT NULL,
    "referencia" TEXT,
    "etapa" TEXT NOT NULL,
    "dificuldade" TEXT NOT NULL DEFAULT 'indefinida',
    "pecas" INTEGER NOT NULL,
    "oficina" TEXT NOT NULL DEFAULT '',
    "descricao" TEXT NOT NULL DEFAULT '',
    "entregaEm" TIMESTAMP(3),
    "entrouNaEtapaEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "criadaEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadaEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OrdemProducao_pkey" PRIMARY KEY ("numero")
);

-- CreateIndex
CREATE INDEX "OrdemProducao_etapa_idx" ON "OrdemProducao"("etapa");

-- CreateIndex
CREATE INDEX "OrdemProducao_referencia_idx" ON "OrdemProducao"("referencia");

-- AddForeignKey
ALTER TABLE "OrdemProducao" ADD CONSTRAINT "OrdemProducao_referencia_fkey" FOREIGN KEY ("referencia") REFERENCES "Ficha"("referencia") ON DELETE SET NULL ON UPDATE CASCADE;
