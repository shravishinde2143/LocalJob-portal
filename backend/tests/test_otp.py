"""Phone codes: sending, checking, limits, and the Twilio Verify connection."""
from datetime import timedelta

import httpx
import pytest
from fastapi import HTTPException

import models
import sms_service
from conftest import SHOP_PHONE, WORKER_PHONE, valid_aadhaar
from otp import _now
from validators import validate_phone


# ---- Phone numbers ----

@pytest.mark.parametrize("typed", ["9876543210", "+91 98765 43210", "+91-98765-43210", "098765 43210", "919876543210"])
def test_common_ways_of_writing_a_number_are_the_same_number(typed):
    assert validate_phone(typed) == "+919876543210"


@pytest.mark.parametrize("typed", ["", "12345", "5876543210", "98765432101", "abcdefghij", "+1 415 555 0100"])
def test_numbers_that_are_not_indian_mobiles_are_refused(typed):
    with pytest.raises(HTTPException) as err:
        validate_phone(typed)
    assert err.value.status_code == 400


def test_send_code_refuses_a_bad_number(api):
    response = api.send_code("12345", "worker", "register")
    assert response.status_code == 400
    assert "10-digit mobile number" in response.json()["detail"]


# ---- Test mode (no Twilio keys) ----

def test_test_mode_says_so_and_keeps_only_a_hash_of_the_code(api, db):
    response = api.send_code("98765 43210", "worker", "register")
    assert response.status_code == 200
    assert response.json()["test_mode"] is True

    code = api.code_for(WORKER_PHONE, "register")
    row = db.query(models.PhoneOTP).one()
    assert row.phone == "+919876543210"
    assert len(row.code_hash) == 64 and row.code_hash != code


def test_a_new_code_cannot_be_sent_straight_away(api):
    assert api.send_code(WORKER_PHONE, "worker", "register").status_code == 200
    response = api.send_code(WORKER_PHONE, "worker", "register")
    assert response.status_code == 429
    assert response.json()["detail"].startswith("Please wait")


def test_a_new_code_replaces_the_old_one(api, db, client):
    api.send_code(WORKER_PHONE, "worker", "register")
    old_code = api.code_for(WORKER_PHONE, "register")
    # Pretend the resend wait is over
    db.query(models.PhoneOTP).update({"created_at": _now() - timedelta(seconds=31)})
    db.commit()
    api.send_code(WORKER_PHONE, "worker", "register")
    new_code = api.code_for(WORKER_PHONE, "register")
    assert db.query(models.PhoneOTP).count() == 1

    if old_code != new_code:  # 1 in a million they're the same
        old = client.post("/workers/register", data={**WORKER_FORM, "otp": old_code})
        assert old.status_code == 400
    new = client.post("/workers/register", data={**WORKER_FORM, "otp": new_code})
    assert new.status_code == 200, new.text


def test_wrong_codes_are_counted_and_the_fifth_one_cancels_the_code(api, client):
    api.register_worker()
    api.send_code(WORKER_PHONE, "worker", "login")
    real = api.code_for(WORKER_PHONE, "login")
    wrong = "000000" if real != "000000" else "111111"

    def attempt(code):
        return client.post("/auth/login", data={"phone": WORKER_PHONE, "role": "worker", "otp": code})

    assert attempt(wrong).json()["detail"] == "Wrong code. 4 attempts left."
    for _ in range(3):
        attempt(wrong)
    assert attempt(wrong).json()["detail"].startswith("Too many wrong attempts")
    # Even the right code no longer works: a new one must be requested
    response = attempt(real)
    assert response.status_code == 400
    assert response.json()["detail"].startswith("No code found")


def test_an_expired_code_does_not_work(api, client, db):
    api.register_worker()
    api.send_code(WORKER_PHONE, "worker", "login")
    db.query(models.PhoneOTP).update({"expires_at": _now() - timedelta(seconds=1)})
    db.commit()
    response = client.post("/auth/login", data={
        "phone": WORKER_PHONE, "role": "worker", "otp": api.code_for(WORKER_PHONE, "login"),
    })
    assert response.status_code == 400
    assert "expired" in response.json()["detail"]


