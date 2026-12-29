-- A aba "Medidas do Molde" virou parte da aba "Imagens": quem tinha a primeira
-- passa a ter a segunda, sem repetir para quem ja tinha as duas.
UPDATE "Usuario"
SET "abasFicha" = CASE
  WHEN 'imagens' = ANY("abasFicha") THEN array_remove("abasFicha", 'medidas-molde')
  ELSE array_replace("abasFicha", 'medidas-molde', 'imagens')
END
WHERE 'medidas-molde' = ANY("abasFicha");
