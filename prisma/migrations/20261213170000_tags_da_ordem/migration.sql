-- A tag e o rotulo livre colado no lote. Tabela e nao coluna de array na OP:
-- renomear uma tag teria de varrer todas as ordens, e duas grafias do mesmo
-- rotulo ("urgente" e "Urgente") virariam duas etiquetas no quadro.
CREATE TABLE "Tag" (
    "id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "cor" TEXT NOT NULL,
    "criadaEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Tag_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Tag_nome_key" ON "Tag"("nome");

CREATE TABLE "TagNaOrdem" (
    "tagId" TEXT NOT NULL,
    "numero" TEXT NOT NULL,

    CONSTRAINT "TagNaOrdem_pkey" PRIMARY KEY ("tagId","numero")
);

CREATE INDEX "TagNaOrdem_numero_idx" ON "TagNaOrdem"("numero");

ALTER TABLE "TagNaOrdem" ADD CONSTRAINT "TagNaOrdem_tagId_fkey" FOREIGN KEY ("tagId") REFERENCES "Tag"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "TagNaOrdem" ADD CONSTRAINT "TagNaOrdem_numero_fkey" FOREIGN KEY ("numero") REFERENCES "OrdemProducao"("numero") ON DELETE CASCADE ON UPDATE CASCADE;
