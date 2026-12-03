# farming-grants-agreements-ui

[![Security Rating](https://sonarcloud.io/api/project_badges/measure?project=DEFRA_farming-grants-agreements-ui&metric=security_rating)](https://sonarcloud.io/summary/new_code?id=DEFRA_farming-grants-agreements-ui)
[![Quality Gate Status](https://sonarcloud.io/api/project_badges/measure?project=DEFRA_farming-grants-agreements-ui&metric=alert_status)](https://sonarcloud.io/summary/new_code?id=DEFRA_farming-grants-agreements-ui)
[![Coverage](https://sonarcloud.io/api/project_badges/measure?project=DEFRA_farming-grants-agreements-ui&metric=coverage)](https://sonarcloud.io/summary/new_code?id=DEFRA_farming-grants-agreements-ui)

Core delivery platform Node.js Frontend Template.

- [Requirements](#requirements)
  - [Node.js](#nodejs)
- [Server-side Caching](#server-side-caching)
- [Redis](#redis)
- [Local Development](#local-development)
  - [Setup](#setup)
  - [Development](#development)
  - [Production](#production)
  - [Npm scripts](#npm-scripts)
  - [Update dependencies](#update-dependencies)
  - [Formatting](#formatting)
    - [Windows prettier issue](#windows-prettier-issue)
  - [Pull requests](#pull-requests)
- [Docker](#docker)
  - [Development image](#development-image)
  - [Production image](#production-image)
  - [Docker Compose](#docker-compose)
  - [The Google Analytics trackingId secret configuration GA_TRACKING_ID(googleAnalytics.trackingId)](#the-google-analytics-trackingid-secret-configuration-ga_tracking_idgoogleanalyticstrackingid)
  - [Dependabot](#dependabot)
  - [SonarCloud](#sonarcloud)
- [Licence](#licence)
  - [About the licence](#about-the-licence)

## Requirements

### Node.js

Please install [Node.js](http://nodejs.org/) `>= v24.11.0` and [npm](https://nodejs.org/) `>= v9`.
You will find it easier to use the Node Version Manager [nvm](https://github.com/creationix/nvm).

To use the correct version of Node.js for this application, via nvm:

```bash
cd farming-grants-agreements-ui
nvm use
```

## Server-side Caching

We use Catbox for server-side caching. By default the service will use CatboxRedis when deployed and CatboxMemory for
local development.
You can override the default behaviour by setting the `SESSION_CACHE_ENGINE` environment variable to either `redis` or
`memory`.

Please note: CatboxMemory (`memory`) is _not_ suitable for production use! The cache will not be shared between each
instance of the service and it will not persist between restarts.

## Redis

Redis is an in-memory key-value store. Every instance of a service has access to the same Redis key-value store similar
to how services might have a database (or MongoDB). All frontend services are given access to a namespaced prefixed that
matches the service name. e.g. `my-service` will have access to everything in Redis that is prefixed with `my-service`.

If your service does not require a session cache to be shared between instances or if you don't require Redis, you can
disable setting `SESSION_CACHE_ENGINE=false` or changing the default value in `src/config/index.js`.

## Proxy

We are using forward-proxy which is set up by default. To make use of this: `import { fetch } from 'undici'` then
because of the `setGlobalDispatcher(new ProxyAgent(proxyUrl))` calls will use the ProxyAgent Dispatcher

If you are not using Wreck, Axios or Undici or a similar http that uses `Request`. Then you may have to provide the
proxy dispatcher:

To add the dispatcher to your own client:

```javascript
import { ProxyAgent } from 'undici'

return await fetch(url, {
  dispatcher: new ProxyAgent({
    uri: proxyUrl,
    keepAliveTimeout: 10,
    keepAliveMaxTimeout: 10
  })
})
```

## Local Development

### Setup

Install application dependencies:

```bash
npm install
```

### Development

To run the application in `development` mode run:

```bash
npm run dev
```

If you want to be able to run the app without dependencies on external service like the farming-grants-agreements-api you can generate the mock data by running `npm run test:contracts` and then set the environment variable `BACKEND_URL="http://mock-server:8080"` (or `BACKEND_URL="http://localhost:8080"` if you are running the farming-grants-agreements-ui outside of Docker) and start Docker compose with the mock profile:

```bash
docker compose --profile mock up
```

### Production

To mimic the application running in `production` mode locally run:

```bash
npm start
```

### Npm scripts

All available Npm scripts can be seen in [package.json](./package.json)
To view them in your command line run:

```bash
npm run
```

### Update dependencies

To update dependencies use [npm-check-updates](https://github.com/raineorshine/npm-check-updates):

> The following script is a good start. Check out all the options on
> the [npm-check-updates](https://github.com/raineorshine/npm-check-updates)

```bash
ncu --interactive --format group
```

### Formatting

#### Windows prettier issue

If you are having issues with formatting of line breaks on Windows update your global git config by running:

```bash
git config --global core.autocrlf false
```

### Pull requests

Use the format `TICKET-123: Summary` for every commit message and pull request title.

## Docker

### Development image

> [!TIP]
> For Apple Silicon users, you may need to add `--platform linux/amd64` to the `docker run` command to ensure
> compatibility fEx: `docker build --platform=linux/arm64 --no-cache --tag farming-grants-agreements-ui`

Build:

```bash
docker build --target development --no-cache --tag farming-grants-agreements-ui:development .
```

Run:

```bash
docker run -p 3000:3000 farming-grants-agreements-ui:development
```

### Production image

Build:

```bash
docker build --no-cache --tag farming-grants-agreements-ui .
```

Run:

```bash
docker run -p 3000:3000 farming-grants-agreements-ui
```

### Running the agreements app with JWT authentication enabled

1. Ensure JWT is enabled in your .env file:

   - `JWT_ENABLED=true`

2. Start the stack (Mock server and this service):

   ```bash
   docker compose up -d --build
   ```

3. Verify containers are running:
   ```bash
   docker compose ps
   ```

```
   NAME                                                           COMMAND                  STATE     PORTS
farming-grants-agreements-ui-farming-grants-agreements-api-1   "/sbin/tini -- node ."   running   3000/tcp, 0.0.0.0:3555->3555/tcp, [::]:3555->3555/tcp
farming-grants-agreements-ui-farming-grants-agreements-ui-1    "/sbin/tini -- node …"   running   127.0.0.1:3000->3000/tcp
farming-grants-agreements-ui-mock-server-1                      "docker-entrypoint.sh"   running   0.0.0.0:4510-4559->4510-4559/tcp, [::]:4510-4559->4510-4559/tcp, 0.0.0.0:4566->4566/tcp, [::]:4566->4566/tcp, 5678/tcp
farming-grants-agreements-ui-mongodb-1                         "docker-entrypoint.s…"   running   0.0.0.0:27017->27017/tcp, [::]:27017->27017/tcp
farming-grants-agreements-ui-redis-1                           "docker-entrypoint.s…"   running   0.0.0.0:6379->6379/tcp, [::]:6379->6379/tcp
```

4. Verify containers are healthy (example output):

## API endpoints

| Endpoint                                    | Description                                                   |
| :------------------------------------------ | :------------------------------------------------------------ |
| `GET: /health`                              | Health                                                        |
| `GET: /{agreementId}`                       | Get an agreement in HTML format based on agreementId          |
| `GET: /`                                    | Get an agreement in HTML format based on the sbi in the token |
| `GET: /{agreementId}/actions/{actionName}`  | Get a GAS-backed agreement action page                        |
| `POST: /{agreementId}/actions/{actionName}` | Submit a GAS-backed agreement action                          |

Pass the JWT token as `x-user-context` in the request header, or in the request
query string using the old `x-encrypted-auth` name. The header was previously
named `x-encrypted-auth` (it carries a signed, not encrypted, value); this
service still accepts the old header name as a fallback when `x-user-context`
is absent, so producers can migrate independently. When a header is present it
takes priority over the query string.

### Generating a JWT for API calls (scripts/gen-auth-header.js)

Use the helper script to generate a valid token that this API will accept.

Requirements:

- Use the same JWT secret as the service (AGREEMENTS_JWT_SECRET). When running with Docker Compose, it defaults to `a-string-secret-at-least-256-bits-long` unless you override it in your environment.
- The `source` claim must be one of `defra` (farmer) or `entra` (case worker).
- When `source=defra`, you can include an `sbi` claim to test farmer-scoped endpoints.

> **Caller-token hardening (FGP-1307):** incoming tokens are validated in warn-only
> mode. A missing `exp`/`iat`, a non-numeric `iat`, a token lifetime (`exp - iat`)
> outside the agreed range, an audience that excludes `agreements-ui`, or an `iss`
> outside the producer allowlist is logged but still accepted. Both the producer
> allowlist (`grants-ui`, `fg-cw-frontend`, `agreements-pdf`) and the maximum
> agreed lifetime (300 seconds / 5 minutes) are fixed code constants, not
> configuration — the same values apply in every environment, so there is nothing
> to set in `cdp-app-config` and the allowlist cannot be misconfigured to an empty
> "accept any issuer" list. Invalid tokens are logged with only
> `errorType`/`errorMessage` — never the raw error object or the token itself.

- The script validates `--source` and will exit with an error if the value is not `defra` or `entra` or if the secret is missing.

Sample token for farmer's (`source=defra`) data:

`eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiYWRtaW4iOnRydWUsImlhdCI6MTUxNjIzOTAyMiwic2JpIjo5MDAwMDAxMDMsInNvdXJjZSI6ImRlZnJhIn0.0qQi2Eo0ab3lMRSMyNeILCIsV6FO1AQTWItCqniBQpU`

Example decoded payload:

```json
{
  "sub": "1234567890",
  "name": "John Doe",
  "admin": true,
  "iat": 1516239022,
  "sbi": 900000103,
  "source": "defra"
}
```

Sample token for caseworker's (`source=entra`) data:

`eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gQm9lIiwiYWRtaW4iOnRydWUsImlhdCI6MTUxNjIzOTAyMiwic291cmNlIjoiZW50cmEifQ.aKtZl5K7iTQ-XI0V1Uga4eR_zjPxX41MTJmzR9lBV7I`

Example decoded payload:

```json
{
  "sub": "1234567890",
  "name": "John Boe",
  "admin": true,
  "iat": 1516239022,
  "source": "entra"
}
```

### Docker Compose

A local environment with:

- Redis
- Mock server
- This service.
- The backend service.

### The Google Analytics trackingId secret configuration GA_TRACKING_ID(googleAnalytics.trackingId)

- Development (Dev): GTM-WJ5C78H
- Production (Prod): GTM-KRJXHHT

### Dependabot

We have added an example dependabot configuration file to the repository. You can enable it by renaming
the [.github/example.dependabot.yml](.github/example.dependabot.yml) to `.github/dependabot.yml`

### SonarCloud

Instructions for setting up SonarCloud can be found in [sonar-project.properties](./sonar-project.properties).

## Contributing

Before opening a PR, read [CONTRIBUTING.md](CONTRIBUTING.md) for the sensitive-data review checklist, reviewer guidance, and safe use of AI assistants.

## Licence

THIS INFORMATION IS LICENSED UNDER THE CONDITIONS OF THE OPEN GOVERNMENT LICENCE found at:

<http://www.nationalarchives.gov.uk/doc/open-government-licence/version/3>

The following attribution statement MUST be cited in your products and applications when using this information.

> Contains public sector information licensed under the Open Government license v3

### About the licence

The Open Government Licence (OGL) was developed by the Controller of Her Majesty's Stationery Office (HMSO) to enable
information providers in the public sector to license the use and re-use of their information under a common open
licence.

It is designed to encourage use and re-use of information freely and flexibly, with only a few conditions.
.

## Synthetic test data

> [!NOTE]
> Keep fixtures, snapshots and documentation examples synthetic. Use clearly fictional example businesses and people, `900000...` customer identifiers, `example.test` email addresses, `ZZ99` postcodes and `AA` land references. Use reserved drama ranges for telephone numbers. Keep shared identifiers and their expected values consistent across tests and contracts. Never copy customer or staff records from a live environment.
