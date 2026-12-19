-- CreateTable
CREATE TABLE "DevolucaoCompra" (
    "compraId" TEXT NOT NULL,
    "posicao" INTEGER NOT NULL,
    "notaFiscal" TEXT NOT NULL DEFAULT '',
    "devolvidaEm" TIMESTAMP(3),
    "rolosAvariados" INTEGER,
    "metros" DECIMAL(12,4),
    "valorUnitario" DECIMAL(12,4),
    "representante" TEXT NOT NULL DEFAULT '',
    "pagoEm" TIMESTAMP(3),
    "codigoOperacional" INTEGER,
    "status" TEXT NOT NULL DEFAULT 'pendente',
    "criadaEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadaEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DevolucaoCompra_pkey" PRIMARY KEY ("compraId","posicao")
);

-- AddForeignKey
ALTER TABLE "DevolucaoCompra" ADD CONSTRAINT "DevolucaoCompra_compraId_posicao_fkey" FOREIGN KEY ("compraId", "posicao") REFERENCES "CorDaCompra"("compraId", "posicao") ON DELETE CASCADE ON UPDATE CASCADE;

