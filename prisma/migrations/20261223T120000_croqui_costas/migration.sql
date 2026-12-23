-- A Protótipo separa Frente e Costas. O croqui que existe vira a Frente (as
-- colunas antigas ficam onde estao); as Costas nascem vazias, sem marcacao.
ALTER TABLE "Ficha" ADD COLUMN "croquiCostasUrl" TEXT,
  ADD COLUMN "croquiCostasAlt" TEXT,
  ADD COLUMN "marcacoesCostas" JSONB NOT NULL DEFAULT '[]';
