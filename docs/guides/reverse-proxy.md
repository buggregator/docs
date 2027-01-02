---
llms_description: "Reverse proxy guide (nginx or Traefik in docker compose, HTTPS in front of Buggregator). Proxy only HTTP port 8000 (UI, API, Sentry/Ray/Inspector ingestion, WebSocket /connection/websocket); TCP ports 1025 SMTP, 9912 VarDumper, 9913 Monolog are published directly, the proxy does not carry them. nginx: location / proxy_pass http://buggregator:8000 + client_max_body_size 50m (Sentry envelopes, profiles, attachments); separate location /connection/websocket with proxy_http_version 1.1, Upgrade/Connection headers, proxy_read_timeout/proxy_send_timeout 3600s; port 80 → 301 to 443. Traefik v3: docker provider, labels traefik.enable, router Host rule, entrypoint websecure, tls=true, loadbalancer.server.port=8000; WebSocket works with no extra config; web entrypoint redirects to websecure. Since server 2.22.0 set ALLOWED_HOSTS=<proxy domain> (*.localhost works without it) (or CORS_ORIGINS=*,https://<domain>), else the UI loads but /api and the WebSocket answer 403 host_not_allowed; the WebSocket and API answer only the UI, localhost pages and listed origins (see /config/server#browser-access). On a public address turn on SSO (/config/sso). Behind a proxy the audit log IP is the proxy's. Checked with server 2.19.0, nginx 1.31 (alpine), Traefik 3.6."
---

# Reverse proxy (nginx, Traefik)

Put Buggregator behind nginx or Traefik when you want it on a domain name with HTTPS. For example, your team opens
`https://buggregator.example.com` instead of `http://192.168.1.20:8000`.

Checked with Buggregator 2.19.0, nginx 1.31 and Traefik 3.6.

## What goes through the proxy

A reverse proxy carries HTTP only. Buggregator has one HTTP port and several plain TCP ports:

| Port   | What                                                    | Through the proxy? |
|--------|---------------------------------------------------------|--------------------|
| `8000` | Web UI, API, Sentry, Ray, Inspector, HTTP dumps, live updates (WebSocket) | Yes |
| `1025` | SMTP (mail)                                             | No, publish it directly |
| `9912` | VarDumper                                               | No, publish it directly |
| `9913` | Monolog                                                 | No, publish it directly |
| `4317`, `4318` | OpenTelemetry over gRPC and HTTP (since server 2.23.0) | No: publish them directly, or send OpenTelemetry over HTTP to `8000` |

Three more services have ports of their own and do not go through a reverse proxy either: the
[HTTP proxy](/config/http-proxy) (`8080`), the [Xdebug proxy](/config/xdebug) (`9003`, off by default) and, since server 2.25.0,
[MQTT](/config/mqtt) (`1883`).

So SDKs that talk HTTP use the new address. Example: a Sentry DSN becomes
`https://sentry@buggregator.example.com/1`. Mail, dumps and logs still go to the host and port directly, e.g.
`buggregator.example.com:1025`.

::: warning Turn on sign-in before you go public
Without sign-in, anyone who opens the address sees every event. On a public address, set up
[SSO](/config/sso) first, or keep the proxy on a private network.
:::

## nginx

### 1. Get a certificate

