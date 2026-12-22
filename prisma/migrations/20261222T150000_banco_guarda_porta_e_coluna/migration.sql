-- O banco passa a guardar duas regras que so o codigo guardava, e que duas
-- gravacoes no mesmo instante conseguiam furar:
--   1. uma so porta de entrada (recebeFicha) no sistema inteiro;
--   2. lote nenhum apontando para coluna que nao existe.
--
-- Antes de criar as regras, confere se os dados ja as cumprem. Se nao
-- cumprirem, para com a frase do que achou, em vez do erro cru do Postgres:
-- consertar dado de producao e decisao da casa, nao desta migration.
DO $$
DECLARE
  orfaos int;
  portas int;
BEGIN
  SELECT count(*) INTO orfaos FROM "OrdemProducao" o
    WHERE NOT EXISTS (SELECT 1 FROM "EtapaProducao" e WHERE e.id = o."etapa");
  IF orfaos > 0 THEN
    RAISE EXCEPTION '% lote(s) apontam para coluna que nao existe. Mova-os para uma coluna valida antes do deploy.', orfaos;
  END IF;

  SELECT count(*) INTO portas FROM "EtapaProducao" WHERE "recebeFicha";
  IF portas > 1 THEN
    RAISE EXCEPTION '% colunas marcadas como porta de entrada. Deixe uma so antes do deploy.', portas;
  END IF;
END $$;

-- CreateIndex
CREATE UNIQUE INDEX "uma_porta_de_entrada" ON "EtapaProducao"("recebeFicha") WHERE ("recebeFicha" = true);

-- AddForeignKey
ALTER TABLE "OrdemProducao" ADD CONSTRAINT "OrdemProducao_etapa_fkey" FOREIGN KEY ("etapa") REFERENCES "EtapaProducao"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
