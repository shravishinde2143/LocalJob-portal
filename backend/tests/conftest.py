"""Shared test setup.

Every test gets an empty database of its own (a throwaway file, never nearjob.db).
Nothing leaves the computer: no SMS, no Claude bill check and no address lookup.
"""
import io
import os
import tempfile
from pathlib import Path

# Must happen before the app is imported: database.py and the services read these
_TEST_DIR = Path(tempfile.mkdtemp(prefix="localjob-tests-"))
os.environ["LOCALJOB_DATABASE_URL"] = f"sqlite:///{(_TEST_DIR / 'test.db').as_posix()}"
# Blank out any real keys from backend/.env (dotenv never overrides values already set)
for _key in ("TWILIO_ACCOUNT_SID", "TWILIO_AUTH_TOKEN", "TWILIO_VERIFY_SERVICE_SID", "ANTHROPIC_API_KEY"):
    os.environ[_key] = ""

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from PIL import Image  # noqa: E402

import locations  # noqa: E402
import main  # noqa: E402
import models  # noqa: E402
import otp  # noqa: E402
import photos  # noqa: E402
from database import SessionLocal, engine  # noqa: E402
from router import shopkeeper as shopkeeper_router  # noqa: E402
from validators import _verhoeff_valid, validate_phone  # noqa: E402

WORKER_PHONE = "9876543210"
WORKER2_PHONE = "9876500002"
SHOP_PHONE = "9123456780"
SHOP2_PHONE = "9123400002"


def valid_aadhaar(first_11_digits: str = "23456789012") -> str:
    """A made-up Aadhaar number that passes the checksum."""
    for last in "0123456789":
        if _verhoeff_valid(first_11_digits + last):
            return first_11_digits + last
    raise AssertionError("no check digit found")


def png_bytes(color=(200, 50, 50)) -> bytes:
    out = io.BytesIO()
    Image.new("RGB", (64, 48), color).save(out, "PNG")
    return out.getvalue()


def auth(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


class Api:
    """Short helpers for the common steps: send a code, register, log in, post a job."""

    def __init__(self, client: TestClient, codes: dict):
        self.client = client
        self.codes = codes

    def send_code(self, phone, role, purpose):
        return self.client.post("/auth/send-otp", data={"phone": phone, "role": role, "purpose": purpose})

    def code_for(self, phone, purpose):
        """The code that was 'texted' to phone (test mode prints it; the tests catch it)."""
        return self.codes[(validate_phone(phone), purpose)]

    def register_worker(self, phone=WORKER_PHONE, **overrides):
        response = self.send_code(phone, "worker", "register")
        assert response.status_code == 200, response.text
        data = {
            "full_name": "Ravi Kumar",
            "age": "24",
            "experience_years": "2",
            "phone": phone,
            "address": "Kothrud, Pune 411038",
            "skills": "Sales, Billing",
            "work_types": "Full-time",
            "aadhaar": valid_aadhaar(),
            "otp": self.code_for(phone, "register"),
            **overrides,
        }
        response = self.client.post("/workers/register", data=data)
        assert response.status_code == 200, response.text
        return response.json()["token"], response.json()["worker"]

    def register_shopkeeper(self, phone=SHOP_PHONE, **overrides):
        response = self.send_code(phone, "shopkeeper", "register")
        assert response.status_code == 200, response.text
        data = {
            "shop_name": "Sharma General Store",
            "owner_name": "Ramesh Sharma",
            "phone": phone,
            "category": "Grocery / Kirana",
            "address": "Shop 4, Karve Road, Kothrud, Pune 411038",
            "otp": self.code_for(phone, "register"),
            **overrides,
        }
        response = self.client.post("/shopkeepers/register", data=data)
        assert response.status_code == 200, response.text
        return response.json()["token"], response.json()["shopkeeper"]

    def login(self, phone, role):
        response = self.send_code(phone, role, "login")
        assert response.status_code == 200, response.text
        return self.client.post("/auth/login", data={
            "phone": phone, "role": role, "otp": self.code_for(phone, "login"),
        })

    def post_job(self, token, **overrides):
        data = {
            "title": "Shop Helper",
            "category": "Shop Helper / Sales",
            "description": "Help customers and arrange stock on the shelves.",
            "work_type": "Full-time",
            "openings": "1",
            "pay_amount": "12000",
            "pay_period": "month",
            "location": "Karve Road, Kothrud, Pune",
            **overrides,
        }
        response = self.client.post("/jobs", data=data, headers=auth(token))
        assert response.status_code == 200, response.text
        return response.json()["job"]

    def add_photos(self, token, count=2):
        files = [("photos", (f"shop{i}.png", png_bytes(), "image/png")) for i in range(count)]
        return self.client.post("/shopkeepers/me/photos", files=files, headers=auth(token))

    def submit_bill(self, token, consumer_number="1700 1234 5678"):
        return self.client.post(
            "/shopkeepers/me/verification",
            data={"electricity_company": "MSEDCL", "consumer_number": consumer_number},
            files={"bill": ("bill.png", png_bytes((240, 240, 240)), "image/png")},
            headers=auth(token),
        )


def set_shop_status(shop_id: int, status: str, **fields):
    """Sets a shop's check result directly, as if Claude had read the bill."""
    db = SessionLocal()
    try:
        shop = db.get(models.Shopkeeper, shop_id)
        shop.verification_status = status
        for key, value in fields.items():
            setattr(shop, key, value)
        db.commit()
    finally:
        db.close()


@pytest.fixture(autouse=True)
def fresh_db():
    models.Base.metadata.drop_all(bind=engine)
    models.Base.metadata.create_all(bind=engine)
    yield


@pytest.fixture(autouse=True)
def offline(monkeypatch, tmp_path):
    """No address lookups, photos saved in a temp folder, bill checks only recorded."""
    monkeypatch.setattr(locations, "geocode_address", lambda address: None)
    monkeypatch.setattr(photos, "PHOTO_DIR", tmp_path)
    started_checks = []
    monkeypatch.setattr(shopkeeper_router, "run_check",
                        lambda shop_id, bill, agreement=None: started_checks.append(shop_id))
    return started_checks


@pytest.fixture(autouse=True)
def sent_codes(monkeypatch):
    """Test-mode codes, caught instead of printed: {(phone, purpose): code}."""
    codes = {}
    monkeypatch.setattr(otp, "_show_test_code",
                        lambda phone, code, purpose: codes.__setitem__((phone, purpose), code))
    return codes


@pytest.fixture
def client():
    return TestClient(main.app)


@pytest.fixture
def api(client, sent_codes):
    return Api(client, sent_codes)


@pytest.fixture
def db():
    session = SessionLocal()
    yield session
    session.close()
