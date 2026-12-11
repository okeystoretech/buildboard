-- CreateTable
CREATE TABLE "MateriaPrima" (
    "fichaReferencia" TEXT NOT NULL,
    "ordem" INTEGER NOT NULL,
    "nome" TEXT NOT NULL,
    "quantidade" DECIMAL(12,4) NOT NULL,
    "valor" DECIMAL(12,4) NOT NULL,

    CONSTRAINT "MateriaPrima_pkey" PRIMARY KEY ("fichaReferencia","ordem")
);

-- AddForeignKey
ALTER TABLE "MateriaPrima" ADD CONSTRAINT "MateriaPrima_fichaReferencia_fkey" FOREIGN KEY ("fichaReferencia") REFERENCES "Ficha"("referencia") ON DELETE CASCADE ON UPDATE CASCADE;
