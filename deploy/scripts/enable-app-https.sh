#!/bin/sh
set -eu

APP_DIR="${APP_DIR:-/opt/scr-gestion}"
DOMAIN="${DOMAIN:-app.scrtogo.com}"
EMAIL="${LETSENCRYPT_EMAIL:-administration@scrtogo.com}"
EXPECTED_IP="${EXPECTED_IP:-178.104.43.62}"

cd "$APP_DIR"

resolved_ip="$(getent ahostsv4 "$DOMAIN" | awk '{ print $1; exit }' || true)"
if [ "$resolved_ip" != "$EXPECTED_IP" ]; then
  echo "DNS not ready for $DOMAIN. Expected $EXPECTED_IP, got ${resolved_ip:-none}."
  exit 0
fi

if [ ! -f "deploy/certbot/conf/live/$DOMAIN/fullchain.pem" ]; then
  docker compose -f docker-compose.prod.yml --env-file .env run --rm certbot certonly \
    --webroot \
    --webroot-path /var/www/certbot \
    -d "$DOMAIN" \
    --email "$EMAIL" \
    --agree-tos \
    --no-eff-email \
    --non-interactive
fi

cat > deploy/nginx/conf.d/scr-app.ssl.conf <<NGINX
server {
  listen 80;
  server_name $DOMAIN;

  location /.well-known/acme-challenge/ {
    root /var/www/certbot;
  }

  location / {
    return 301 https://\$host\$request_uri;
  }
}

server {
  listen 443 ssl;
  http2 on;
  server_name $DOMAIN;

  ssl_certificate /etc/letsencrypt/live/$DOMAIN/fullchain.pem;
  ssl_certificate_key /etc/letsencrypt/live/$DOMAIN/privkey.pem;

  client_max_body_size 50m;
  add_header X-Frame-Options SAMEORIGIN always;
  add_header X-Content-Type-Options nosniff always;
  add_header Referrer-Policy same-origin always;
  add_header Strict-Transport-Security "max-age=31536000" always;

  location / {
    proxy_pass http://app:4173;
    proxy_http_version 1.1;
    proxy_set_header Host \$host;
    proxy_set_header X-Real-IP \$remote_addr;
    proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto https;
    proxy_read_timeout 120s;
    proxy_send_timeout 120s;
  }
}
NGINX

docker compose -f docker-compose.prod.yml --env-file .env exec -T nginx nginx -t
docker compose -f docker-compose.prod.yml --env-file .env exec -T nginx nginx -s reload
echo "HTTPS is active for $DOMAIN."
