-- CreateTable
CREATE TABLE "SetorEstoque" (
    "id" TEXT NOT NULL,
    "rotulo" TEXT NOT NULL,
    "cor" TEXT NOT NULL DEFAULT 'azul',
    "posicao" INTEGER NOT NULL,
    "estoquePrincipal" BOOLEAN NOT NULL DEFAULT false,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SetorEstoque_pkey" PRIMARY KEY ("id")
);

-- AlterTable
ALTER TABLE "RoloTecido" ADD COLUMN "romaneio" TEXT NOT NULL DEFAULT '';
ALTER TABLE "RoloTecido" ADD COLUMN "setorId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "SetorEstoque_rotulo_key" ON "SetorEstoque"("rotulo");

-- CreateIndex
CREATE INDEX "SetorEstoque_posicao_idx" ON "SetorEstoque"("posicao");

-- CreateIndex
CREATE INDEX "RoloTecido_setorId_idx" ON "RoloTecido"("setorId");

-- CreateIndex
CREATE INDEX "RoloTecido_romaneio_idx" ON "RoloTecido"("romaneio");

-- AddForeignKey
ALTER TABLE "RoloTecido" ADD CONSTRAINT "RoloTecido_setorId_fkey" FOREIGN KEY ("setorId") REFERENCES "SetorEstoque"("id") ON DELETE SET NULL ON UPDATE CASCADE;
