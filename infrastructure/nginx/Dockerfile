FROM nginx:1.28-alpine
COPY http.conf tls.conf /opt/poscore/
COPY start.sh /usr/local/bin/poscore-nginx
RUN chmod 755 /usr/local/bin/poscore-nginx
ENTRYPOINT ["/usr/local/bin/poscore-nginx"]
