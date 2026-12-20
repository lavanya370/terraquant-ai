"""OAuth 2.0 Authorization Code flow with signed HttpOnly session cookies.

Security principles:
- Never fakes authentication or bypasses provider verification.
- Never exposes GOOGLE_CLIENT_SECRET or MICROSOFT_CLIENT_SECRET to the browser.
- Only the intentionally public OAuth Client ID is returned by GET /api/auth/config
  so frontend and backend stay in sync with zero duplicate-config mismatch.
- Issues an HMAC-SHA256 signed HttpOnly SameSite=Lax cookie upon verified login.
"""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
import secrets
import time
import urllib.error
import urllib.parse
import urllib.request

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.core.config import settings
from app.db.database import get_db
from app.db.models import UserAccount

router = APIRouter(prefix="/auth", tags=["Authentication"])

SESSION_COOKIE_NAME = "tq_session"
SESSION_TTL_SECONDS = 60 * 60 * 24 * 7  # 7 days

# Ephemeral process fallback only when SESSION_SECRET is unset in dev
_RUNTIME_SECRET = secrets.token_urlsafe(32)


def _signing_key() -> bytes:
    secret = settings.session_secret or _RUNTIME_SECRET
    return secret.encode("utf-8")


def _sign_session(user: dict) -> str:
    payload = {
        "user": user,
        "iat": int(time.time()),
        "exp": int(time.time()) + SESSION_TTL_SECONDS,
    }
    raw = json.dumps(payload, separators=(",", ":"), sort_keys=True).encode("utf-8")
    b64 = base64.urlsafe_b64encode(raw).rstrip(b"=").decode("ascii")
    sig = hmac.new(_signing_key(), b64.encode("ascii"), hashlib.sha256).hexdigest()
    return f"{b64}.{sig}"


def _verify_session(token: str | None) -> dict | None:
    if not token or "." not in token:
        return None
    b64, sig = token.rsplit(".", 1)
    expected = hmac.new(_signing_key(), b64.encode("ascii"), hashlib.sha256).hexdigest()
    if not hmac.compare_digest(sig, expected):
        return None
    pad = "=" * (-len(b64) % 4)
    try:
        payload = json.loads(base64.urlsafe_b64decode((b64 + pad).encode("ascii")).decode("utf-8"))
    except Exception:
        return None
    if int(payload.get("exp", 0)) < int(time.time()):
        return None
    user = payload.get("user")
    return user if isinstance(user, dict) and user.get("email") else None


def _set_session_cookie(response: Response, user: dict) -> None:
    token = _sign_session(user)
    response.set_cookie(
        key=SESSION_COOKIE_NAME,
        value=token,
        max_age=SESSION_TTL_SECONDS,
        httponly=True,
        samesite="lax",
        secure=(settings.environment.lower() == "production"),
        path="/",
    )


class OAuthStateRequest(BaseModel):
    provider: str = Field(..., pattern="^(google|microsoft)$")
    redirect_uri: str = Field(..., min_length=8)


class OAuthExchangeRequest(BaseModel):
    code: str = Field(..., min_length=4)
    redirect_uri: str = Field(..., min_length=8)
    state: str = Field(..., min_length=16)


class EmailRegisterRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    email: str = Field(..., min_length=5, max_length=200)
    password: str = Field(..., min_length=8, max_length=128)


class EmailLoginRequest(BaseModel):
    email: str = Field(..., min_length=5, max_length=200)
    password: str = Field(..., min_length=1, max_length=128)


def _hash_password(password: str) -> str:
    salt = secrets.token_hex(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 200_000)
    return f"pbkdf2_sha256$200000${salt}${dk.hex()}"


def _verify_password(password: str, stored_hash: str) -> bool:
    try:
        alg, iters_s, salt, hex_digest = stored_hash.split("$", 3)
        if alg != "pbkdf2_sha256":
            return False
        dk = hashlib.pbkdf2_hmac(
            "sha256", password.encode("utf-8"), salt.encode("utf-8"), int(iters_s)
        )
        return hmac.compare_digest(dk.hex(), hex_digest)
    except Exception:
        return False


