-- A pasta passa a ser a colecao da ficha (pedido de 29/12/2026): cada ficha vai
-- para a pasta com o nome do campo "Coleção" dela, na mesma marca e no mesmo ano
-- da pasta onde estava. Nenhuma pasta e apagada: a que esvaziar fica, vazia.

-- A mesma conta de chaveDaColecao (src/lib/pastas.ts): sem acento, sem caixa, sem
-- espaco sobrando, e "1º", "1°" e "1o" iguais.
CREATE FUNCTION pg_temp.chave(t text) RETURNS text LANGUAGE sql IMMUTABLE AS $$
  SELECT trim(regexp_replace(translate(lower(t), 'áàâãäéèêëíìîïóòôõöúùûüçñº°', 'aaaaaeeeeiiiiooooouuuucnoo'), '\s+', ' ', 'g'))
$$;

-- As pastas que faltam. O nome e a cor saem do que mais se repete no grupo.
INSERT INTO "Pasta" ("id", "nome", "marca", "ano", "cor")
SELECT gen_random_uuid()::text, g.nome, g.marca, g.ano, g.cor
FROM (
  SELECT p."marca", p."ano",
         mode() WITHIN GROUP (ORDER BY trim(f."colecao")) AS nome,
         mode() WITHIN GROUP (ORDER BY p."cor") AS cor,
         pg_temp.chave(f."colecao") AS chave
  FROM "Ficha" f JOIN "Pasta" p ON p."id" = f."pastaId"
  WHERE trim(f."colecao") <> ''
  GROUP BY p."marca", p."ano", pg_temp.chave(f."colecao")
) g
WHERE NOT EXISTS (
  SELECT 1 FROM "Pasta" x WHERE x."marca" = g.marca AND x."ano" = g.ano AND pg_temp.chave(x."nome") = g.chave
);

-- E as fichas dentro delas. Duas pastas com a mesma chave: vale a mais antiga.
UPDATE "Ficha" f
SET "pastaId" = d."id"
FROM "Pasta" p, (
  SELECT DISTINCT ON ("marca", "ano", pg_temp.chave("nome")) "id", "marca", "ano", pg_temp.chave("nome") AS chave
  FROM "Pasta" ORDER BY "marca", "ano", pg_temp.chave("nome"), "criadaEm", "id"
) d
WHERE p."id" = f."pastaId"
  AND d."marca" = p."marca" AND d."ano" = p."ano"
  AND d.chave = pg_temp.chave(f."colecao")
  AND pg_temp.chave(p."nome") <> d.chave;
