---
llms_description: "Keycloak SSO in one docker compose file: keycloak (quay.io/keycloak/keycloak:26.4, start-dev --import-realm, realm JSON with confidential client buggregator, redirect URI http://localhost:8000/auth/sso/callback, registrationAllowed false, user with emailVerified true) + buggregator (AUTH_ENABLED, AUTH_PROVIDER=keycloak, AUTH_PROVIDER_URL=http://keycloak:8080/realms/buggregator, AUTH_CLIENT_ID/SECRET, AUTH_CALLBACK_URL, AUTH_JWT_SECRET, AUTH_ALLOWED_DOMAINS, DATABASE_DSN on a volume so sign-ins survive restarts). Key point: the browser reaches Keycloak at localhost:8080, the server at keycloak:8080 — set KC_HOSTNAME=http://localhost:8080 and KC_HOSTNAME_BACKCHANNEL_DYNAMIC=true, else token exchange goes to localhost inside the container: log «OAuth exchange failed … connection refused», browser gets {\"message\":\"authentication failed\",\"code\":500}. Server reads OIDC discovery once at start and exits if Keycloak is not up: depends_on condition service_healthy (KC_HEALTH_ENABLED, port 9000 /health/ready); restart buggregator after changing Keycloak hostname settings. Checked with server 2.19.0, Keycloak 26.4."
---

# Keycloak SSO in Docker Compose

Run Buggregator and Keycloak side by side, so your team signs in to Buggregator with Keycloak accounts. Everything
lives in one `compose.yaml`.

Checked with Buggregator 2.19.0 and Keycloak 26.4.

For other providers (Google, GitHub, Auth0, GitLab, Entra ID) and every setting, see [SSO](/config/sso).

## The one tricky part

Keycloak is reached from two places, by two different names:

- **Your browser** opens Keycloak's sign-in page at `http://localhost:8080`.
- **Buggregator**, inside the compose network, talks to Keycloak at `http://keycloak:8080`. Inside a container,
  `localhost` is the container itself, not Keycloak.

Keycloak must hand out the right address to each side. Two settings do that:

- `KC_HOSTNAME=http://localhost:8080` — the address for browsers.
- `KC_HOSTNAME_BACKCHANNEL_DYNAMIC=true` — server-to-server calls use the address they came in on
  (`keycloak:8080`).

Without the second one, sign-in fails after you enter the password. The browser shows
`{"message":"authentication failed","code":500}`, and the Buggregator log says
`OAuth exchange failed … dial tcp [::1]:8080: connect: connection refused`.

## 1. The realm

Keycloak can create a realm (a separate set of users and apps) at start from a JSON file. Save this as
`keycloak/buggregator-realm.json`:

```json
{
  "realm": "buggregator",
  "enabled": true,
  "registrationAllowed": false,
  "clients": [
    {
      "clientId": "buggregator",
      "enabled": true,
      "protocol": "openid-connect",
      "publicClient": false,
      "secret": "change-me-client-secret",
      "standardFlowEnabled": true,
      "redirectUris": ["http://localhost:8000/auth/sso/callback"],
      "webOrigins": ["http://localhost:8000"]
    }
  ],
  "users": [
    {
      "username": "dev",
      "email": "dev@example.com",
      "emailVerified": true,
      "firstName": "Dev",
      "lastName": "User",
      "enabled": true,
      "credentials": [{"type": "password", "value": "dev", "temporary": false}]
    }
  ]
}
```

- `registrationAllowed: false` — nobody can create an account on the sign-in page. Only users you add get in.
- `emailVerified: true` — Buggregator's allow-list counts only confirmed emails.
- The `dev` / `dev` user is for a first try. Add your team in the Keycloak admin console later.

Keycloak imports the file only when the realm does not exist yet. Changes to the file after the first start do
not apply; edit the realm in the admin console instead.

## 2. compose.yaml

