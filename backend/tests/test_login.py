"""Registering, logging in with a phone code, staying logged in, logging out."""
from datetime import timedelta

import models
from conftest import SHOP_PHONE, WORKER_PHONE, auth, valid_aadhaar
from otp import _now


def test_registering_a_worker_logs_them_in(api, client):
    token, worker = api.register_worker(phone="+91 98765 43210")
    assert worker["phone"] == "+919876543210"
    assert "email" not in worker

    me = client.get("/auth/me", headers=auth(token))
    assert me.status_code == 200
    assert me.json()["role"] == "worker"
    assert me.json()["user"]["full_name"] == "Ravi Kumar"


def test_only_the_last_4_aadhaar_digits_are_kept(api, db):
    _, worker = api.register_worker()
    saved = db.get(models.Worker, worker["id"])
    assert len(saved.aadhaar_last4) == 4


def test_shopkeeper_signs_up_with_basic_details_only(api, offline):
    """No photos, bill or consumer number at sign-up: the shop is checked later at /verify."""
    token, shop = api.register_shopkeeper()
    assert shop["phone"] == "+919123456780"
    assert shop["verification_status"] == "unsubmitted"
    assert shop["photos"] == []
    assert shop["consumer_number"] is None
    assert offline == []  # no bill check started


def test_registering_needs_the_code_that_was_sent(api, client):
    api.send_code(SHOP_PHONE, "shopkeeper", "register")
    response = client.post("/shopkeepers/register", data={
        "shop_name": "Sharma Store", "owner_name": "Ramesh", "phone": SHOP_PHONE,
        "category": "Grocery / Kirana", "address": "Kothrud, Pune",
        "otp": "999999" if api.code_for(SHOP_PHONE, "register") != "999999" else "888888",
    })
    assert response.status_code == 400
    assert response.json()["detail"].startswith("Wrong code")


def test_worker_registration_checks_its_fields(api, client):
    api.send_code(WORKER_PHONE, "worker", "register")
    response = client.post("/workers/register", data={
        "full_name": "   ", "age": "24", "experience_years": "2", "phone": WORKER_PHONE,
        "address": "Pune", "skills": "Sales", "work_types": "Full-time",
        "aadhaar": valid_aadhaar(), "otp": api.code_for(WORKER_PHONE, "register"),
    })
    assert response.status_code == 400
    assert response.json()["detail"] == "Please enter your full name."


def test_logging_in_with_a_code(api, client):
    first_token, _ = api.register_worker()
    response = api.login("98765-43210", "worker")
    assert response.status_code == 200
    body = response.json()
    assert body["user"]["phone"] == "+919876543210"
    assert body["token"] != first_token
    assert client.get("/auth/me", headers=auth(body["token"])).status_code == 200


def test_shopkeeper_login(api):
    api.register_shopkeeper()
    response = api.login(SHOP_PHONE, "shopkeeper")
    assert response.status_code == 200
    assert response.json()["user"]["shop_name"] == "Sharma General Store"


def test_login_needs_the_right_code(api, client):
    api.register_worker()
    api.send_code(WORKER_PHONE, "worker", "login")
    right = api.code_for(WORKER_PHONE, "login")
    response = client.post("/auth/login", data={
        "phone": WORKER_PHONE, "role": "worker", "otp": "000000" if right != "000000" else "111111",
    })
    assert response.status_code == 400
    assert "token" not in response.json()


def test_logout_ends_the_session(api, client):
    token, _ = api.register_worker()
    assert client.post("/auth/logout", headers=auth(token)).status_code == 200
    assert client.get("/auth/me", headers=auth(token)).status_code == 401


def test_logging_out_one_browser_keeps_the_other_logged_in(api, client):
    phone_token, _ = api.register_worker()
    laptop_token = api.login(WORKER_PHONE, "worker").json()["token"]
    client.post("/auth/logout", headers=auth(laptop_token))
    assert client.get("/auth/me", headers=auth(phone_token)).status_code == 200


def test_requests_without_a_valid_token_are_refused(client):
    assert client.get("/auth/me").status_code == 401
    assert client.get("/auth/me", headers=auth("made-up-token")).status_code == 401


def test_a_session_ends_after_30_days(api, client, db):
    token, _ = api.register_worker()
    db.query(models.UserSession).update({"expires_at": _now() - timedelta(minutes=1)})
    db.commit()
    response = client.get("/auth/me", headers=auth(token))
    assert response.status_code == 401
    assert "expired" in response.json()["detail"]


def test_tokens_are_stored_only_as_hashes(api, db):
    token, _ = api.register_worker()
    saved = db.query(models.UserSession).one()
    assert saved.token_hash != token
    assert token not in saved.token_hash


def test_a_deleted_account_is_logged_out_everywhere(api, client):
    token, _ = api.register_worker()
    assert client.delete("/workers/me", headers=auth(token)).status_code == 200
    assert client.get("/auth/me", headers=auth(token)).status_code == 401
    # And the number can register again
    api.register_worker()


def test_phone_number_cannot_be_changed_by_editing_the_profile(api, client):
    token, _ = api.register_worker()
    response = client.put("/workers/me", headers=auth(token), data={
        "full_name": "Ravi K", "age": "25", "experience_years": "3", "address": "Kothrud, Pune",
        "skills": "Sales", "work_types": "Part-time", "phone": "9000000000",
    })
    assert response.status_code == 200
    assert response.json()["user"]["phone"] == "+919876543210"
    assert response.json()["user"]["full_name"] == "Ravi K"