For a real domain, use your usual certificate (for example, from Let's Encrypt). For a local try, make a
self-signed one:

```bash
mkdir -p nginx/certs
openssl req -x509 -nodes -newkey rsa:2048 -days 365 \
  -keyout nginx/certs/buggregator.key -out nginx/certs/buggregator.crt \
  -subj "/CN=buggregator.localhost"
```

Browsers warn about a self-signed certificate. That is expected.

### 2. compose.yaml

```yaml
services:
  buggregator:
    image: ghcr.io/buggregator/server:2.19.0
    environment:
      ALLOWED_HOSTS: buggregator.localhost   # your domain here (server 2.22.0+); *.localhost works anyway
    ports:
      - "1025:1025"   # SMTP
      - "9912:9912"   # VarDumper
      - "9913:9913"   # Monolog

  nginx:
    image: nginx:alpine
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./nginx/buggregator.conf:/etc/nginx/conf.d/default.conf:ro
      - ./nginx/certs:/etc/nginx/certs:ro
    depends_on:
      - buggregator
```

Port `8000` is not published: nginx reaches Buggregator inside the compose network.

`ALLOWED_HOSTS` names the domain of the proxy. Since server 2.22.0, a browser may open Buggregator only by an IP
address, `localhost`, a `*.localhost` name or a name listed there. `buggregator.localhost` works without it; your own
domain needs it. Without it, the page opens at your domain, but the event list stays empty: the API and the
WebSocket answer `403` with `{"code": "host_not_allowed"}`. The other way is
to list the public origin in `CORS_ORIGINS`: `CORS_ORIGINS=*,https://buggregator.localhost`. Details:
[Server › Browser Access](/config/server#browser-access).

### 3. nginx/buggregator.conf

```nginx
server {
    listen 80;
    server_name buggregator.localhost;
    return 301 https://$host$request_uri;
}

server {
    listen 443 ssl;
    server_name buggregator.localhost;

    ssl_certificate     /etc/nginx/certs/buggregator.crt;
    ssl_certificate_key /etc/nginx/certs/buggregator.key;

    # Sentry envelopes, profiles and attachments can be large.
    client_max_body_size 50m;

    location / {
        proxy_pass http://buggregator:8000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # The UI keeps one WebSocket open for live events.
    location /connection/websocket {
        proxy_pass http://buggregator:8000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_read_timeout 3600s;
        proxy_send_timeout 3600s;
    }
}
```

Replace `buggregator.localhost` with your domain, here and in `ALLOWED_HOSTS`.

Two parts matter most:

- **`client_max_body_size`**. nginx refuses bodies over 1 MB by default. A Sentry event with a profile or an
  attachment is often bigger, and the SDK then gets `413` and the event is lost.
- **The `/connection/websocket` block**. The UI gets new events over a WebSocket (a connection that stays open).
  nginx passes it on only with the `Upgrade` and `Connection` headers. The server pings the connection every 25
  seconds; the long timeouts are a safe margin on top of that.

Start it with `docker compose up -d` and open `https://buggregator.localhost`.

## Traefik

Traefik reads its routes from container labels. WebSocket works with no extra settings.

```yaml
services:
  traefik:
    image: traefik:v3.6
    command:
      - --providers.docker=true
      - --providers.docker.exposedbydefault=false
      - --entrypoints.web.address=:80
      - --entrypoints.web.http.redirections.entrypoint.to=websecure
      - --entrypoints.websecure.address=:443
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - /var/run/docker.sock:/var/run/docker.sock:ro

  buggregator:
    image: ghcr.io/buggregator/server:2.19.0
    environment:
      ALLOWED_HOSTS: buggregator.localhost   # your domain here (server 2.22.0+); *.localhost works anyway
    ports:
      - "1025:1025"   # SMTP
      - "9912:9912"   # VarDumper
      - "9913:9913"   # Monolog
    labels:
      - traefik.enable=true
      - traefik.http.routers.buggregator.rule=Host(`buggregator.localhost`)
      - traefik.http.routers.buggregator.entrypoints=websecure
      - traefik.http.routers.buggregator.tls=true
      - traefik.http.services.buggregator.loadbalancer.server.port=8000
```

- `ALLOWED_HOSTS` and the `Host(…)` rule name the same domain, as in the [nginx](#nginx) example.

- With `tls=true` and no certificate set, Traefik serves its own self-signed one. For a real domain, add a
  certificate resolver (Let's Encrypt), as in the
  [Traefik docs](https://doc.traefik.io/traefik/https/acme/).
- Requests to port 80 are redirected to 443.
- Docker Desktop: older Traefik versions (3.3 and earlier) may fail to talk to the Docker API with
  «Error response from daemon». Use a current Traefik version.

## Check it

1. Open the UI over HTTPS. You should see the event list. Empty, with `403 host_not_allowed` in the browser's
   network tab? Set `ALLOWED_HOSTS` to your domain, see above.
2. Send a test Sentry event through the proxy:

   ```bash
   curl -k https://buggregator.localhost/api/1/store/ \
     -H 'Content-Type: application/json' \
     -H 'X-Sentry-Auth: Sentry sentry_version=7, sentry_key=sentry' \
     -d '{"message":"Hello through the proxy","level":"error"}'
   ```

   The answer is `200`, and the event appears in the open UI at once, without a reload. If it appears only after
   a reload, the WebSocket is not passed through: check the `/connection/websocket` block.

## Good to know

- Keep the `Host` header: `proxy_set_header Host $host` in nginx; Traefik keeps it by itself. A proxy that sends its
  own `Host` (for example `buggregator:8000`) makes the browser's requests arrive under that name. Then list both:
  `ALLOWED_HOSTS=buggregator` and `CORS_ORIGINS=*,https://bugs.example.com` (your public address), since server 2.22.0.
- The [audit log](/config/sso#audit-log) records the IP that connects to Buggregator. Behind a proxy, that is the proxy's IP.
- Plain TCP ports (`1025`, `9912`, `9913`, `4317`, `4318`) have no sign-in, and [MQTT](/config/mqtt#port) (`1883`) asks for a
  login only when you set one. Open them only to the machines that send events, for example with a firewall or by binding them to a private address (`"10.0.0.5:1025:1025"`).

## See also

[Install](/install) · [Server](/config/server) · [SSO](/config/sso) · [Keycloak SSO in Docker Compose](/guides/keycloak-sso)
