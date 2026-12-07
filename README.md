# Wandtafel host (local prototype)

Runs Guy's Wandtafel Lernstudio outside claude.ai, with the AI provider each user chooses: Anthropic, GitHub Copilot or Microsoft Foundry. This is step 1 of the platform plan: everything runs on one PC, nothing is pushed anywhere.

## Run it

```powershell
cd C:\Repos\wandtafel-host
npm start
```

- Portal: <http://127.0.0.1:8787/>: connect a provider, choose a model for each level, open Wandtafel.
- App: <http://localhost:8788/>: Wandtafel itself (the fork in `..\wandtafel`, branch `platform`). It is opened from the portal, which hands over a one-time ticket.

Data lives in `%LOCALAPPDATA%\wandtafel-host` (outside OneDrive): `store.db` (SQLite), `assets\` (images per user) and `secrets.json` (keys, encrypted with Windows DPAPI for the current Windows account).

| Variable | Default | Meaning |
|---|---|---|
| `WT_DATA_DIR` | `%LOCALAPPDATA%\wandtafel-host` | data directory |
| `WT_APP_DIR` | `..\wandtafel` | the Wandtafel fork to serve |
| `WT_PORT` / `WT_APP_PORT` | 8787 / 8788 | portal / app port |
| `GITHUB_CLIENT_ID` | (none) | client id of a GitHub OAuth App with device flow enabled; turns on "Sign in with GitHub" |
| `ANTHROPIC_BASE_URL` | `https://api.anthropic.com` | Anthropic API endpoint |

## How it fits together

```mermaid
flowchart LR
  P["Portal 127.0.0.1:8787<br/>provider, models, launch"] -->|one-time ticket| A
  A["App localhost:8788<br/>Wandtafel + runtime.js"] -->|window.claude| API[Runtime API]
  API --> S[(SQLite store<br/>per user)]
  API --> F[(Images per user)]
  API --> B[Model broker]
  B --> K[(DPAPI secrets)]
  B --> X[Anthropic / Copilot SDK / Foundry]
```

- `public/runtime.js` is injected before the app's scripts and provides `window.claude.use()` with `db`, `sample` (+ `limits`), `assets`, `downloads` and, when Speech is set up, `tts`. `dictation`, `desktop` and `mcp` are not offered yet, so Wandtafel hides the microphone and the research queue.
- `lib/broker` maps `sample(prompt, { modelTier, images, onText })` to the user's provider and model for that level. Errors become Wandtafel's codes (`not_granted`, `rate_limited`, `image_rejected`, `images_unavailable`, `failed`); a stop for length becomes `truncated: true`.
- `lib/tts.js` gives every user the same natural female voices, whichever AI provider they use: Azure AI Speech, one MP3 per line (exact line sync), the next line fetched while one plays, cached per user. Defaults: `de-DE-SeraphinaMultilingualNeural` (pronounces English terms in German text) and `en-US-AvaMultilingualNeural`; alternatives Leni (de-CH), Katja, Amala, Emma, Jenny, Sonia. The session lists the voices (`tts.voices`), and users choose one per language in Wandtafel under Einstellungen › Stimme und Wiedergabe; every line carries that choice (`voiceId`), and unknown ids fall back to the default.
- The browser never sees a key or token. Only the broker reads them.

## Speech setup

Keyless (as in the sandbox, where policy sets `disableLocalAuth`): a Speech resource with a custom domain, the role *Cognitive Services Speech User* for the Azure CLI account in `azureConfigDir`, and in `%LOCALAPPDATA%\wandtafel-host\platform.json`:

```json
{ "speechEndpoint": "https://vdpoc-speech-jnaokjw4.cognitiveservices.azure.com", "azureConfigDir": "C:\\Users\\<you>\\AppData\\Local\\videodemo-poc\\azcfg" }
```

The server asks that CLI profile for a token (`az account get-access-token`) and renews it before it expires. Where keys are allowed instead: `az cognitiveservices account keys list ... --query key1 -o tsv | node scripts/set-speech.js <region>`.

## Security in this prototype

- Portal and app run on different host names, so they keep separate cookies. App session cookies are `HttpOnly; SameSite=Strict`.
- Every API call checks the `Host` header (against DNS rebinding). Changing calls also need the `x-wt` header, which forces a CORS preflight that is never answered, and a matching `Origin`. Cross-site reads are refused.
- The app page has a strict CSP: scripts only from the origin plus the hashes of its inline scripts, `connect-src 'self'` and `frame-ancestors 'none'`. Images in `/_blob/` are served with `sandbox`, and uploads must really be PNG, JPEG, WebP or GIF.
- Only an allow-list of the fork's files is served (`index.html`, `styles.css`, `src/*.js`, `vendor/**`).
- Foundry endpoints must be `https://*.openai.azure.com`, `*.services.ai.azure.com` or `*.cognitiveservices.azure.com`.
- Each user can run at most 4 model calls at once. "Delete my data" removes the user's documents, images, keys and sessions.

## Tests

```powershell
npm test                                    # unit and HTTP tests with fake providers
node scripts/conformance.js                 # live check of the provider connected in the portal
node scripts/conformance.js --provider github --skip-lesson
```

`tests/db-contract.test.js` runs the same operations against Wandtafel's own fake of Claude's db (`..\wandtafel\tests\fakes.js`) and against the runtime, and expects identical results.

The conformance script checks, against the real provider: the credential, a JSON-only answer, cumulative streaming, truncation, image input, refusal of a wrong credential, and a whole lesson generated by Wandtafel's own `generateQuick`.

## Not yet done

- Entra sign-in, Key Vault, Cosmos DB and AKS (step 2).
- Research queue on the job engine, with a search provider (step 3). Needs `mcp` / `fire_trigger` replaced in the fork.
- Azure AI Speech for `dictation` (voice input).
- GitHub App tokens (`ghu_`) expire after 8 hours; refresh is not implemented, use an OAuth App (`gho_`) or a fine-grained token.
