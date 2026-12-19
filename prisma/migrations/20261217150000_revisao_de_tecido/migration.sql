-- O fluxo de revisao de tecido: as colunas, em que coluna cada pedido esta, e
-- o cancelamento do pedido.
--
-- As nove colunas padrao nascem AQUI, e nao no prisma/seed.ts, de proposito:
-- producao aplica `migrate deploy` sozinha no entrypoint da imagem, mas o
-- seed so roda a mao pelo console. Pelo seed, producao subiria com o kanban
-- vazio e o almoxarifado sem para onde mover o primeiro pedido.

-- AlterTable
ALTER TABLE "Compra" ADD COLUMN     "canceladaEm" TIMESTAMP(3),
ADD COLUMN     "etapaRevisao" TEXT NOT NULL DEFAULT '';

-- CreateTable
CREATE TABLE "EtapaRevisao" (
    "id" TEXT NOT NULL,
    "rotulo" TEXT NOT NULL,
    "setor" TEXT NOT NULL,
    "posicao" INTEGER NOT NULL,

    CONSTRAINT "EtapaRevisao_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "EtapaRevisao_rotulo_key" ON "EtapaRevisao"("rotulo");

-- CreateIndex
CREATE INDEX "EtapaRevisao_posicao_idx" ON "EtapaRevisao"("posicao");

-- As nove colunas do fluxo, na ordem que a casa ditou. A posicao e 0-based,
-- como a da EtapaProducao, e a ultima (Liberar saldo no estoque) e a que
-- encerra a revisao.
--
-- ON CONFLICT: a migracao so roda uma vez por banco, mas um banco que ja
-- tenha a coluna (carga a mao, restauracao parcial) nao pode fazer o deploy
-- inteiro morrer no entrypoint.
INSERT INTO "EtapaRevisao" ("id", "rotulo", "setor", "posicao") VALUES
  (gen_random_uuid(), 'Registrar entrada no sistema',            'almoxarifado', 0),
  (gen_random_uuid(), 'Separar amostras para teste de cor',      'almoxarifado', 1),
  (gen_random_uuid(), 'Validar cor das amostras',                'criacao',      2),
  (gen_random_uuid(), 'Separar tecido para o Corte',             'almoxarifado', 3),
  (gen_random_uuid(), 'Cortar amostras para teste de encolhimento', 'corte',     4),
  (gen_random_uuid(), 'Lavar amostras',                          'lavanderia',   5),
  (gen_random_uuid(), 'Avaliar amostras após lavagem',           'criacao',      6),
  (gen_random_uuid(), 'Revisar tecido',                          'almoxarifado', 7),
  (gen_random_uuid(), 'Liberar saldo no estoque',                'almoxarifado', 8)
ON CONFLICT ("rotulo") DO NOTHING;
