-- CreateTable
CREATE TABLE "Ficha" (
    "referencia" TEXT NOT NULL,
    "marca" TEXT NOT NULL,
    "descricao" TEXT NOT NULL,
    "colecao" TEXT NOT NULL,
    "estilista" TEXT NOT NULL,
    "pilotista" TEXT NOT NULL,
    "time" TEXT NOT NULL,
    "categoria" TEXT NOT NULL,
    "ticketProducao" TEXT NOT NULL,
    "grade" TEXT[],
    "tamanhoPiloto" TEXT NOT NULL,
    "dataPilotagem" TIMESTAMP(3),
    "dataProva" TIMESTAMP(3),
    "croquiUrl" TEXT,
    "croquiAlt" TEXT,
    "marcacoes" JSONB NOT NULL DEFAULT '[]',
    "alteracoes" TEXT[],
    "criadaEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadaEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Ficha_pkey" PRIMARY KEY ("referencia")
);

-- CreateTable
CREATE TABLE "Tecido" (
    "fichaReferencia" TEXT NOT NULL,
    "ordem" INTEGER NOT NULL,
    "nome" TEXT NOT NULL,
    "composicao" TEXT NOT NULL,
    "larguraM" DOUBLE PRECISION NOT NULL,
    "consumoM" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "Tecido_pkey" PRIMARY KEY ("fichaReferencia","ordem")
);

-- AddForeignKey
ALTER TABLE "Tecido" ADD CONSTRAINT "Tecido_fichaReferencia_fkey" FOREIGN KEY ("fichaReferencia") REFERENCES "Ficha"("referencia") ON DELETE CASCADE ON UPDATE CASCADE;
