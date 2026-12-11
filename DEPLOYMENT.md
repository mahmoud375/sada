# Vercel deployment

Sada deploys as one Vercel FastAPI project rooted at the repository root. The
FastAPI app serves `/api/*`; its low-priority frontend route serves the Vite
build and falls back to `index.html` for browser navigation. Vercel promotes
the built frontend files to its CDN. The local Vite `/api` proxy remains for
development only.

## Project settings

- **Root Directory:** repository root (`.`)
- **Framework:** FastAPI (detected from the root `pyproject.toml`)
- **Python:** 3.12 (`.python-version`)
- **Runtime dependencies:** pinned by the root `uv.lock`; development-only
  dependencies are not selected for the deployment environment.
- **Build:** configured in `[tool.vercel.scripts]` in `pyproject.toml`; it installs
  the frontend lockfile with `npm ci` and runs the existing TypeScript and Vite
  production build.
- **Entrypoint:** `backend.sada.main:app`
- **Routes:** same-origin `/api/*` calls are handled by FastAPI. All other
  requests use the built frontend, including SPA fallback paths.

No CORS allowlist or application secrets are needed for this same-origin
architecture. `frontend/src/api.ts` continues to use the relative `/api` base.

## Audio limits

Rendered clips are returned as mono PCM16 WAV instead of Float32 WAV. The API
includes `X-Sada-PCM-Scale`; the client restores the decoded samples using that
value before playback. This keeps the existing processing result and playback
level while fitting a 30-second clip plus a six-second tail in about 3.46 MB,
below Vercel's 4.5 MB function response limit.

Thirty-second microphone recordings are also sent as PCM16 WAV, which keeps
them below the default 4.5 MB request limit at common 44.1 and 48 kHz capture
rates. To accept larger user-selected WAV uploads or higher-rate recordings,
optionally set `VERCEL_SUPPORT_LARGE_REQUEST_BODY=1` in the
Vercel project's Preview and Production environments. Vercel currently makes
the 20 MiB request limit available in public beta with Fluid Compute and the
Performance (4 GB) memory setting on Pro or Enterprise. The standard deployment
does not depend on that option. The response limit remains 4.5 MB.

## Local pre-deployment checks

From the repository root:

```sh
cd frontend && npm ci && npm run build
cd ../backend && uv run pytest -q
```

The repository does not include a Vercel project link. Connect it through the
Vercel dashboard or Vercel MCP after reviewing this configuration. Set the
project root to the repository root and inspect a Preview deployment before
promoting anything to Production.
