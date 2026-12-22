-- As quatro ferramentas "em breve" (Painel, Oficinas, Qualidade, Relatorios)
-- sairam da navegacao. Usuario.ferramentas guarda o endereco de cada uma como
-- chave de permissao, e chave que nao existe mais faria o cadastro recusar a
-- pessoa na proxima edicao.
--
-- Perfil admin e user alcancam tudo pelo perfil e guardam lista vazia; so o
-- perfil livre (NULL) depende da lista. Se alguem dele ficasse sem nenhuma
-- ferramenta, nao teria para onde entrar: para aqui, com o nome, em vez de
-- trancar a pessoa do lado de fora.
DO $$
DECLARE
  sem_nada TEXT;
BEGIN
  SELECT string_agg("usuario", ', ') INTO sem_nada
  FROM "Usuario"
  WHERE "perfil" IS NULL
    AND cardinality("ferramentas") > 0
    AND NOT EXISTS (
      SELECT 1 FROM unnest("ferramentas") f
      WHERE f NOT IN ('/painel', '/oficinas', '/qualidade', '/relatorios')
    );
  IF sem_nada IS NOT NULL THEN
    RAISE EXCEPTION 'Estes usuarios ficariam sem nenhuma ferramenta: %. Marque outra ferramenta para eles antes de migrar.', sem_nada;
  END IF;
END $$;

UPDATE "Usuario"
SET "ferramentas" = array_remove(array_remove(array_remove(array_remove(
  "ferramentas", '/painel'), '/oficinas'), '/qualidade'), '/relatorios')
WHERE "ferramentas" && ARRAY['/painel', '/oficinas', '/qualidade', '/relatorios'];
