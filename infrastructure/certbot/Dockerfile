FROM certbot/certbot:v5.4.0
COPY renew.sh /usr/local/bin/poscore-certbot
RUN chmod 755 /usr/local/bin/poscore-certbot
ENTRYPOINT ["/usr/local/bin/poscore-certbot"]
