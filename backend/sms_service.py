"""Sends login codes by SMS with Twilio Verify.

Twilio makes the 6-digit code, sends it to the phone and checks it, so the code never
passes through our server. Twilio also handles India's SMS rules (DLT registration).

Needs in backend/.env (see .env.example):
  TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_VERIFY_SERVICE_SID
Without them, otp.py falls back to test mode and prints codes in the backend terminal.
"""
import os

import httpx

import config  # noqa: F401  (loads backend/.env)

VERIFY_URL = "https://verify.twilio.com/v2/Services/{sid}/{action}"
TIMEOUT_SECONDS = 15


class SmsError(Exception):
    """Twilio could not be reached or refused the request."""

    def __init__(self, message: str, too_many: bool = False):
        super().__init__(message)
        self.too_many = too_many  # Twilio's own limit of codes per number was reached


def _setting(name: str) -> str:
    value = os.getenv(name, "").strip()
    # The placeholders from .env.example count as "not set"
    return "" if "xxxx" in value or value.startswith("your_") else value


def _settings():
    return (
        _setting("TWILIO_ACCOUNT_SID"),
        _setting("TWILIO_AUTH_TOKEN"),
        _setting("TWILIO_VERIFY_SERVICE_SID"),
    )


def sms_configured() -> bool:
    return all(_settings())


def _post(action: str, data: dict) -> httpx.Response:
    account_sid, auth_token, service_sid = _settings()
    try:
        return httpx.post(
            VERIFY_URL.format(sid=service_sid, action=action),
            data=data,
            auth=(account_sid, auth_token),
            timeout=TIMEOUT_SECONDS,
        )
    except httpx.HTTPError as err:
        raise SmsError(f"Twilio could not be reached: {err!r}") from err


def start_verification(phone: str):
    """Asks Twilio to text a new code to phone (+91XXXXXXXXXX). Raises SmsError."""
    response = _post("Verifications", {"To": phone, "Channel": "sms"})
    if response.status_code == 429:
        raise SmsError("Twilio: too many codes for this number", too_many=True)
    if response.status_code >= 400:
        # e.g. a trial account texting a number that isn't verified in the Twilio console
        raise SmsError(f"Twilio refused to send ({response.status_code}): {response.text[:300]}")


def check_verification(phone: str, code: str) -> bool:
    """True if code is the one Twilio sent to phone. Raises SmsError if Twilio fails."""
    response = _post("VerificationCheck", {"To": phone, "Code": code})
    # 404: Twilio has no pending code for this number (expired, used or too many tries)
    if response.status_code == 404:
        return False
    if response.status_code >= 400:
        raise SmsError(f"Twilio could not check the code ({response.status_code}): {response.text[:300]}")
    return response.json().get("status") == "approved"
