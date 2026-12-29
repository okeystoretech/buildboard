-- CreateTable
CREATE TABLE "Subtarefa" (
    "id" TEXT NOT NULL,
    "numero" TEXT NOT NULL,
    "texto" TEXT NOT NULL,
    "feita" BOOLEAN NOT NULL DEFAULT false,
    "criadaEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Subtarefa_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Subtarefa_numero_criadaEm_idx" ON "Subtarefa"("numero", "criadaEm");

-- AddForeignKey
ALTER TABLE "Subtarefa" ADD CONSTRAINT "Subtarefa_numero_fkey" FOREIGN KEY ("numero") REFERENCES "OrdemProducao"("numero") ON DELETE CASCADE ON UPDATE CASCADE;
