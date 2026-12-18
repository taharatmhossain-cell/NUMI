# NUMI

NUMI is a visual mathematics learning prototype for exploring number relationships and addition strategies. It is an educational support tool, not a diagnostic or clinical instrument. It does not diagnose dyscalculia or make claims about a learner's health or ability.

## Learning approach

NUMI aims to build number sense through visual math representations. The implemented make-ten activity uses counters and a ten-frame, then reveals verified symbolic steps after the learner checks a group arrangement. This follows a concrete-to-representational-to-abstract progression for that activity; it is not yet a complete NumberSense or VisualMath curriculum.

## Implemented

- Interactive make-ten practice using **8 + 5**, including counter movement, undo, reset, validation, and progressively informative tutor hints.
- Backend-provided learning steps, revealed progressively after correct group validation, and a backend explanation shown on explicit request.
- Transfer activity using **9 + 4**, unlocked after successful 8 + 5 completion, with counter movement, hints, validation, answer checking, and retry after service errors.
- Deterministic backend decomposition and validation. The frontend does not decide mathematical correctness.
- Keyboard-operable activity controls and accessible status announcements.

The demo tutor uses deterministic backend responses and does not require an AI provider key.

## Planned or deferred

- Additional learning modules beyond the current make-ten activity and its 9 + 4 transfer problem.
- Persistent progress tracking, recommendations, a number line, audio, and a check-in screen are deferred; a complete mathematics curriculum is not implemented.
- Integration with an external AI tutor.

## Unverified

- Public hosting and production deployment. No public deployment is claimed by this repository.
- Screen-reader behavior and formal accessibility conformance have not been fully verified.

## Technology

- Frontend: React, TypeScript, Vite, and Tailwind CSS.
- Backend: Python 3.12+, FastAPI, and Pydantic.
- Frontend tests: Vitest and Testing Library.
- Backend tests: pytest.

## Project structure

```text
backend/app/       FastAPI routes, schemas, maths engine, tutor service, configuration
backend/tests/     Backend API and maths tests
docs/              Product, architecture, implementation, design, and deployment documents
frontend/src/      React application, activity state machine, API client, styles, and tests
frontend/          Vite configuration, package manifest, and lockfile
```

## Local setup (Windows PowerShell)

Use two terminals from the project root. Python 3.12+ and Node.js 20.19+ (or 22.12+) are required.

### Terminal 1: backend

```powershell
cd backend
py -3.12 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements-dev.txt
python -m uvicorn app.main:app --reload --port 8000
```

The backend health endpoint is `http://localhost:8000/health`; the interactive API documentation is at `http://localhost:8000/docs`.

### Terminal 2: frontend

```powershell
cd frontend
npm ci
npm run dev
```

Open the local URL printed by Vite, usually `http://localhost:5173`. In local development, Vite proxies `/api` and `/health` requests to `http://localhost:8000`.

## Tests and production build

Run the backend checks from `backend` with the virtual environment active:

```powershell
python -m pytest -p no:cacheprovider
```

Run the frontend checks from `frontend`:

```powershell
npm ci
npm run typecheck
npm test
npm run build
```

## Vercel and Render configuration

The application is not deployed by these instructions. For separate hosting, configure:

- **Vercel frontend build:** `VITE_API_BASE_URL` set to the Render backend origin (scheme and host only, no path), for example `https://<your-render-service-domain>`.
- **Render backend:** `CORS_ORIGINS` set to the allowed frontend origins, comma-separated, for example `https://<your-vercel-domain>`.

Set `VITE_API_BASE_URL` before the Vercel production build; Vite embeds it at build time. If it is unset, local frontend requests stay relative and use the Vite proxy. If `CORS_ORIGINS` is unset, the backend allows the local Vite origin `http://localhost:5173`. An explicitly empty value allows no cross-origin browser origins. Use the actual hostnames assigned by the providers; none are hardcoded here. See [Deployment configuration](docs/DEPLOYMENT_CONFIGURATION.md) for details.