OAUTH_STATE_TTL_SECONDS = 600  # 10 minutes


def _sign_oauth_state(provider: str, redirect_uri: str) -> str:
    payload = {
        "n": secrets.token_urlsafe(18),
        "p": provider,
        "r": redirect_uri,
        "exp": int(time.time()) + OAUTH_STATE_TTL_SECONDS,
    }
    raw = json.dumps(payload, separators=(",", ":"), sort_keys=True).encode("utf-8")
    b64 = base64.urlsafe_b64encode(raw).rstrip(b"=").decode("ascii")
    sig = hmac.new(_signing_key(), f"oauth_state:{b64}".encode("ascii"), hashlib.sha256).hexdigest()
    return f"{b64}.{sig}"


def _verify_oauth_state(token: str, expected_provider: str, expected_redirect_uri: str) -> bool:
    if not token or "." not in token:
        return False
    b64, sig = token.rsplit(".", 1)
    expected_sig = hmac.new(
        _signing_key(), f"oauth_state:{b64}".encode("ascii"), hashlib.sha256
    ).hexdigest()
    if not hmac.compare_digest(sig, expected_sig):
        return False
    pad = "=" * (-len(b64) % 4)
    try:
        payload = json.loads(base64.urlsafe_b64decode((b64 + pad).encode("ascii")).decode("utf-8"))
    except Exception:
        return False
    if int(payload.get("exp", 0)) < int(time.time()):
        return False
    if payload.get("p") != expected_provider:
        return False
    if payload.get("r") != expected_redirect_uri:
        return False
    return True


def _is_allowed_redirect_uri(uri: str) -> bool:
    if uri == settings.oauth_redirect_uri:
        return True
    allowed = {f"{origin.rstrip('/')}/login" for origin in settings.cors_origins}
    return uri in allowed


def _post_form(url: str, data: dict[str, str]) -> dict:
    encoded = urllib.parse.urlencode(data).encode("utf-8")
    req = urllib.request.Request(
        url,
        data=encoded,
        headers={"Content-Type": "application/x-www-form-urlencoded"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=12) as resp:
            return json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        body = exc.read().decode("utf-8", errors="ignore")
        raise HTTPException(
            status_code=401,
            detail=f"OAuth token exchange rejected by provider (HTTP {exc.code}). {body[:200]}",
        ) from exc
    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Could not contact OAuth provider token endpoint: {exc}",
        ) from exc


def _get_json(url: str, bearer_token: str) -> dict:
    req = urllib.request.Request(
        url,
        headers={"Authorization": f"Bearer {bearer_token}"},
        method="GET",
    )
    try:
        with urllib.request.urlopen(req, timeout=12) as resp:
            return json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        raise HTTPException(
            status_code=401,
            detail=f"Could not verify user profile with provider (HTTP {exc.code}).",
        ) from exc


@router.get("/config", summary="Public OAuth configuration status (never exposes secrets)")
async def auth_config() -> dict:
    missing_google = []
    if not settings.google_client_id:
        missing_google.append("GOOGLE_CLIENT_ID")
    if not settings.google_client_secret:
        missing_google.append("GOOGLE_CLIENT_SECRET")

    return {
        "architecture": "OAuth 2.0 Authorization Code flow with HttpOnly signed session cookie (no Firebase SDK installed)",
        "google": {
            "configured": settings.google_oauth_configured,
            # Public OAuth client ID only (never secrets)
            "clientId": settings.google_client_id if settings.google_oauth_configured else "",
            "clientIdPresent": bool(settings.google_client_id),
            "clientSecretPresent": bool(settings.google_client_secret),
            "missingBackendEnv": missing_google,
            "envFile": "TERRAQUANT_AI/backend/.env",
            "authorizedRedirectUri": settings.oauth_redirect_uri,
        },
        "microsoft": {
            "configured": settings.microsoft_oauth_configured,
            "clientId": settings.microsoft_client_id if settings.microsoft_oauth_configured else "",
            "tenantId": settings.microsoft_tenant_id,
            "clientIdPresent": bool(settings.microsoft_client_id),
            "clientSecretPresent": bool(settings.microsoft_client_secret),
            "envFile": "TERRAQUANT_AI/backend/.env",
        },
        "email": {
            "configured": True,
            "registrationEnabled": True,
        },
    }


