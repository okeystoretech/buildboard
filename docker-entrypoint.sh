#!/bin/sh
set -e

# Aplica as migrations pendentes antes de o servidor aceitar a primeira
# requisicao. Isso fecha a janela em que o codigo novo ja esta no ar
# consultando uma coluna que a migration ainda nao criou.
#
# `migrate deploy`, nunca `migrate dev`: so aplica o que esta em
# prisma/migrations, nao gera arquivo, nao pergunta nada e e idempotente —
# reimplantar sem migration pendente e um no-op.
#
# Se falhar, o container NAO sobe. Melhor ficar fora do ar com o erro no log
# do que servir a aplicacao contra um schema que nao existe.

if [ -z "$DATABASE_URL" ]; then
  echo "[entrypoint] DATABASE_URL nao definida. Configure a variavel no Easypanel." >&2
  exit 1
fi

echo "[entrypoint] aplicando migrations..."
npx prisma migrate deploy

# O volume pode chegar vazio e com dono root. O processo roda como uid 1000:
# um volume de root faria TODO upload falhar em runtime, um a um, sem nada no
# log de subida — na tela do usuario viraria so "nao foi possivel ler o
# arquivo". Melhor nao subir e dizer por que.
#
# Um nivel de teste basta porque o cofre e plano: uploads/<sha256>.webp, sem
# particionar por pasta. Se um dia passar a particionar, o teste tem de criar
# subpasta de verdade, como o do Build.Connect.
COFRE="${UPLOAD_DIR:-/app/uploads}"
mkdir -p "$COFRE" 2>/dev/null || true
if ! touch "$COFRE/.entrypoint-probe" 2>/dev/null; then
  echo "[entrypoint] sem permissao para gravar em $COFRE." >&2
  echo "[entrypoint] O processo roda como uid 1000 (node). Ajuste o dono do volume:" >&2
  echo "[entrypoint]   chown -R 1000:1000 <caminho do volume no host>" >&2
  exit 1
fi
rm -f "$COFRE/.entrypoint-probe" 2>/dev/null || true

echo "[entrypoint] iniciando aplicacao..."
exec "$@"
