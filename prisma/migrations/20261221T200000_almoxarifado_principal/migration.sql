-- Almoxarifado passa a ser o estoque padrao: a coluna principal leva o nome,
-- e a coluna "Almoxarifado" que corria ao lado dela e fundida nela.

-- 1. Os rolos da coluna Almoxarifado avulsa vao para a principal.
UPDATE "RoloTecido"
SET "setorId" = (SELECT "id" FROM "SetorEstoque" WHERE "estoquePrincipal" ORDER BY "posicao" LIMIT 1)
WHERE "setorId" IN (SELECT "id" FROM "SetorEstoque" WHERE "rotulo" = 'Almoxarifado' AND NOT "estoquePrincipal")
  AND EXISTS (SELECT 1 FROM "SetorEstoque" WHERE "estoquePrincipal");

-- 2. Some a coluna avulsa, liberando o nome unico.
DELETE FROM "SetorEstoque"
WHERE "rotulo" = 'Almoxarifado' AND NOT "estoquePrincipal"
  AND EXISTS (SELECT 1 FROM "SetorEstoque" WHERE "estoquePrincipal");

-- 3. A principal vira Almoxarifado.
UPDATE "SetorEstoque" SET "rotulo" = 'Almoxarifado' WHERE "estoquePrincipal";

-- 4. Posicoes sem buraco, 0..N-1, como o Kanban espera.
UPDATE "SetorEstoque" s
SET "posicao" = o.n
FROM (SELECT "id", ROW_NUMBER() OVER (ORDER BY "posicao", "rotulo") - 1 AS n FROM "SetorEstoque") o
WHERE s."id" = o."id";
