-- CreateTable
CREATE TABLE "TentativaLogin" (
    "usuario" TEXT NOT NULL,
    "erros" INTEGER NOT NULL DEFAULT 0,
    "bloqueadoAte" TIMESTAMP(3),
    "ultimaEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TentativaLogin_pkey" PRIMARY KEY ("usuario")
);

-- CreateIndex
CREATE INDEX "TentativaLogin_ultimaEm_idx" ON "TentativaLogin"("ultimaEm");
