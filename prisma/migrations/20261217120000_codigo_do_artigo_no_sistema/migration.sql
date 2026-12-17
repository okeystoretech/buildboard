-- O codigo do artigo no sistema de onde a casa veio.
-- NOT NULL com default '': os pedidos ja gravados nasceram sem a pergunta, e
-- coluna nula faria a tela ter de distinguir "sem codigo" de "em branco" —
-- distincao que ninguem faz ao ler o pedido.
ALTER TABLE "Compra" ADD COLUMN     "codigoSistema" TEXT NOT NULL DEFAULT '';
