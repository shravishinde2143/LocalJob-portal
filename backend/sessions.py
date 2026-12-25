import hashlib
import secrets
from datetime import timedelta

from fastapi import Depends, HTTPException
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.orm import Session

from database import get_db
from models import Worker, Shopkeeper, UserSession
from otp import _now

SESSION_DAYS = 30
ROLE_MODELS = {"worker": Worker, "shopkeeper": Shopkeeper}

bearer = HTTPBearer(auto_error=False)


def _hash(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def create_session(db: Session, role: str, user_id: int) -> str:
    """Logs the user in and returns the token the browser should keep."""
    # Tidy up sessions that have run out
    db.query(UserSession).filter(UserSession.expires_at < _now()).delete()

    token = secrets.token_urlsafe(32)
    db.add(UserSession(
        token_hash=_hash(token),
        role=role,
        user_id=user_id,
        created_at=_now(),
        expires_at=_now() + timedelta(days=SESSION_DAYS),
    ))
    db.commit()
    return token


def get_current_session(
    credentials: HTTPAuthorizationCredentials = Depends(bearer),
    db: Session = Depends(get_db)
):
    """Use as a dependency on routes that need a logged-in user.
    Returns (session, user); raises 401 if not logged in."""
    if not credentials:
        raise HTTPException(status_code=401, detail="Please login to continue.")

    session = db.query(UserSession).filter(UserSession.token_hash == _hash(credentials.credentials)).first()
    if not session or session.expires_at < _now():
        raise HTTPException(status_code=401, detail="Your session has expired. Please login again.")

    model = ROLE_MODELS[session.role]
    user = db.query(model).filter(model.id == session.user_id).first()
    if not user:
        raise HTTPException(status_code=401, detail="Account not found. Please login again.")

    return session, user


def get_optional_session(
    credentials: HTTPAuthorizationCredentials = Depends(bearer),
    db: Session = Depends(get_db)
):
    """Like get_current_session, but returns (None, None) for visitors who aren't logged in."""
    try:
        return get_current_session(credentials, db)
    except HTTPException:
        return None, None


def require_worker(current=Depends(get_current_session)):
    """Dependency for worker-only routes. Returns the Worker."""
    session, user = current
    if session.role != "worker":
        raise HTTPException(status_code=403, detail="Only workers can do this.")
    return user


def require_shopkeeper(current=Depends(get_current_session)):
    """Dependency for shopkeeper-only routes. Returns the Shopkeeper."""
    session, user = current
    if session.role != "shopkeeper":
        raise HTTPException(status_code=403, detail="Only shopkeepers can do this.")
    return user
