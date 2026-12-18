# Deployment configuration

NUMI can serve its frontend and FastAPI backend from separate hosts. Configure these environment variables in the hosting providers; do not put secrets in the frontend environment.

## Frontend (Vercel)

Set `VITE_API_BASE_URL` to the backend's origin, including the scheme and host but no path, for example:

```text
VITE_API_BASE_URL=https://your-backend.example
```

Vite embeds this value during the production build, so set it before building or redeploy after changing it. Leave it unset for local development; requests remain relative (`/api/...`) and Vite's existing proxy forwards them to `http://localhost:8000`.

## Backend (Render)

Set `CORS_ORIGINS` to the comma-separated frontend origins allowed to call the backend. Use origins only (scheme, hostname and optional port), without paths or trailing slashes:

```text
CORS_ORIGINS=https://your-frontend.example,https://www.your-frontend.example
```

Whitespace around entries is ignored, and empty entries are discarded. If `CORS_ORIGINS` is unset, the backend allows the existing local Vite origin `http://localhost:5173`. If it is explicitly empty or contains only whitespace/commas, no cross-origin browser origins are allowed. CORS credentials are disabled; NUMI's API does not use cookie-based authentication.

No production hostnames are built into the application. Replace the example origins with the actual hostnames assigned by Vercel and Render.