def test_a_code_works_only_once(api, client):
    api.register_worker()
    first = api.login(WORKER_PHONE, "worker")
    assert first.status_code == 200
    again = client.post("/auth/login", data={
        "phone": WORKER_PHONE, "role": "worker", "otp": api.code_for(WORKER_PHONE, "login"),
    })
    assert again.status_code == 400
    assert again.json()["detail"].startswith("No code found")


def test_a_worker_code_cannot_log_in_a_shopkeeper(api, client):
    # The same person can have both accounts with one number
    api.register_worker(phone=SHOP_PHONE)
    api.register_shopkeeper(phone=SHOP_PHONE)
    api.send_code(SHOP_PHONE, "worker", "login")
    response = client.post("/auth/login", data={
        "phone": SHOP_PHONE, "role": "shopkeeper", "otp": api.code_for(SHOP_PHONE, "login"),
    })
    assert response.status_code == 400
    assert response.json()["detail"].startswith("No code found")


def test_register_code_refused_for_a_number_already_registered(api):
    api.register_worker()
    response = api.send_code("+91 98765 43210", "worker", "register")
    assert response.status_code == 400
    assert "already registered" in response.json()["detail"]


def test_login_code_refused_for_an_unknown_number(api):
    response = api.send_code(WORKER_PHONE, "worker", "login")
    assert response.status_code == 404
    assert response.json()["detail"].startswith("No worker account found")


# ---- With Twilio Verify set up ----

class FakeTwilio:
    """Stands in for Twilio: remembers who got a code; '424242' is the right code."""
    RIGHT_CODE = "424242"

    def __init__(self):
        self.sent_to = []
        self.checked = []
        self.send_error = None

    def start(self, phone):
        if self.send_error:
            raise self.send_error
        self.sent_to.append(phone)

    def check(self, phone, code):
        self.checked.append((phone, code))
        return code == self.RIGHT_CODE


@pytest.fixture
def twilio(monkeypatch):
    fake = FakeTwilio()
    monkeypatch.setattr(sms_service, "sms_configured", lambda: True)
    monkeypatch.setattr(sms_service, "start_verification", fake.start)
    monkeypatch.setattr(sms_service, "check_verification", fake.check)
    return fake


def test_with_twilio_the_code_goes_by_sms_and_is_never_printed(api, twilio, sent_codes, db):
    response = api.send_code("98765 43210", "worker", "register")
    assert response.status_code == 200
    assert response.json()["test_mode"] is False
    assert twilio.sent_to == ["+919876543210"]
    assert sent_codes == {}  # nothing printed in the backend
    assert db.query(models.PhoneOTP).one().code_hash is None  # Twilio keeps the code


WORKER_FORM = {
    "full_name": "Ravi Kumar", "age": "24", "experience_years": "2", "phone": WORKER_PHONE,
    "address": "Kothrud, Pune", "skills": "Sales", "work_types": "Full-time",
    "aadhaar": valid_aadhaar(),
}


def test_with_twilio_register_checks_the_code_with_twilio(api, twilio, client):
    api.send_code(WORKER_PHONE, "worker", "register")

    wrong = client.post("/workers/register", data={**WORKER_FORM, "otp": "111111"})
    assert wrong.status_code == 400
    assert wrong.json()["detail"] == "Wrong code. 4 attempts left."

    right = client.post("/workers/register", data={**WORKER_FORM, "otp": FakeTwilio.RIGHT_CODE})
    assert right.status_code == 200, right.text
    assert twilio.checked == [("+919876543210", "111111"), ("+919876543210", "424242")]


def test_with_twilio_a_badly_typed_code_is_not_sent_to_twilio(api, twilio, client):
    api.send_code(WORKER_PHONE, "worker", "register")
    response = client.post("/workers/register", data={**WORKER_FORM, "otp": "12ab"})
    assert response.status_code == 400
    assert twilio.checked == []


