-- O teto que o Zod ja cobrava passa a valer tambem no banco.
--
-- Achado em 18/12/2026 jogando dado ruim na aba Devolucao: `CompraSchema`
-- recusa artigo e cor acima de 120 caracteres, mas as colunas eram `TEXT`.
-- Um import ou uma chamada de API que nao passe pelo schema grava o que a
-- tela nao sabe desenhar, e a tabela sai estourada para quem le.
--
-- CUIDADO AO IMPLANTAR: se alguma linha em producao passar de 120 caracteres
-- nestas tres colunas, este ALTER FALHA e o container nao sobe. Medir antes:
--   select max(length(artigo)) from "Compra";
--   select max(length("corFornecedor")), max(length("corAlpha")) from "CorDaCompra";
-- Em desenvolvimento, em 19/12/2026: 23, 16 e 5.

-- AlterTable
ALTER TABLE "Compra" ALTER COLUMN "artigo" SET DATA TYPE VARCHAR(120);

-- AlterTable
ALTER TABLE "CorDaCompra" ALTER COLUMN "corFornecedor" SET DATA TYPE VARCHAR(120),
ALTER COLUMN "corAlpha" SET DATA TYPE VARCHAR(120);
