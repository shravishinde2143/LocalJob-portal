"""6-digit login codes sent to the user's phone.

With Twilio set up (see sms_service.py), Twilio makes, texts and checks the code.
Without it (test mode), we make the code ourselves and print it in the backend terminal.
Either way, our own table keeps the resend wait, expiry and wrong-attempt count.
"""
import hashlib
import hmac
import re
import secrets
from datetime import datetime, timedelta, timezone

from fastapi import HTTPException
from sqlalchemy.orm import Session

import sms_service
from models import PhoneOTP

OTP_VALID_MINUTES = 10
RESEND_COOLDOWN_SECONDS = 30
MAX_ATTEMPTS = 5
CODE_PATTERN = re.compile(r"^\d{6}$")


def _now():
    # SQLite stores datetimes without a timezone, so keep everything in naive UTC
    return datetime.now(timezone.utc).replace(tzinfo=None)


def _hash(phone: str, code: str) -> str:
    return hashlib.sha256(f"{phone}:{code}".encode()).hexdigest()


def _find(db: Session, phone: str, role: str, purpose: str):
    return (
        db.query(PhoneOTP)
        .filter(PhoneOTP.phone == phone, PhoneOTP.role == role, PhoneOTP.purpose == purpose)
        .first()
    )


def _show_test_code(phone: str, code: str, purpose: str):
    """Test mode only (no Twilio keys): the code goes to the backend terminal."""
    print(
        "\n" + "=" * 50 +
        f"\n  [TEST MODE] OTP for {phone}: {code}" +
        f"\n  (purpose: {purpose}, valid for {OTP_VALID_MINUTES} minutes)" +
        "\n  Add Twilio keys to backend/.env to send it by SMS instead." +
        "\n" + "=" * 50 + "\n",
        flush=True,
    )


def create_otp(db: Session, phone: str, role: str, purpose: str):
    """Sends a new code to phone (replacing any older one)."""
    existing = _find(db, phone, role, purpose)
    if existing:
        wait = RESEND_COOLDOWN_SECONDS - (_now() - existing.created_at).total_seconds()
        if wait > 0:
            raise HTTPException(status_code=429, detail=f"Please wait {int(wait) + 1} seconds before requesting a new code.")
        db.delete(existing)

    if sms_service.sms_configured():
        try:
            sms_service.start_verification(phone)
        except sms_service.SmsError as err:
            print(f"[SMS] could not send a code to {phone}: {err}", flush=True)
            if err.too_many:
                raise HTTPException(status_code=429, detail="Too many codes sent to this number. Please try again later.")
            raise HTTPException(status_code=502, detail="Could not send the SMS right now. Please try again in a minute.")
        code_hash = None  # Twilio keeps the code
    else:
        code = f"{secrets.randbelow(1_000_000):06d}"
        _show_test_code(phone, code, purpose)
        code_hash = _hash(phone, code)

    db.add(PhoneOTP(
        phone=phone,
        role=role,
        purpose=purpose,
        code_hash=code_hash,
        created_at=_now(),
        expires_at=_now() + timedelta(minutes=OTP_VALID_MINUTES),
    ))
    db.commit()


def _code_matches(otp: PhoneOTP, phone: str, code: str) -> bool:
    if not CODE_PATTERN.match(code):
        return False
    if otp.code_hash is not None:
        return hmac.compare_digest(otp.code_hash, _hash(phone, code))
    try:
        return sms_service.check_verification(phone, code)
    except sms_service.SmsError as err:
        print(f"[SMS] could not check the code for {phone}: {err}", flush=True)
        raise HTTPException(status_code=502, detail="Could not check the code right now. Please try again in a minute.")


def verify_otp(db: Session, phone: str, role: str, purpose: str, code: str):
    """Raises HTTPException if the code is wrong; deletes it once used."""
    otp = _find(db, phone, role, purpose)
    if not otp:
        raise HTTPException(status_code=400, detail="No code found for this phone number. Please request a new code.")

    if otp.expires_at < _now():
        db.delete(otp)
        db.commit()
        raise HTTPException(status_code=400, detail="This code has expired. Please request a new code.")

    if not _code_matches(otp, phone, code.strip()):
        otp.attempts += 1
        if otp.attempts >= MAX_ATTEMPTS:
            db.delete(otp)
            db.commit()
            raise HTTPException(status_code=400, detail="Too many wrong attempts. Please request a new code.")
        db.commit()
        left = MAX_ATTEMPTS - otp.attempts
        raise HTTPException(status_code=400, detail=f"Wrong code. {left} {'attempt' if left == 1 else 'attempts'} left.")

    db.delete(otp)
    db.commit()
