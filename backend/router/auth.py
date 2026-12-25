from fastapi import APIRouter, Depends, HTTPException, Form
from sqlalchemy.orm import Session

import sms_service
from database import get_db
from validators import validate_phone
from otp import create_otp, verify_otp
from sessions import ROLE_MODELS, create_session, get_current_session

router = APIRouter(prefix="/auth", tags=["Auth"])


def _check_role(role: str):
    if role not in ROLE_MODELS:
        raise HTTPException(status_code=400, detail="Role must be 'worker' or 'shopkeeper'")
    return ROLE_MODELS[role]


@router.post("/send-otp")
def send_otp(
    phone: str = Form(...),
    role: str = Form(...),
    purpose: str = Form(...),
    db: Session = Depends(get_db)
):
    model = _check_role(role)
    if purpose not in ("register", "login"):
        raise HTTPException(status_code=400, detail="Purpose must be 'register' or 'login'")
    phone = validate_phone(phone)

    user = db.query(model).filter(model.phone == phone).first()
    if purpose == "register" and user:
        raise HTTPException(status_code=400, detail="This phone number is already registered. Please login instead.")
    if purpose == "login" and not user:
        raise HTTPException(status_code=404, detail=f"No {role} account found with this phone number. Please register first.")

    create_otp(db, phone, role, purpose)

    return {
        "message": f"Verification code sent to {phone}",
        # Tells the website to say "check the backend terminal" while Twilio isn't set up
        "test_mode": not sms_service.sms_configured(),
    }


@router.post("/login")
def login(
    phone: str = Form(...),
    role: str = Form(...),
    otp: str = Form(...),
    db: Session = Depends(get_db)
):
    model = _check_role(role)
    phone = validate_phone(phone)

    user = db.query(model).filter(model.phone == phone).first()
    if not user:
        raise HTTPException(status_code=404, detail=f"No {role} account found with this phone number. Please register first.")

    verify_otp(db, phone, role, "login", otp)

    return {
        "message": "Login successful",
        "user": user.to_dict(),
        "token": create_session(db, role, user.id),
    }


@router.get("/me")
def me(current=Depends(get_current_session)):
    """Who is logged in? The website calls this after a page refresh."""
    session, user = current
    return {"role": session.role, "user": user.to_dict()}


@router.post("/logout")
def logout(current=Depends(get_current_session), db: Session = Depends(get_db)):
    session, _ = current
    db.delete(session)
    db.commit()
    return {"message": "Logged out"}
