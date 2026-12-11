-- CreateTable
CREATE TABLE "ImagemAuxiliar" (
    "fichaReferencia" TEXT NOT NULL,
    "ordem" INTEGER NOT NULL,
    "titulo" TEXT NOT NULL,
    "url" TEXT,
    "alt" TEXT,
    "marcacoes" JSONB NOT NULL DEFAULT '[]',

    CONSTRAINT "ImagemAuxiliar_pkey" PRIMARY KEY ("fichaReferencia","ordem")
);

-- AddForeignKey
ALTER TABLE "ImagemAuxiliar" ADD CONSTRAINT "ImagemAuxiliar_fichaReferencia_fkey" FOREIGN KEY ("fichaReferencia") REFERENCES "Ficha"("referencia") ON DELETE CASCADE ON UPDATE CASCADE;
