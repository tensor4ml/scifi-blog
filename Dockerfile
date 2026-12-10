FROM nginxinc/nginx-unprivileged:1.30-alpine
COPY deploy/nginx/site.conf /etc/nginx/conf.d/default.conf
COPY site/ /usr/share/nginx/html/
