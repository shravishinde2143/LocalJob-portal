"""Shop verification: unverified shops' jobs stay hidden; photos and the electricity bill
are checked at /verify; and our own rules on top of Claude's reading of the bill."""
from datetime import date, timedelta

import pytest

import bill_check
import models
from conftest import SHOP2_PHONE, WORKER_PHONE, auth, set_shop_status
from otp import _now


@pytest.fixture
def new_shop(api):
    """A shop that just signed up (not verified), with one job."""
    token, shop = api.register_shopkeeper()
    job = api.post_job(token)
    return {"token": token, "shop": shop, "job": job}


# ---- Unverified shops ----

def test_a_new_shops_jobs_are_hidden_from_workers(api, new_shop, client):
    worker, _ = api.register_worker()
    job_id = new_shop["job"]["id"]

    assert client.get("/jobs").json()["jobs"] == []
    assert client.get(f"/jobs/{job_id}").status_code == 404
    assert client.get(f"/jobs/{job_id}", headers=auth(worker)).status_code == 404
    assert client.post(f"/jobs/{job_id}/apply", headers=auth(worker)).status_code == 404


def test_the_owner_still_sees_their_own_hidden_job(new_shop, client):
    owner = auth(new_shop["token"])
    assert client.get(f"/jobs/{new_shop['job']['id']}", headers=owner).status_code == 200
    assert len(client.get("/jobs/mine", headers=owner).json()["jobs"]) == 1


def test_jobs_appear_once_the_shop_is_verified(api, new_shop, client):
    set_shop_status(new_shop["shop"]["id"], "verified")
    worker, _ = api.register_worker()
    assert len(client.get("/jobs").json()["jobs"]) == 1
    assert client.post(f"/jobs/{new_shop['job']['id']}/apply", headers=auth(worker)).status_code == 200


@pytest.mark.parametrize("status", ["checking", "rejected"])
def test_jobs_stay_hidden_while_checking_or_after_a_rejection(new_shop, client, status):
    set_shop_status(new_shop["shop"]["id"], status)
    assert client.get("/jobs").json()["jobs"] == []


# ---- Sending the bill at /verify ----

def test_photos_are_needed_before_the_bill(api, new_shop, offline):
    response = api.submit_bill(new_shop["token"])
    assert response.status_code == 400
    assert response.json()["detail"].startswith("Please add 2 or 3 photos")
    assert offline == []


def test_shop_photos_must_be_real_images(new_shop, client):
    response = client.post("/shopkeepers/me/photos", headers=auth(new_shop["token"]),
                           files=[("photos", ("shop.png", b"not an image", "image/png"))])
    assert response.status_code == 400


def test_at_most_3_photos(api, new_shop):
    assert api.add_photos(new_shop["token"], 3).status_code == 200
    assert api.add_photos(new_shop["token"], 1).status_code == 400


def test_sending_the_bill_starts_the_check(api, new_shop, offline):
    assert api.add_photos(new_shop["token"], 2).status_code == 200
    response = api.submit_bill(new_shop["token"])
    assert response.status_code == 200, response.text
    shop = response.json()["user"]
    assert shop["verification_status"] == "checking"
    assert shop["consumer_number"] == "170012345678"  # spaces removed
    assert offline == [shop["id"]]  # the background check was started for this shop


def test_a_bill_cannot_be_sent_twice_while_it_is_checked(api, new_shop):
    api.add_photos(new_shop["token"], 2)
    api.submit_bill(new_shop["token"])
    response = api.submit_bill(new_shop["token"])
    assert response.status_code == 400
    assert "already being checked" in response.json()["detail"]


def test_a_verified_shop_cannot_send_another_bill(api, new_shop):
    api.add_photos(new_shop["token"], 2)
    set_shop_status(new_shop["shop"]["id"], "verified")
    assert api.submit_bill(new_shop["token"]).status_code == 400


def test_5_checks_a_day_at_most(api, new_shop):
    api.add_photos(new_shop["token"], 2)
    set_shop_status(new_shop["shop"]["id"], "rejected", bill_checks=5, last_bill_check_at=_now())
    response = api.submit_bill(new_shop["token"])
    assert response.status_code == 429