@router.get("/me", summary="Verify active signed session cookie and return authenticated user")
async def auth_me(request: Request) -> dict:
    user = _verify_session(request.cookies.get(SESSION_COOKIE_NAME))
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated.")
    return {"authenticated": True, "user": user}


@router.post("/logout", summary="Clear authenticated session cookie")
async def auth_logout(response: Response) -> dict:
    response.delete_cookie(key=SESSION_COOKIE_NAME, path="/")
    return {"authenticated": False, "loggedOut": True}


@router.post("/register", summary="Register a new email/password account and start session")
async def auth_register(
    payload: EmailRegisterRequest,
    response: Response,
    db: Session = Depends(get_db),
) -> dict:
    email_norm = payload.email.strip().lower()
    if "@" not in email_norm or "." not in email_norm.split("@", 1)[-1]:
        raise HTTPException(status_code=400, detail="Enter a valid email address.")

    existing = db.query(UserAccount).filter(UserAccount.email == email_norm).first()
    if existing:
        raise HTTPException(
            status_code=409,
            detail="An account with this email already exists. Please sign in instead.",
        )

    account = UserAccount(
        name=payload.name.strip(),
        email=email_norm,
        password_hash=_hash_password(payload.password),
        provider="email",
    )
    db.add(account)
    db.commit()
    db.refresh(account)

    user = {
        "id": f"email-{account.id}",
        "name": account.name,
        "email": account.email,
        "emailVerified": False,
        "picture": None,
        "provider": "email",
    }
    _set_session_cookie(response, user)
    return {"authenticated": True, "provider": "email", "user": user}


@router.post("/login", summary="Authenticate email/password against backend user database")
async def auth_login(
    payload: EmailLoginRequest,
    response: Response,
    db: Session = Depends(get_db),
) -> dict:
    email_norm = payload.email.strip().lower()
    account = db.query(UserAccount).filter(UserAccount.email == email_norm).first()
    if not account or not _verify_password(payload.password, account.password_hash):
        raise HTTPException(
            status_code=401,
            detail="Invalid email address or password.",
        )

    user = {
        "id": f"email-{account.id}",
        "name": account.name,
        "email": account.email,
        "emailVerified": False,
        "picture": None,
        "provider": "email",
    }
    _set_session_cookie(response, user)
    return {"authenticated": True, "provider": "email", "user": user}


@router.post("/oauth/state", summary="Mint HMAC-signed CSRF state token for OAuth 2.0 flow")
async def create_oauth_state(payload: OAuthStateRequest) -> dict:
    if not _is_allowed_redirect_uri(payload.redirect_uri):
        raise HTTPException(
            status_code=400,
            detail=f"Redirect URI '{payload.redirect_uri}' is not in allowed origins.",
        )
    if payload.provider == "google" and not settings.google_oauth_configured:
        raise HTTPException(
            status_code=503,
            detail="Google OAuth credentials are missing in TERRAQUANT_AI/backend/.env.",
        )
    if payload.provider == "microsoft" and not settings.microsoft_oauth_configured:
        raise HTTPException(
            status_code=503,
            detail="Microsoft OAuth credentials are missing in TERRAQUANT_AI/backend/.env.",
        )
    state_token = _sign_oauth_state(payload.provider, payload.redirect_uri)
    client_id = (
        settings.google_client_id if payload.provider == "google" else settings.microsoft_client_id
    )
    return {
        "state": state_token,
        "provider": payload.provider,
        "redirectUri": payload.redirect_uri,
        "clientId": client_id,
        "expiresInSeconds": OAUTH_STATE_TTL_SECONDS,
    }


