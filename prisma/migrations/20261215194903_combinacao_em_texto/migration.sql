/*
  A Combinacao era uma foto do cofre (combinacaoUrl/combinacaoAlt) e passa a
  ser documento rico, o mesmo da descricao do lote. Nenhuma das 25 fichas
  tinha foto anexada — conferido antes de escrever esta migracao — entao as
  duas colunas saem sem levar dado nenhum.

  O DEFAULT existe so para dar o documento vazio as linhas que ja estavam na
  tabela, e sai logo depois: quem grava a Combinacao e paraBanco(), e coluna
  com valor proprio seria um segundo lugar decidindo o que e "vazio".
*/
-- AlterTable
ALTER TABLE "Ficha" DROP COLUMN "combinacaoAlt",
DROP COLUMN "combinacaoUrl",
ADD COLUMN     "combinacao" JSONB NOT NULL DEFAULT '{"type":"doc","content":[]}';

ALTER TABLE "Ficha" ALTER COLUMN "combinacao" DROP DEFAULT;