def test_the_daily_limit_resets_after_24_hours(api, new_shop):
    api.add_photos(new_shop["token"], 2)
    set_shop_status(new_shop["shop"]["id"], "rejected", bill_checks=5,
                    last_bill_check_at=_now() - timedelta(hours=25))
    assert api.submit_bill(new_shop["token"]).status_code == 200


def test_one_bill_cannot_verify_two_shops(api, new_shop):
    other_token, other = api.register_shopkeeper(phone=SHOP2_PHONE, shop_name="Patil Hardware")
    set_shop_status(other["id"], "verified", consumer_number="170012345678")
    api.add_photos(new_shop["token"], 2)
    response = api.submit_bill(new_shop["token"], consumer_number="170012345678")
    assert response.status_code == 400
    assert "already used by another shop" in response.json()["detail"]


def test_a_bad_consumer_number_is_refused(api, new_shop):
    api.add_photos(new_shop["token"], 2)
    response = api.submit_bill(new_shop["token"], consumer_number="12")
    assert response.status_code == 400


def test_workers_cannot_send_bills(api, client):
    worker, _ = api.register_worker(phone=WORKER_PHONE)
    assert api.submit_bill(worker).status_code == 403


# ---- Changing details after verification ----

def _edit_shop(client, token, **changes):
    data = {
        "shop_name": "Sharma General Store",
        "owner_name": "Ramesh Sharma",
        "category": "Grocery / Kirana",
        "address": "Shop 4, Karve Road, Kothrud, Pune 411038",
        **changes,
    }
    response = client.put("/shopkeepers/me", data=data, headers=auth(token))
    assert response.status_code == 200, response.text
    return response.json()["user"]


@pytest.mark.parametrize("change", [
    {"shop_name": "Sharma Super Market"},
    {"owner_name": "Suresh Sharma"},
    {"address": "Baner Road, Pune 411045"},
])
def test_changing_name_owner_or_address_needs_a_new_check(new_shop, client, change):
    set_shop_status(new_shop["shop"]["id"], "verified")
    shop = _edit_shop(client, new_shop["token"], **change)
    assert shop["verification_status"] == "unsubmitted"
    assert shop["verification_reasons"] == ["details_changed"]
    assert client.get("/jobs").json()["jobs"] == []  # hidden again


def test_changing_only_the_category_keeps_the_shop_verified(new_shop, client):
    set_shop_status(new_shop["shop"]["id"], "verified")
    shop = _edit_shop(client, new_shop["token"], category="Medical / Pharmacy")
    assert shop["verification_status"] == "verified"


# ---- The check itself (Claude's reading is faked) ----

def reading(**overrides):
    """A good bill reading; override fields to make it fail a rule."""
    values = {
        "is_electricity_bill": True,
        "is_readable": True,
        "electricity_company": "MSEDCL",
        "consumer_number": "1700-1234-5678",
        "name_on_bill": "Ramesh Sharma",
        "address_on_bill": "Karve Road, Kothrud, Pune 411038",
        "bill_date": (date.today() - timedelta(days=20)).isoformat(),
        "name_matches": True,
        "address_matches": True,
        "looks_edited": False,
        "agreement": None,
        "notes": "",
        **overrides,
    }
    return bill_check.BillReading(**values)


def agreement(**overrides):
    values = {
        "is_rent_agreement": True,
        "is_readable": True,
        "tenant_name": "Ramesh Sharma",
        "landlord_name": "Vijay Kulkarni",
        "end_date": (date.today() + timedelta(days=200)).isoformat(),
        "tenant_matches": True,
        "landlord_matches_bill": True,
        "address_matches": True,
        "looks_edited": False,
        **overrides,
    }
    return bill_check.AgreementReading(**values)


SHOP = models.Shopkeeper(consumer_number="170012345678")


def test_a_good_bill_passes():
    assert bill_check._reasons(reading(), SHOP, has_agreement=False) == []


