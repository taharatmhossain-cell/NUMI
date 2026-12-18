import os


DEFAULT_CORS_ORIGINS = ("http://localhost:5173",)


def get_cors_origins() -> list[str]:
    """Return configured browser origins, defaulting to the local Vite origin."""
    configured_origins = os.getenv("CORS_ORIGINS")
    if configured_origins is None:
        return list(DEFAULT_CORS_ORIGINS)

    return [origin.strip() for origin in configured_origins.split(",") if origin.strip()]
