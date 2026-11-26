# Shop-o-Matic

A simple shopping list app customized for how I manage my lists and pantry.

I am integrating this with a Home Assistant voice app to replace Alexa.


## Testing in the iOS Simulator Against a Local API

### Prerequisites

- Docker Desktop (runs the API and Postgres)
- Xcode with an iOS Simulator runtime installed (`xcode-select --install` for the command-line tools)
- Node (version in [app/.nvmrc](app/.nvmrc))

### 1. Start the API in Docker

From the repo root:

```sh
cp .env.example .env                          # first time only; fill in SECRET_KEY_BASE, JWT_SECRET, AUTH0_*, POSTGRES_*
docker volume create shopomatic_postgres_data # first time only; compose expects this volume to exist
docker compose up --build                     # API on http://localhost:8080
```

The container runs `db:migrate` on startup, so there's no separate database setup step. Add `-d` to run it in the background, and use `docker compose down` to stop it.

`AUTH0_DOMAIN` and `AUTH0_AUDIENCE` must match the Auth0 tenant/client the app signs in with, or the API will reject the app's tokens.

Sanity check: `curl http://localhost:8080/health` should return `{"status":"ok"}`.

### 2. Point the app at the local API

The app reads `EXPO_PUBLIC_API_BASE_URL` (see [app/src/constants/config.ts](app/src/constants/config.ts)) and appends `/api/v1` itself, so set it to the server root with no path. The iOS Simulator shares the Mac's network, so `localhost` works.

`app/.env.local` normally points at production. Rather than editing it, override the variable in your shell. Expo never overwrites variables already set in the environment:

```sh
export EXPO_PUBLIC_API_BASE_URL=http://localhost:8080
```

### 3. Build and run in the simulator

With the variable exported in the same shell:

```sh
cd app
npm install
npm run ios   # expo run:ios
```

The first run generates the native `ios/` project, builds a development client, installs it on the simulator, and starts Metro. Later runs are incremental. To pick a specific simulator, use `npx expo run:ios --device`.

If you've already built the dev client, you can skip the native build and just start Metro:

```sh
npx expo start --dev-client --clear
# then press `i` to open in the simulator
```

`EXPO_PUBLIC_*` values are inlined into the JS bundle, so use `--clear` whenever you change them, or the app may keep the old URL.

### Running the API without Docker

To run Rails directly instead (for example, to use a debugger), follow [api/README.md](api/README.md). You'll need Ruby 3.3+ and PostgreSQL 14+. Then `bin/rails server` listens on port 3000, so set `EXPO_PUBLIC_API_BASE_URL=http://localhost:3000`.

### Troubleshooting

- **App still hits production:** Metro was started without the override, or served a cached bundle. Stop Metro and restart it with the variable set and `--clear`.
- **Network request failed:** confirm the containers are up (`docker compose ps`) and that the URL is `http://localhost:8080` (no trailing `/api/v1`).
- **`docker compose up` fails with "SECRET_KEY_BASE is required" (or similar):** the root `.env` is missing that value.
- **Sign-in works but API calls return 401:** the API's `AUTH0_DOMAIN` / `AUTH0_AUDIENCE` don't match the app's `EXPO_PUBLIC_AUTH0_DOMAIN` / `EXPO_PUBLIC_AUTH0_CLIENT_ID`.
- **"POST /api/v1/auth/auth0 → no response" on a physical phone:** the bundle has a `localhost` URL baked in. On a device `localhost` is the phone itself. See below.

### Builds and OTA updates for physical devices

EAS builds and updates take `EXPO_PUBLIC_*` values from the EAS environment named by the profile (`eas env:list --environment production`), not from `app/.env.local`. The `production` and `preview` environments both point at `https://shop.29poms.com`.

Always publish OTA updates with the npm scripts, which pass `--environment`:

```sh
cd app
npm run update:production   # or update:preview
```

A bare `eas update` falls back to your local `.env*` files and can ship a `localhost` URL to every installed build.


## Building and Pushing the API Docker Image

The API has a multi-stage `Dockerfile` in `api/`. The production image runs on port 8080 as a non-root user.

### Build

```sh
docker build -t shop-o-matic-api:latest ./api
```

Tag with a version:

```sh
docker build -t shop-o-matic-api:1.2.3 ./api
```

### Push to a registry

Log in if needed:

```sh
docker login ghcr.io   # or docker login, etc.
```

Tag and push:

```sh
IMAGE=ghcr.io/vegetabill/shop-o-matic-api

docker build -t $IMAGE:latest --build-arg GIT_COMMIT=$(git rev-parse --short HEAD) ./api
docker push $IMAGE:latest
```

### Multi-platform build (linux/amd64 + linux/arm64)

Use `buildx` if your deployment target differs from your local machine (e.g. building on Apple Silicon for a cloud host):

```sh
docker buildx build \
  --platform linux/amd64,linux/arm64 \
  -t $IMAGE:latest \
  --push \
  ./api
```

---

## Publishing a New Version

The app uses [EAS (Expo Application Services)](https://expo.dev/eas) for builds and OTA updates.

### Prerequisites

```sh
npm install -g eas-cli
eas login
```

### OTA update (JS-only changes, no native code)

Use this for most feature/bug-fix releases — no App Store review needed.

```sh
cd app
# Bump version in app.json if appropriate
eas update --branch production --message "describe what changed"
```

Users on the existing binary will receive the update automatically on next launch.

### Full native build + App Store submission

Required when native dependencies change, `app.json` config changes, or when bumping the binary version.

1. Bump `version` (and `ios.buildNumber` / `android.versionCode`) in [app/app.json](app/app.json).
2. Build:
   ```sh
   cd app
   eas build --platform ios --profile production
   # or --platform android, or --platform all
   ```
3. Submit to App Store / Play Store:
   ```sh
   eas submit --platform ios --latest
   eas submit --platform android --latest
   ```

### EAS project setup (first time)

If `extra.eas.projectId` in `app.json` is still a placeholder, initialize EAS first:

```sh
cd app
eas init
```

This will populate the project ID and create an `eas.json` build profile config.