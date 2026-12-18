import pytest
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_cors_origins
from app.main import app


def test_cors_origins_default_to_local_vite(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("CORS_ORIGINS", raising=False)

    assert get_cors_origins() == ["http://localhost:5173"]


def test_cors_origins_accept_one_configured_origin(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("CORS_ORIGINS", "https://frontend.example.test")

    assert get_cors_origins() == ["https://frontend.example.test"]


def test_cors_origins_accept_multiple_origins(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv(
        "CORS_ORIGINS",
        "https://one.example.test,https://two.example.test",
    )

    assert get_cors_origins() == [
        "https://one.example.test",
        "https://two.example.test",
    ]


@pytest.mark.parametrize("configured", [" https://one.example.test , , https://two.example.test ", "   "])
def test_cors_origins_trim_whitespace_and_ignore_empty_entries(
    monkeypatch: pytest.MonkeyPatch,
    configured: str,
) -> None:
    monkeypatch.setenv("CORS_ORIGINS", configured)

    assert get_cors_origins() == (
        ["https://one.example.test", "https://two.example.test"]
        if "one.example.test" in configured
        else []
    )


def test_cors_middleware_does_not_enable_credentials() -> None:
    cors = next(middleware for middleware in app.user_middleware if middleware.cls is CORSMiddleware)

    assert cors.kwargs["allow_credentials"] is False
