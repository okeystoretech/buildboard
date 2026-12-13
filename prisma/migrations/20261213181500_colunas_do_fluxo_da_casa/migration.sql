-- As 16 colunas do fluxo real da casa entram no lugar das 5 de exemplo.
--
-- A casa pode renomear e apagar qualquer uma depois: isto e so o estado em que
-- o sistema nasce. A cor e a chave de CORES_ETAPA, nunca um hex — o Tailwind
-- compila as classes no build.

INSERT INTO "EtapaProducao" ("id", "rotulo", "cor", "posicao") VALUES
  ('pesquisa',         'Pesquisa',            'roxo',     1000),
  ('planejamento',     'Planejamento',        'indigo',   1001),
  ('compras',          'Compras',             'azul',     1002),
  ('croqui',           'Croqui',              'turquesa', 1003),
  ('triagem-1',        '1° Triagem',          'verde',    1004),
  ('pre-custo',        'Pré Custo',           'limao',    1005),
  ('triagem-2',        '2° Triagem',          'ambar',    1006),
  ('desenho-digital',  'Desenho Digital',     'laranja',  1007),
  ('tema',             'Tema',                'coral',    1008),
  ('lineup',           'Lineup',              'rosa',     1009),
  ('ficha-pilotagem',  'Ficha de Pilotagem',  'roxo',     1010),
  ('textura-bordado',  'Textura - Bordado',   'azul',     1011),
  ('passagem-ficha',   'Passagem Ficha',      'turquesa', 1012),
  ('lineup-okey',      'Lineup OKEY',         'limao',    1013),
  ('lineup-lov',       'Lineup Lov',          'ambar',    1014),
  ('apresentacao',     'Apresentação',        'coral',    1015)
ON CONFLICT ("id") DO NOTHING;

-- As 5 antigas saem, menos as que estiverem segurando lote: apagar uma coluna
-- com OP dentro deixaria o cartao apontando para coluna que nao existe. Se
-- sobrar alguma, ela fica antes do bloco novo e a casa a esvazia pela tela.
DELETE FROM "EtapaProducao" e
 WHERE e."id" IN ('modelagem', 'em-corte', 'em-costura', 'acabamento', 'concluido')
   AND NOT EXISTS (SELECT 1 FROM "OrdemProducao" o WHERE o."etapa" = e."id");

-- Posicao volta a ser 0..n-1 sem buraco. As sobreviventes (0..4) vem antes das
-- novas (1000+), entao "Apresentação" termina ultima — e e a ultima coluna que
-- encerra o lote.
WITH ordenado AS (
  SELECT "id", row_number() OVER (ORDER BY "posicao", "rotulo") - 1 AS nova
    FROM "EtapaProducao"
)
UPDATE "EtapaProducao" e SET "posicao" = o.nova FROM ordenado o WHERE e."id" = o."id";
