#!/usr/bin/env bash
#
# Şema kurallarını yerel bir Postgres'te sınar.
# Supabase'in auth katmanı 00_supabase_stub.sql ile taklit edilir.
#
# Kullanım:
#   supabase/tests/calistir.sh                    # kendi geçici sunucusunu kurar
#   PGHOST=... PGPORT=... supabase/tests/calistir.sh --mevcut   # hazır sunucu kullanır
#
set -euo pipefail

BURASI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SEMA="$BURASI/../schema.sql"
DB="mutlu_kapismasi_test"

if [[ "${1:-}" != "--mevcut" ]]; then
  PGBIN="$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | tail -1 || true)"
  [[ -z "$PGBIN" ]] && { echo "Postgres bulunamadı. Kurulu bir sunucun varsa --mevcut ile çalıştır."; exit 1; }

  KOK="$(mktemp -d)"
  VERI="$KOK/pgdata"
  export PGHOST=/tmp PGPORT=${PGPORT:-54329} PGUSER=postgres

  mkdir -p "$VERI"
  # root isek sunucuyu postgres kullanıcısı çalıştıracak; üst dizin
  # geçilebilir, veri dizini ona ait olmalı.
  if [[ "$(id -u)" -eq 0 ]]; then
    chmod 755 "$KOK"
    chown postgres:postgres "$VERI"
    KOSTUR() { su postgres -c "$*"; }
  else
    KOSTUR() { eval "$*"; }
  fi
  chmod 700 "$VERI"

  KOSTUR "$PGBIN/initdb -D $VERI -U postgres --auth=trust" >/dev/null
  # Log veri dizinine yazılıyor: üst dizin root'a ait, postgres oraya yazamaz.
  KOSTUR "$PGBIN/pg_ctl -D $VERI -o '-p $PGPORT -k /tmp' -l $VERI/pg.log start" >/dev/null
  trap "KOSTUR '$PGBIN/pg_ctl -D $VERI stop -m fast' >/dev/null 2>&1 || true" EXIT
fi

psql -q -c "drop database if exists $DB;" -c "create database $DB;" postgres
psql -q -v ON_ERROR_STOP=1 -d "$DB" -f "$BURASI/00_supabase_stub.sql"
psql -q -v ON_ERROR_STOP=1 -d "$DB" -f "$SEMA"
psql -q -v ON_ERROR_STOP=1 -d "$DB" -f "$BURASI/10_kurallar.sql" 2>&1 \
  | sed -E 's/^psql:[^:]*:[0-9]+: //' \
  | grep -E "^NOTICE|^---( |$)|^ERROR|TÜM TESTLER" \
  | sed 's/^NOTICE:  //'