```yaml
services:
  keycloak:
    image: quay.io/keycloak/keycloak:26.4
    command: start-dev --import-realm
    environment:
      KC_BOOTSTRAP_ADMIN_USERNAME: admin
      KC_BOOTSTRAP_ADMIN_PASSWORD: admin
      KC_HOSTNAME: http://localhost:8080
      KC_HOSTNAME_BACKCHANNEL_DYNAMIC: "true"
      KC_HEALTH_ENABLED: "true"
    ports:
      - "8080:8080"
    volumes:
      - ./keycloak/buggregator-realm.json:/opt/keycloak/data/import/buggregator-realm.json:ro
    healthcheck:
      test: ["CMD-SHELL", "exec 3<>/dev/tcp/127.0.0.1/9000 && printf 'GET /health/ready HTTP/1.1\\r\\nHost: localhost\\r\\nConnection: close\\r\\n\\r\\n' >&3 && grep -q '\"UP\"' <&3"]
      interval: 5s
      timeout: 5s
      retries: 30

  buggregator:
    image: ghcr.io/buggregator/server:2.19.0
    environment:
      AUTH_ENABLED: "true"
      AUTH_PROVIDER: keycloak
      AUTH_PROVIDER_URL: http://keycloak:8080/realms/buggregator
      AUTH_CLIENT_ID: buggregator
      AUTH_CLIENT_SECRET: change-me-client-secret
      AUTH_CALLBACK_URL: http://localhost:8000/auth/sso/callback
      AUTH_JWT_SECRET: change-me-to-a-long-random-string
      AUTH_ALLOWED_DOMAINS: example.com
      DATABASE_DSN: /data/buggregator.db
    ports:
      - "8000:8000"
      - "1025:1025"
      - "9912:9912"
      - "9913:9913"
    volumes:
      - buggregator-data:/data
    depends_on:
      keycloak:
        condition: service_healthy

volumes:
  buggregator-data:
```

Why each part is there:

- **`depends_on` with `service_healthy`.** Buggregator reads Keycloak's settings once, at start. If Keycloak is not
  ready yet, Buggregator stops with «failed to initialize OAuth client». The health check makes it wait. The
  Keycloak image has no `curl`, so the check talks to the health port `9000` with plain shell.
- **`AUTH_PROVIDER_URL`** uses the inside name `keycloak`, because Buggregator calls it.
- **`AUTH_CALLBACK_URL`** uses `localhost`, because the browser follows it. It must match `redirectUris` in the
  realm.
- **`AUTH_ALLOWED_DOMAINS`** lets in only `@example.com` emails. Use your own domain, or `AUTH_ALLOWED_EMAILS` for
  a list of people. See [Who can sign in](/config/sso#who-can-sign-in).
- **`DATABASE_DSN` on a volume.** Users and sign-ins are stored in the database. With the default in-memory
  database, every restart signs everyone out.
- **`AUTH_JWT_SECRET`** signs Buggregator's own sign-in tokens. Use a long random string, e.g. from
  `openssl rand -hex 32`.

Replace every `change-me` value before you share this with your team. The client secret must be the same in the
realm file and in `AUTH_CLIENT_SECRET`.

## 3. Check it

1. Run `docker compose up -d --wait`. The first start of Keycloak takes up to a minute.
2. Open [http://localhost:8000](http://localhost:8000) and click **Continue with single sign-on**. The Keycloak sign-in page
   opens.
3. Sign in as `dev` / `dev`. You are back in Buggregator, and your name «Dev User» is in the user menu.

Ingestion stays open: SDKs keep sending events without signing in. Only the UI and its API need a sign-in.

## On a real domain

Replace `localhost` addresses with the public ones, in three places:

- `KC_HOSTNAME`, e.g. `https://sso.example.com`;
- `AUTH_CALLBACK_URL`, e.g. `https://buggregator.example.com/auth/sso/callback`;
- `redirectUris` and `webOrigins` of the client (in the admin console, once the realm exists).

Keep `AUTH_PROVIDER_URL` on the inside name (`http://keycloak:8080/realms/buggregator`). After you change Keycloak's
hostname settings, restart Buggregator too: it reads Keycloak's addresses only at start.

`start-dev` is Keycloak's development mode. For a server your team relies on, run Keycloak in production mode with
its own database, as the [Keycloak docs](https://www.keycloak.org/server/containers) describe. To put both behind
HTTPS, see [Reverse proxy](/guides/reverse-proxy).

## See also

[SSO](/config/sso) · [Database](/config/database) · [Reverse proxy](/guides/reverse-proxy)