@router.post("/oauth/google", summary="Exchange Google OAuth 2.0 code for verified profile & session cookie")
async def google_oauth_exchange(payload: OAuthExchangeRequest, response: Response) -> dict:
    if not settings.google_oauth_configured:
        raise HTTPException(
            status_code=503,
            detail=(
                "Google OAuth credentials are missing in TERRAQUANT_AI/backend/.env. "
                "Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET and restart FastAPI."
            ),
        )
    if not _is_allowed_redirect_uri(payload.redirect_uri):
        raise HTTPException(
            status_code=400,
            detail="OAuth redirect URI is not allowed.",
        )
    if not _verify_oauth_state(payload.state, "google", payload.redirect_uri):
        raise HTTPException(
            status_code=400,
            detail="Invalid or expired OAuth CSRF state token. Please click Continue with Google again.",
        )

    token_res = _post_form(
        "https://oauth2.googleapis.com/token",
        {
            "code": payload.code,
            "client_id": settings.google_client_id,
            "client_secret": settings.google_client_secret,
            "redirect_uri": payload.redirect_uri,
            "grant_type": "authorization_code",
        },
    )
    access_token = token_res.get("access_token")
    if not access_token:
        raise HTTPException(status_code=401, detail="Google did not return an access token.")

    profile = _get_json("https://openidconnect.googleapis.com/v1/userinfo", access_token)
    if not profile.get("email"):
        raise HTTPException(status_code=401, detail="Google profile did not include an email address.")

    user = {
        "id": profile.get("sub"),
        "name": profile.get("name") or profile.get("email"),
        "email": profile.get("email"),
        "emailVerified": bool(profile.get("email_verified", False)),
        "picture": profile.get("picture"),
        "provider": "google",
    }
    _set_session_cookie(response, user)
    return {"authenticated": True, "provider": "google", "user": user}


@router.post("/oauth/microsoft", summary="Exchange Microsoft OAuth 2.0 code for verified profile & session cookie")
async def microsoft_oauth_exchange(payload: OAuthExchangeRequest, response: Response) -> dict:
    if not settings.microsoft_oauth_configured:
        raise HTTPException(
            status_code=503,
            detail=(
                "Microsoft OAuth credentials are missing in TERRAQUANT_AI/backend/.env. "
                "Set MICROSOFT_CLIENT_ID and MICROSOFT_CLIENT_SECRET and restart FastAPI."
            ),
        )
    if not _is_allowed_redirect_uri(payload.redirect_uri):
        raise HTTPException(
            status_code=400,
            detail="OAuth redirect URI is not allowed.",
        )
    if not _verify_oauth_state(payload.state, "microsoft", payload.redirect_uri):
        raise HTTPException(
            status_code=400,
            detail="Invalid or expired OAuth CSRF state token. Please click Continue with Microsoft again.",
        )

    token_res = _post_form(
        f"https://login.microsoftonline.com/{urllib.parse.quote(settings.microsoft_tenant_id)}/oauth2/v2.0/token",
        {
            "code": payload.code,
            "client_id": settings.microsoft_client_id,
            "client_secret": settings.microsoft_client_secret,
            "redirect_uri": payload.redirect_uri,
            "grant_type": "authorization_code",
            "scope": "openid email profile User.Read",
        },
    )
    access_token = token_res.get("access_token")
    if not access_token:
        raise HTTPException(status_code=401, detail="Microsoft did not return an access token.")

    profile = _get_json("https://graph.microsoft.com/v1.0/me", access_token)
    email = profile.get("mail") or profile.get("userPrincipalName")
    if not email:
        raise HTTPException(status_code=401, detail="Microsoft profile did not include an email address.")

    user = {
        "id": profile.get("id"),
        "name": profile.get("displayName") or email,
        "email": email,
        "emailVerified": True,
        "picture": None,
        "provider": "microsoft",
    }
    _set_session_cookie(response, user)
    return {"authenticated": True, "provider": "microsoft", "user": user}
