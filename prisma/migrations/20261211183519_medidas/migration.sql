-- CreateTable
CREATE TABLE "MedidaPeca" (
    "fichaReferencia" TEXT NOT NULL,
    "grupo" TEXT NOT NULL,
    "ordem" INTEGER NOT NULL,
    "codigo" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "toleranciaCm" DOUBLE PRECISION,
    "valores" JSONB NOT NULL DEFAULT '{}',
    "moldeCm" DOUBLE PRECISION,

    CONSTRAINT "MedidaPeca_pkey" PRIMARY KEY ("fichaReferencia","ordem")
);

-- AddForeignKey
ALTER TABLE "MedidaPeca" ADD CONSTRAINT "MedidaPeca_fichaReferencia_fkey" FOREIGN KEY ("fichaReferencia") REFERENCES "Ficha"("referencia") ON DELETE CASCADE ON UPDATE CASCADE;
