import os
from pathlib import Path
from pydantic import BaseModel, Field

BACKEND_DIR = Path(__file__).resolve().parents[2]
PROJECT_ROOT = BACKEND_DIR.parent
DEFAULT_SQLITE_URL = f"sqlite:///{(BACKEND_DIR / 'terraquant_dev.db').as_posix()}"


def _load_dotenv_file(env_path: Path) -> None:
    """Minimal zero-dependency .env loader (never overwrites existing OS env vars)."""
    if not env_path.exists():
        return
    for raw_line in env_path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, val = line.split("=", 1)
        key = key.strip()
        val = val.strip().strip('"').strip("'")
        if key and key not in os.environ:
            os.environ[key] = val


_load_dotenv_file(BACKEND_DIR / ".env")


class Settings(BaseModel):
    app_name: str = Field(default="TERRAQUANT AI API")
    app_version: str = Field(default="0.2.0")
    environment: str = Field(
        default_factory=lambda: os.getenv("ENVIRONMENT", "development")
    )
    database_url: str = Field(
        default_factory=lambda: os.getenv("DATABASE_URL", DEFAULT_SQLITE_URL)
    )
    cors_origins: list[str] = Field(
        default_factory=lambda: [
            origin.strip()
            for origin in os.getenv(
                "CORS_ORIGINS",
                "http://localhost:5173,http://127.0.0.1:5173",
            ).split(",")
            if origin.strip()
        ]
    )
    google_client_id: str = Field(
        default_factory=lambda: os.getenv("GOOGLE_CLIENT_ID", "").strip()
    )
    google_client_secret: str = Field(
        default_factory=lambda: os.getenv("GOOGLE_CLIENT_SECRET", "").strip()
    )
    microsoft_client_id: str = Field(
        default_factory=lambda: os.getenv("MICROSOFT_CLIENT_ID", "").strip()
    )
    microsoft_client_secret: str = Field(
        default_factory=lambda: os.getenv("MICROSOFT_CLIENT_SECRET", "").strip()
    )
    microsoft_tenant_id: str = Field(
        default_factory=lambda: os.getenv("MICROSOFT_TENANT_ID", "common").strip() or "common"
    )
    oauth_redirect_uri: str = Field(
        default_factory=lambda: os.getenv("OAUTH_REDIRECT_URI", "http://localhost:5173/login").strip()
    )
    session_secret: str = Field(
        default_factory=lambda: os.getenv("SESSION_SECRET", "").strip()
    )
    auth_backend_mode: str = Field(default="oauth2_authorization_code")

    @property
    def google_oauth_configured(self) -> bool:
        return bool(self.google_client_id and self.google_client_secret)

    @property
    def microsoft_oauth_configured(self) -> bool:
        return bool(self.microsoft_client_id and self.microsoft_client_secret)


settings = Settings()