@pytest.mark.parametrize("overrides, reason", [
    ({"is_electricity_bill": False}, "not_a_bill"),
    ({"is_readable": False}, "unreadable"),
    ({"consumer_number": "999999999"}, "consumer_mismatch"),
    ({"bill_date": None}, "no_date"),
    ({"bill_date": (date.today() - timedelta(days=120)).isoformat()}, "old_bill"),
    ({"bill_date": (date.today() + timedelta(days=90)).isoformat()}, "no_date"),
    ({"address_matches": False}, "address_mismatch"),
    ({"looks_edited": True}, "edited"),
    ({"name_matches": False}, "name_mismatch"),
])
def test_each_bill_rule(overrides, reason):
    assert reason in bill_check._reasons(reading(**overrides), SHOP, has_agreement=False)


def test_a_rented_shop_passes_with_a_matching_rent_agreement():
    result = bill_check._reasons(reading(name_matches=False, agreement=agreement()), SHOP, has_agreement=True)
    assert result == []


@pytest.mark.parametrize("overrides, reason", [
    ({"is_rent_agreement": False}, "agreement_invalid"),
    ({"tenant_matches": False}, "tenant_mismatch"),
    ({"landlord_matches_bill": False}, "landlord_mismatch"),
    ({"address_matches": False}, "agreement_address_mismatch"),
    ({"end_date": None}, "agreement_no_date"),
    ({"end_date": (date.today() - timedelta(days=1)).isoformat()}, "agreement_expired"),
    ({"looks_edited": True}, "agreement_edited"),
])
def test_each_rent_agreement_rule(overrides, reason):
    result = bill_check._reasons(reading(name_matches=False, agreement=agreement(**overrides)), SHOP, has_agreement=True)
    assert reason in result


def _checking_shop(api, phone="9123456780", consumer_number="170012345678"):
    token, shop = api.register_shopkeeper(phone=phone)
    set_shop_status(shop["id"], "checking", consumer_number=consumer_number, bill_checks=1)
    return shop["id"]


BILL = (b"fake image", "image/jpeg")


def test_run_check_verifies_the_shop(api, db, monkeypatch):
    shop_id = _checking_shop(api)
    monkeypatch.setattr(bill_check, "_ask_claude", lambda bill, agreement, shop: reading())
    bill_check.run_check(shop_id, BILL)
    shop = db.get(models.Shopkeeper, shop_id)
    assert shop.verification_status == "verified"
    assert shop.verification_reasons is None


def test_run_check_rejects_with_the_reasons(api, db, monkeypatch):
    shop_id = _checking_shop(api)
    old = (date.today() - timedelta(days=200)).isoformat()
    monkeypatch.setattr(bill_check, "_ask_claude",
                        lambda bill, agreement, shop: reading(bill_date=old, looks_edited=True))
    bill_check.run_check(shop_id, BILL)
    shop = db.get(models.Shopkeeper, shop_id)
    assert shop.verification_status == "rejected"
    assert set(shop.verification_reasons.split(",")) == {"old_bill", "edited"}


def test_if_claude_cannot_be_reached_the_try_is_not_counted(api, db, monkeypatch):
    shop_id = _checking_shop(api)

    def fail(bill, agreement, shop):
        raise ConnectionError("network down")

    monkeypatch.setattr(bill_check, "_ask_claude", fail)
    bill_check.run_check(shop_id, BILL)
    shop = db.get(models.Shopkeeper, shop_id)
    assert shop.verification_status == "rejected"
    assert shop.verification_reasons == "check_failed"
    assert shop.bill_checks == 0


def test_if_claude_declines_the_shop_can_try_again(api, db, monkeypatch):
    shop_id = _checking_shop(api)
    monkeypatch.setattr(bill_check, "_ask_claude", lambda bill, agreement, shop: None)
    bill_check.run_check(shop_id, BILL)
    assert db.get(models.Shopkeeper, shop_id).verification_reasons == "check_failed"


def test_a_bill_used_by_another_shop_during_the_check_is_rejected(api, db, monkeypatch):
    shop_id = _checking_shop(api)
    other_token, other = api.register_shopkeeper(phone=SHOP2_PHONE)
    set_shop_status(other["id"], "verified", consumer_number="170012345678")
    monkeypatch.setattr(bill_check, "_ask_claude", lambda bill, agreement, shop: reading())
    bill_check.run_check(shop_id, BILL)
    shop = db.get(models.Shopkeeper, shop_id)
    assert shop.verification_status == "rejected"
    assert shop.verification_reasons == "consumer_used"
