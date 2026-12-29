FROM postgres:16-bookworm
COPY 10-roles.sh /docker-entrypoint-initdb.d/10-roles.sh
RUN chmod 755 /docker-entrypoint-initdb.d/10-roles.sh
