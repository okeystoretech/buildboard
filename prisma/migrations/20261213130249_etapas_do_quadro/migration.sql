-- CreateTable
CREATE TABLE "EtapaProducao" (
    "id" TEXT NOT NULL,
    "rotulo" TEXT NOT NULL,
    "cor" TEXT NOT NULL,
    "posicao" INTEGER NOT NULL,

    CONSTRAINT "EtapaProducao_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "EtapaProducao_rotulo_key" ON "EtapaProducao"("rotulo");

-- CreateIndex
CREATE INDEX "EtapaProducao_posicao_idx" ON "EtapaProducao"("posicao");

-- As cinco colunas que ate aqui eram ETAPAS_ORDEM, com as chaves que as OPs
-- ja gravadas apontam. Vai na migracao e nao no seed: banco que recebe esta
-- migracao com lote dentro ficaria com todo card apontando para coluna que
-- nao existe, e o seed nao roda em banco de producao.
INSERT INTO "EtapaProducao" ("id", "rotulo", "cor", "posicao") VALUES
  ('modelagem',  'Modelagem',            'modelagem',  0),
  ('em-corte',   'Corte',                'em-corte',   1),
  ('em-costura', 'Costura',              'em-costura', 2),
  ('acabamento', 'Acabamento e revisão', 'acabamento', 3),
  ('concluido',  'Concluído',            'concluido',  4);
