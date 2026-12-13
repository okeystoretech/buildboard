-- A descricao da OP deixa de ser uma linha de texto e passa a ser documento
-- rico (JSON do editor: texto formatado e imagens).
--
-- Em tres passos de proposito. Criar a coluna ja obrigatoria recusaria toda
-- ordem que existe hoje, e apagar a antiga antes de converter perderia o que
-- a casa escreveu nos lotes que estao no chao de fabrica agora.

-- 1. Nasce aceitando nulo, so para caber ao lado da antiga.
ALTER TABLE "OrdemProducao" ADD COLUMN "conteudo" JSONB;

-- 2. O texto que existe vira um paragrafo. Descricao em branco vira documento
-- vazio, e nao um paragrafo com texto vazio, que o editor desenharia como uma
-- linha fantasma.
UPDATE "OrdemProducao"
SET "conteudo" = CASE
  WHEN "descricao" = '' THEN '{"type":"doc","content":[]}'::jsonb
  ELSE jsonb_build_object(
    'type', 'doc',
    'content', jsonb_build_array(
      jsonb_build_object(
        'type', 'paragraph',
        'content', jsonb_build_array(jsonb_build_object('type', 'text', 'text', "descricao"))
      )
    )
  )
END;

-- 3. Convertido tudo, a coluna passa a ser obrigatoria e a antiga sai.
ALTER TABLE "OrdemProducao" ALTER COLUMN "conteudo" SET NOT NULL;
ALTER TABLE "OrdemProducao" DROP COLUMN "descricao";
