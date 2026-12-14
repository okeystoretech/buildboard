-- O catalogo guardava preco como texto formatado ("R$ 1.099,90", "20%", "X").
-- Aqui ele vira numero. A conversao segue a mesma leitura que `numeroDoTexto`
-- ja fazia na tela, para que o valor exibido antes e depois seja o mesmo:
--
--   * tira "R$", "%" e espaco;
--   * num texto que so tem digito, ponto, virgula e a letra O, troca o O por
--     zero: a planilha tem "5,OO" e "6,OO" digitados com a letra;
--   * havendo virgula, o ponto e separador de milhar ("1.099,90" = 1099.90);
--     sem virgula, o ponto e decimal ("0.056");
--   * o que sobra e numero vira numero; o resto vira nulo.
--
-- Isto converte as formas que esta tabela tem, conferidas uma a uma antes de
-- rodar: "", "X", "R$ 9,99", "R$ 9,999", "R$ 9.999,99" e "99%". Nao e um
-- parser de uso geral — o do codigo (`numeroDoTexto`) entende mais formas da
-- planilha, como "1.079" cru e a virgula de milhar de "1,079,90", que nenhuma
-- linha do banco usa. Portar essas regras para ca seria SQL para dado que nao
-- existe; o ensaio que precedeu esta migracao comparou os dois em cada valor
-- guardado e nao achou diferenca.
--
-- O resto e nulo em dois casos reais: coluna em branco (a Lov Club tem um
-- preco por nivel, nao dois) e "X" (a combinar, na costura). Os dois eram
-- ausencia de preco antes e continuam sendo depois.
--
-- Funcao e nao expressao repetida onze vezes: onze copias de uma regra de
-- dinheiro e onze chances de uma delas divergir. Ela morre no fim do arquivo.
CREATE FUNCTION catalogo_numero(t text) RETURNS decimal AS $$
  SELECT CASE WHEN limpo ~ '^[0-9]+(\.[0-9]+)?$' THEN limpo::decimal ELSE NULL END
  FROM (
    SELECT CASE
             WHEN sem_letra LIKE '%,%'
               THEN replace(replace(sem_letra, '.', ''), ',', '.')
             ELSE sem_letra
           END AS limpo
    FROM (
      SELECT CASE
               WHEN sem_unidade ~ '^[0-9.,Oo]+$' THEN translate(sem_unidade, 'Oo', '00')
               ELSE sem_unidade
             END AS sem_letra
      FROM (SELECT regexp_replace(coalesce(t, ''), '[R$%[:space:]]', '', 'g') AS sem_unidade) u
    ) o
  ) q;
$$ LANGUAGE sql IMMUTABLE;

ALTER TABLE "AviamentoCatalogo"
  ALTER COLUMN "precoUnitario" DROP NOT NULL,
  ALTER COLUMN "precoUnitario" TYPE DECIMAL(12,4) USING catalogo_numero("precoUnitario"),
  ALTER COLUMN "imposto" DROP NOT NULL,
  ALTER COLUMN "imposto" TYPE DECIMAL(5,2) USING catalogo_numero("imposto"),
  ALTER COLUMN "custo" DROP NOT NULL,
  ALTER COLUMN "custo" TYPE DECIMAL(12,4) USING catalogo_numero("custo");

ALTER TABLE "TecidoCatalogo"
  ALTER COLUMN "valor" DROP NOT NULL,
  ALTER COLUMN "valor" TYPE DECIMAL(12,4) USING catalogo_numero("valor");

ALTER TABLE "PrecoCostura"
  ALTER COLUMN "valor" DROP NOT NULL,
  ALTER COLUMN "valor" TYPE DECIMAL(12,4) USING catalogo_numero("valor"),
  ALTER COLUMN "valorAte" DROP NOT NULL,
  ALTER COLUMN "valorAte" TYPE DECIMAL(12,4) USING catalogo_numero("valorAte");

ALTER TABLE "PrecoVenda"
  ALTER COLUMN "maximo" DROP NOT NULL,
  ALTER COLUMN "maximo" TYPE DECIMAL(12,4) USING catalogo_numero("maximo"),
  ALTER COLUMN "atacado" DROP NOT NULL,
  ALTER COLUMN "atacado" TYPE DECIMAL(12,4) USING catalogo_numero("atacado"),
  ALTER COLUMN "varejo" DROP NOT NULL,
  ALTER COLUMN "varejo" TYPE DECIMAL(12,4) USING catalogo_numero("varejo"),
  ALTER COLUMN "especialAtacado" DROP NOT NULL,
  ALTER COLUMN "especialAtacado" TYPE DECIMAL(12,4) USING catalogo_numero("especialAtacado"),
  ALTER COLUMN "especialVarejo" DROP NOT NULL,
  ALTER COLUMN "especialVarejo" TYPE DECIMAL(12,4) USING catalogo_numero("especialVarejo");

DROP FUNCTION catalogo_numero(text);
