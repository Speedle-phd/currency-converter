# React + TypeScript + Vite

## Docker

### Production setup

Install Docker Engine with the Compose plugin, then create the local environment
file:

```sh
cp .env.example .env
```

Set `VITE_CC_APIKEY` in `.env` to a [currencyapi.com](https://currencyapi.com/)
API key before building. Vite embeds this key in the browser bundle, so it is
publicly visible: use a restricted key and do not treat it as a secret. The key
is a build-time setting; rebuild the image after changing it. Then start the
production service:

```sh
docker compose up -d --build
```

Edit `.env` to set `PORT` before starting if needed. The service is available at
`http://localhost:8080` by default. Compose binds it to `127.0.0.1`, so it is
only reachable from the host; for public access, put it behind a reverse proxy
that provides HTTPS.

Check the service and view its logs with:

```sh
docker compose ps
docker compose logs -f app
```

### Automatic deploys (CI/CD)

`.github/workflows/ci.yml` runs on every pull request and every push to `main`:

1. **Checks:** `npm run lint`, `npm test` and `npm run build` (Node 26, like the
   Dockerfile), plus actionlint, shellcheck and zizmor for the workflow and the deploy
   script. Pull requests also get a dependency review that fails on new HIGH/CRITICAL
   vulnerabilities.
2. **Image:** the production image is built on every run. On `main` it is pushed
   to `ghcr.io/speedle-phd/currency-converter`, tagged with the commit SHA and `main`.
3. **Deploy (main only):** GitHub connects to the server over SSH as `deploy`. That key
   can only run `deploy/deploy.sh <sha>`, which checks the commit is on `main`, checks
   it out, pulls its image, starts it and waits for the health check. If the new version
   isn't healthy, the script starts the previous one again.

Pushes that only change Markdown files or `dependabot.yml` don't deploy. Dependabot
opens grouped weekly PRs for npm packages, Docker base images, GitHub Actions and the
CI tool images (`.github/compose.tools.yaml`). New releases wait 7 days. **Merging such a
PR deploys it**, so nothing merges automatically.

#### One-time server setup

Run these on the server (Docker with the Compose plugin must be installed):

```sh
sudo adduser --disabled-password --gecos "" deploy
sudo usermod -aG docker deploy        # docker group = root-equivalent on this host
sudo mkdir -p /docker/currency /docker/currency-state
sudo chown deploy:deploy /docker/currency /docker/currency-state
sudo -u deploy -H git clone https://github.com/Speedle-phd/currency-converter.git /docker/currency
sudo -u deploy -H cp /docker/currency/.env.example /docker/currency/.env
sudo -u deploy -H chmod 600 /docker/currency/.env   # then set PORT and VITE_CC_APIKEY
```

On your own PC, create a key pair used only by GitHub Actions:

```sh
ssh-keygen -t ed25519 -f currency-converter_deploy -C github-actions-currency-converter -N ""
```

On the server, put the **public** key into `/home/deploy/.ssh/authorized_keys` (folder
mode 700, file 600, owned by `deploy`), locked to the deploy script:

```text
command="/bin/bash /docker/currency/deploy/deploy.sh",restrict ssh-ed25519 AAAA… github-actions-currency-converter
```

In GitHub, under **Settings → Secrets and variables → Actions**:

| Name | Kind | Value |
|---|---|---|
| `SSH_HOST` | secret | server host name or IP |
| `SSH_PRIVATE_KEY` | secret | the whole private key file `currency-converter_deploy` |
| `SSH_KNOWN_HOSTS` | secret | `<host> ` followed by the contents of the server's `/etc/ssh/ssh_host_ed25519_key.pub`. With a port other than 22, write `[<host>]:<port>` |
| `SSH_PORT` | secret, optional | SSH port if not 22 |
| `VITE_CC_APIKEY` | **variable** | the currencyapi.com key; a variable because it is public in the bundle anyway |

After the first image push, make the package public (GitHub profile → Packages →
`currency-converter` → Package settings → Change visibility) so the server can pull
without logging in.

#### First deploy

The deploy script reaches the server only through git, so the very first deploy job
fails once. After that push, on the server:

```sh
sudo -u deploy -H git -C /docker/currency pull
```

Then re-run the failed job on GitHub. Compose names the project after the folder
(`currency`). If the app already runs on the server from another folder, stop it there
first (`docker compose down` in that folder), or its container keeps the port.

#### Rolling back and deploying by hand

```sh
cat /docker/currency-state/deployed-commit      # what is running
cd /docker/currency
sudo -u deploy -H bash deploy/deploy.sh <older full commit SHA>
```

Always run git and the deploy script as `deploy`, never as root. Root-owned files in
`.git` make the next automatic deploy fail.

### Updating the production app by hand

Without the pipeline, rebuild and recreate the service after pulling the latest source
changes:

```sh
git pull
docker compose up -d --build
```

To stop the production service without removing its image:

```sh
docker compose down
```

### Development

Run the Vite development server instead:

```sh
docker compose --profile dev up --build dev
```

The development server is available at `http://localhost:5173` by default.
The example `.env` sets `DEV_PORT=5175`; change it if desired, and set
`VITE_CC_APIKEY` there too.

Stop the attached development container with `Ctrl+C`. If you started it in the
background with `-d`, stop it with:

```sh
docker compose --profile dev stop dev
```

### Currency data and caching

The browser caches currency metadata and exchange rates separately for 24 hours
after a successful fetch. While the app is open, it refreshes expired data; a
closed browser does not fetch in the background. Cached data remains available
when a refresh fails or the browser is offline, with its status shown in the
app. Each browser maintains its own cache and API usage.
Multiple open tabs can make duplicate requests when their caches expire together.

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Babel](https://babeljs.io/) for Fast Refresh
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/) for Fast Refresh

## Expanding the ESLint configuration

If you are developing a production application, we recommend updating the configuration to enable type-aware lint rules:

```js
export default tseslint.config([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...

      // Remove tseslint.configs.recommended and replace with this
      ...tseslint.configs.recommendedTypeChecked,
      // Alternatively, use this for stricter rules
      ...tseslint.configs.strictTypeChecked,
      // Optionally, add this for stylistic rules
      ...tseslint.configs.stylisticTypeChecked,

      // Other configs...
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])
```

You can also install [eslint-plugin-react-x](https://github.com/Rel1cx/eslint-react/tree/main/packages/plugins/eslint-plugin-react-x) and [eslint-plugin-react-dom](https://github.com/Rel1cx/eslint-react/tree/main/packages/plugins/eslint-plugin-react-dom) for React-specific lint rules:

```js
// eslint.config.js
import reactX from 'eslint-plugin-react-x'
import reactDom from 'eslint-plugin-react-dom'

export default tseslint.config([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...
      // Enable lint rules for React
      reactX.configs['recommended-typescript'],
      // Enable lint rules for React DOM
      reactDom.configs.recommended,
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])
```
