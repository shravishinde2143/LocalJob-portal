import re

from fastapi import HTTPException

AADHAAR_PATTERN = re.compile(r"^[2-9][0-9]{11}$")
# Indian mobile numbers: 10 digits starting with 6, 7, 8 or 9
MOBILE_PATTERN = re.compile(r"^[6-9][0-9]{9}$")

# Verhoeff checksum tables (used by UIDAI for the last Aadhaar digit)
_VERHOEFF_D = [
    [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
    [1, 2, 3, 4, 0, 6, 7, 8, 9, 5],
    [2, 3, 4, 0, 1, 7, 8, 9, 5, 6],
    [3, 4, 0, 1, 2, 8, 9, 5, 6, 7],
    [4, 0, 1, 2, 3, 9, 5, 6, 7, 8],
    [5, 9, 8, 7, 6, 0, 4, 3, 2, 1],
    [6, 5, 9, 8, 7, 1, 0, 4, 3, 2],
    [7, 6, 5, 9, 8, 2, 1, 0, 4, 3],
    [8, 7, 6, 5, 9, 3, 2, 1, 0, 4],
    [9, 8, 7, 6, 5, 4, 3, 2, 1, 0],
]
_VERHOEFF_P = [
    [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
    [1, 5, 7, 6, 2, 8, 3, 0, 9, 4],
    [5, 8, 0, 3, 7, 9, 6, 1, 4, 2],
    [8, 9, 1, 6, 0, 4, 3, 5, 2, 7],
    [9, 4, 5, 3, 1, 2, 6, 8, 7, 0],
    [4, 2, 8, 6, 5, 7, 3, 9, 0, 1],
    [2, 7, 9, 3, 8, 0, 6, 4, 1, 5],
    [7, 0, 4, 6, 9, 1, 3, 2, 5, 8],
]


def _verhoeff_valid(number: str) -> bool:
    check = 0
    for i, digit in enumerate(reversed(number)):
        check = _VERHOEFF_D[check][_VERHOEFF_P[i % 8][int(digit)]]
    return check == 0


def validate_phone(phone: str) -> str:
    """Indian mobile number in any common form ("98765 43210", "+91-98765-43210",
    "098765 43210") -> "+919876543210", the form saved and sent to Twilio."""
    digits = re.sub(r"\D", "", phone or "")
    if len(digits) == 12 and digits.startswith("91"):
        digits = digits[2:]
    elif len(digits) == 11 and digits.startswith("0"):
        digits = digits[1:]
    if not MOBILE_PATTERN.match(digits):
        raise HTTPException(status_code=400, detail="Please enter a valid 10-digit mobile number.")
    return f"+91{digits}"


def validate_aadhaar(aadhaar: str) -> str:
    aadhaar = aadhaar.replace(" ", "")
    if not AADHAAR_PATTERN.match(aadhaar) or not _verhoeff_valid(aadhaar):
        raise HTTPException(status_code=400, detail="Invalid Aadhaar number. Please check the 12 digits on your Aadhaar card.")
    return aadhaar
