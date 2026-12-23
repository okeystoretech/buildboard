-- Pasta pintada antes de existir CorDaMarca deixava a marca na cor de fabrica
-- (23/12/2026). Cada marca herda a cor da pasta colorida mais nova; marca que
-- ja tem cor guardada fica com a sua.
INSERT INTO "CorDaMarca" ("marca", "cor")
SELECT DISTINCT ON ("marca") "marca", "cor"
FROM "Pasta"
WHERE "cor" <> ''
ORDER BY "marca", "criadaEm" DESC
ON CONFLICT ("marca") DO NOTHING;
