#!/bin/sh
set -eu
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" \
  -v app_password="$DB_APP_PASSWORD" -v migration_password="$DB_MIGRATION_PASSWORD" <<'SQL'
SELECT format('CREATE ROLE poscore_app LOGIN PASSWORD %L', :'app_password') \gexec
SELECT format('CREATE ROLE poscore_migrator LOGIN PASSWORD %L', :'migration_password') \gexec
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
REVOKE CONNECT ON DATABASE poscore FROM PUBLIC;
GRANT CONNECT ON DATABASE poscore TO poscore_app, poscore_migrator;
GRANT CREATE ON DATABASE poscore TO poscore_migrator;
ALTER SCHEMA public OWNER TO poscore_migrator;
GRANT USAGE ON SCHEMA public TO poscore_app;
ALTER DEFAULT PRIVILEGES FOR ROLE poscore_migrator IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO poscore_app;
ALTER DEFAULT PRIVILEGES FOR ROLE poscore_migrator IN SCHEMA public
  GRANT USAGE, SELECT ON SEQUENCES TO poscore_app;
SQL