def test_when_twilio_fails_the_user_is_told_and_nothing_is_saved(api, twilio, db):
    twilio.send_error = sms_service.SmsError("trial account: number not verified")
    response = api.send_code(WORKER_PHONE, "worker", "register")
    assert response.status_code == 502
    assert response.json()["detail"].startswith("Could not send the SMS")
    assert db.query(models.PhoneOTP).count() == 0


def test_when_twilio_says_too_many_codes_the_user_is_told_to_wait(api, twilio):
    twilio.send_error = sms_service.SmsError("max send attempts", too_many=True)
    response = api.send_code(WORKER_PHONE, "worker", "register")
    assert response.status_code == 429
    assert response.json()["detail"].startswith("Too many codes sent")


# ---- The Twilio Verify calls themselves (no network: httpx is faked) ----

@pytest.fixture
def twilio_keys(monkeypatch):
    monkeypatch.setenv("TWILIO_ACCOUNT_SID", "AC123")
    monkeypatch.setenv("TWILIO_AUTH_TOKEN", "secret-token")
    monkeypatch.setenv("TWILIO_VERIFY_SERVICE_SID", "VA456")


def fake_post(monkeypatch, response: httpx.Response):
    calls = []

    def post(url, data, auth, timeout):
        calls.append({"url": url, "data": data, "auth": auth})
        return response

    monkeypatch.setattr(sms_service.httpx, "post", post)
    return calls


def test_placeholder_keys_from_env_example_mean_not_set_up(monkeypatch):
    monkeypatch.setenv("TWILIO_ACCOUNT_SID", "ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx")
    monkeypatch.setenv("TWILIO_AUTH_TOKEN", "your_auth_token")
    monkeypatch.setenv("TWILIO_VERIFY_SERVICE_SID", "VAxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx")
    assert sms_service.sms_configured() is False


def test_start_verification_asks_twilio_for_an_sms(monkeypatch, twilio_keys):
    assert sms_service.sms_configured() is True
    calls = fake_post(monkeypatch, httpx.Response(201, json={"status": "pending"}))
    sms_service.start_verification("+919876543210")
    assert calls == [{
        "url": "https://verify.twilio.com/v2/Services/VA456/Verifications",
        "data": {"To": "+919876543210", "Channel": "sms"},
        "auth": ("AC123", "secret-token"),
    }]


def test_start_verification_reports_twilio_errors(monkeypatch, twilio_keys):
    fake_post(monkeypatch, httpx.Response(400, json={"message": "unverified number"}))
    with pytest.raises(sms_service.SmsError) as err:
        sms_service.start_verification("+919876543210")
    assert not err.value.too_many

    fake_post(monkeypatch, httpx.Response(429, json={"message": "Max send attempts reached"}))
    with pytest.raises(sms_service.SmsError) as err:
        sms_service.start_verification("+919876543210")
    assert err.value.too_many


@pytest.mark.parametrize("response, expected", [
    (httpx.Response(200, json={"status": "approved"}), True),
    (httpx.Response(200, json={"status": "pending"}), False),   # wrong code
    (httpx.Response(404, json={"message": "not found"}), False),  # expired or used up
])
def test_check_verification_reads_twilios_answer(monkeypatch, twilio_keys, response, expected):
    calls = fake_post(monkeypatch, response)
    assert sms_service.check_verification("+919876543210", "424242") is expected
    assert calls[0]["url"].endswith("/Services/VA456/VerificationCheck")
    assert calls[0]["data"] == {"To": "+919876543210", "Code": "424242"}


def test_check_verification_reports_a_twilio_outage(monkeypatch, twilio_keys):
    fake_post(monkeypatch, httpx.Response(503, text="down"))
    with pytest.raises(sms_service.SmsError):
        sms_service.check_verification("+919876543210", "424242")
