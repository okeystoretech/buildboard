-- O catalogo da casa: as sete tabelas da planilha "BANCO DE DADOS".
-- Nascem vazias; quem as carrega uma unica vez e o seed, a partir de
-- prisma/catalogo.json. Depois disso o catalogo e dado vivo, editado pela
-- tela, e o seed nao volta a sobrescreve-lo.


-- CreateTable
CREATE TABLE "OperacaoCatalogo" (
    "id" TEXT NOT NULL,
    "ordem" INTEGER NOT NULL,
    "grupo" TEXT NOT NULL,
    "operacao" TEXT NOT NULL,
    "maquina" TEXT NOT NULL,
    "informacao" TEXT NOT NULL,
    "observacao" TEXT NOT NULL,

    CONSTRAINT "OperacaoCatalogo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CodigoMedida" (
    "id" TEXT NOT NULL,
    "ordem" INTEGER NOT NULL,
    "codigo" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "mix" TEXT NOT NULL,

    CONSTRAINT "CodigoMedida_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AviamentoCatalogo" (
    "id" TEXT NOT NULL,
    "ordem" INTEGER NOT NULL,
    "grupo" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "fornecedor" TEXT NOT NULL,
    "codigo" TEXT NOT NULL,
    "unidade" TEXT NOT NULL,
    "precoUnitario" TEXT NOT NULL,
    "imposto" TEXT NOT NULL,
    "custo" TEXT NOT NULL,

    CONSTRAINT "AviamentoCatalogo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TecidoCatalogo" (
    "id" TEXT NOT NULL,
    "ordem" INTEGER NOT NULL,
    "nome" TEXT NOT NULL,
    "valor" TEXT NOT NULL,
    "composicao" TEXT NOT NULL,

    CONSTRAINT "TecidoCatalogo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PrecoCostura" (
    "id" TEXT NOT NULL,
    "ordem" INTEGER NOT NULL,
    "marca" TEXT NOT NULL,
    "peca" TEXT NOT NULL,
    "nivel" TEXT NOT NULL,
    "valor" TEXT NOT NULL,
    "valorAte" TEXT NOT NULL,
    "observacao" TEXT NOT NULL,

    CONSTRAINT "PrecoCostura_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PrecoVenda" (
    "id" TEXT NOT NULL,
    "ordem" INTEGER NOT NULL,
    "marca" TEXT NOT NULL,
    "categoria" TEXT NOT NULL,
    "porte" TEXT NOT NULL,
    "maximo" TEXT NOT NULL,
    "atacado" TEXT NOT NULL,
    "varejo" TEXT NOT NULL,
    "especialAtacado" TEXT NOT NULL,
    "especialVarejo" TEXT NOT NULL,

    CONSTRAINT "PrecoVenda_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MedidaBase" (
    "id" TEXT NOT NULL,
    "ordem" INTEGER NOT NULL,
    "tamanho" TEXT NOT NULL,
    "busto" TEXT NOT NULL,
    "cintura" TEXT NOT NULL,
    "quadril" TEXT NOT NULL,

    CONSTRAINT "MedidaBase_pkey" PRIMARY KEY ("id")
);

