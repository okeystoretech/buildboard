-- CreateTable
CREATE TABLE "Compra" (
    "id" TEXT NOT NULL,
    "criadaEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "artigo" TEXT NOT NULL,
    "colecao" TEXT NOT NULL,
    "fornecedor" TEXT NOT NULL,
    "valor" DECIMAL(12,4),
    "composicao" TEXT NOT NULL DEFAULT '',
    "gramatura" TEXT NOT NULL DEFAULT '',
    "freteModo" TEXT,
    "freteValor" DECIMAL(12,4),
    "formaPagamento" TEXT NOT NULL DEFAULT '',
    "condicoesPagamento" TEXT NOT NULL DEFAULT '',
    "prazo" TEXT NOT NULL DEFAULT '',
    "chegadaEm" TIMESTAMP(3),
    "pedidoAlpha" TEXT NOT NULL DEFAULT '',
    "notaFiscal" TEXT NOT NULL DEFAULT '',

    CONSTRAINT "Compra_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CorDaCompra" (
    "compraId" TEXT NOT NULL,
    "posicao" INTEGER NOT NULL,
    "corFornecedor" TEXT NOT NULL,
    "corAlpha" TEXT NOT NULL DEFAULT '',
    "quantidade" DECIMAL(12,4),
    "chegou" BOOLEAN NOT NULL DEFAULT false,
    "amostraUrl" TEXT,
    "amostraAlt" TEXT,

    CONSTRAINT "CorDaCompra_pkey" PRIMARY KEY ("compraId","posicao")
);

-- AddForeignKey
ALTER TABLE "CorDaCompra" ADD CONSTRAINT "CorDaCompra_compraId_fkey" FOREIGN KEY ("compraId") REFERENCES "Compra"("id") ON DELETE CASCADE ON UPDATE CASCADE;
