"""Who may do what: logged-out visitors, workers, shopkeepers, and other people's data."""
import pytest

from conftest import SHOP2_PHONE, SHOP_PHONE, WORKER2_PHONE, WORKER_PHONE, auth, set_shop_status


@pytest.fixture
def world(api, client):
    """Two verified shops (A has a job), two workers; worker 1 applied to A's job."""
    shop_a, shop_a_data = api.register_shopkeeper(phone=SHOP_PHONE)
    shop_b, shop_b_data = api.register_shopkeeper(phone=SHOP2_PHONE, shop_name="Patil Hardware")
    set_shop_status(shop_a_data["id"], "verified")
    set_shop_status(shop_b_data["id"], "verified")
    job = api.post_job(shop_a)
    worker_1, _ = api.register_worker(phone=WORKER_PHONE)
    worker_2, _ = api.register_worker(phone=WORKER2_PHONE, full_name="Sunita Pawar")
    application = client.post(f"/jobs/{job['id']}/apply", data={"message": "I live nearby."},
                               headers=auth(worker_1)).json()["application"]
    return {
        "shop_a": shop_a, "shop_b": shop_b, "job": job,
        "worker_1": worker_1, "worker_2": worker_2, "application": application,
    }


# ---- Logged-out visitors ----

@pytest.mark.parametrize("method, path", [
    ("get", "/jobs/mine"),
    ("post", "/jobs"),
    ("get", "/applications/mine"),
    ("put", "/workers/me"),
    ("delete", "/workers/me"),
    ("put", "/shopkeepers/me"),
    ("delete", "/shopkeepers/me"),
    ("post", "/shopkeepers/me/verification"),
    ("post", "/auth/logout"),
])
def test_logged_out_visitors_are_asked_to_log_in(client, method, path):
    response = getattr(client, method)(path)
    assert response.status_code == 401


def test_logged_out_visitors_can_browse_verified_jobs(world, client):
    response = client.get("/jobs")
    assert response.status_code == 200
    assert [j["id"] for j in response.json()["jobs"]] == [world["job"]["id"]]
    assert client.get(f"/jobs/{world['job']['id']}").status_code == 200


def test_logged_out_visitors_cannot_apply(world, client):
    assert client.post(f"/jobs/{world['job']['id']}/apply").status_code == 401


# ---- Workers vs shopkeepers ----

def test_workers_cannot_post_jobs(world, api, client):
    response = client.post("/jobs", headers=auth(world["worker_1"]), data={
        "title": "Fake", "category": "Other", "description": "Not allowed to post this.",
        "work_type": "Full-time", "openings": "1", "pay_amount": "1", "pay_period": "day", "location": "Pune",
    })
    assert response.status_code == 403


def test_workers_cannot_use_shopkeeper_pages(world, client):
    worker = auth(world["worker_1"])
    job_id = world["job"]["id"]
    assert client.get("/jobs/mine", headers=worker).status_code == 403
    assert client.get(f"/jobs/{job_id}/applications", headers=worker).status_code == 403
    assert client.patch(f"/jobs/{job_id}/status", data={"status": "closed"}, headers=worker).status_code == 403
    assert client.delete(f"/jobs/{job_id}", headers=worker).status_code == 403
    response = client.patch(f"/applications/{world['application']['id']}/status",
                            data={"status": "accepted"}, headers=worker)
    assert response.status_code == 403


def test_shopkeepers_cannot_apply_for_jobs(world, client):
    shop = auth(world["shop_b"])
    assert client.post(f"/jobs/{world['job']['id']}/apply", headers=shop).status_code == 403
    assert client.get("/applications/mine", headers=shop).status_code == 403


# ---- Other people's things ----

def test_a_shop_cannot_change_another_shops_job(world, client):
    other = auth(world["shop_b"])
    job_id = world["job"]["id"]
    edit = client.put(f"/jobs/{job_id}", headers=other, data={
        "title": "Taken over", "category": "Other", "description": "Changed by another shop.",
        "work_type": "Full-time", "openings": "1", "pay_amount": "1", "pay_period": "day", "location": "Pune",
    })
    assert edit.status_code == 403
    assert client.patch(f"/jobs/{job_id}/status", data={"status": "closed"}, headers=other).status_code == 403
    assert client.delete(f"/jobs/{job_id}", headers=other).status_code == 403
    # Still there, unchanged
    assert client.get(f"/jobs/{job_id}").json()["job"]["title"] == "Shop Helper"


def test_a_shop_cannot_see_or_decide_another_shops_applicants(world, client):
    other = auth(world["shop_b"])
    assert client.get(f"/jobs/{world['job']['id']}/applications", headers=other).status_code == 403
    response = client.patch(f"/applications/{world['application']['id']}/status",
                            data={"status": "accepted"}, headers=other)
    assert response.status_code == 404


def test_a_shop_does_not_see_another_shops_jobs_in_its_list(world, client):
    assert client.get("/jobs/mine", headers=auth(world["shop_b"])).json()["jobs"] == []


def test_a_worker_cannot_withdraw_someone_elses_application(world, client):
    response = client.delete(f"/applications/{world['application']['id']}", headers=auth(world["worker_2"]))
    assert response.status_code == 404


def test_a_worker_sees_only_their_own_applications(world, client):
    assert client.get("/applications/mine", headers=auth(world["worker_2"])).json()["applications"] == []
    mine = client.get("/applications/mine", headers=auth(world["worker_1"])).json()["applications"]
    assert [a["id"] for a in mine] == [world["application"]["id"]]


def test_a_worker_cannot_apply_twice(world, client):
    again = client.post(f"/jobs/{world['job']['id']}/apply", headers=auth(world["worker_1"]))
    assert again.status_code == 400


def test_nobody_can_apply_to_a_closed_job(world, client):
    client.patch(f"/jobs/{world['job']['id']}/status", data={"status": "closed"}, headers=auth(world["shop_a"]))
    response = client.post(f"/jobs/{world['job']['id']}/apply", headers=auth(world["worker_2"]))
    assert response.status_code == 400


# ---- Phone numbers are shared only after "accept" ----

def _worker_view(client, world):
    return client.get("/applications/mine", headers=auth(world["worker_1"])).json()["applications"][0]


def _shop_view(client, world):
    return client.get(f"/jobs/{world['job']['id']}/applications",
                      headers=auth(world["shop_a"])).json()["applications"][0]


def _set_status(client, world, status):
    response = client.patch(f"/applications/{world['application']['id']}/status",
                            data={"status": status}, headers=auth(world["shop_a"]))
    assert response.status_code == 200


def test_phone_numbers_are_hidden_while_the_application_waits(world, client):
    assert "shop_phone" not in _worker_view(client, world)
    assert "phone" not in _shop_view(client, world)["worker"]


def test_phone_numbers_are_shared_both_ways_after_accept(world, client):
    _set_status(client, world, "accepted")
    assert _worker_view(client, world)["shop_phone"] == "+919123456780"
    assert _shop_view(client, world)["worker"]["phone"] == "+919876543210"


def test_phone_numbers_stay_hidden_after_reject(world, client):
    _set_status(client, world, "rejected")
    assert "shop_phone" not in _worker_view(client, world)
    assert "phone" not in _shop_view(client, world)["worker"]


def test_aadhaar_digits_are_never_shown_to_shops(world, client):
    _set_status(client, world, "accepted")
    assert "aadhaar_last4" not in _shop_view(client, world)["worker"]


def test_an_accepted_application_cannot_be_withdrawn(world, client):
    _set_status(client, world, "accepted")
    response = client.delete(f"/applications/{world['application']['id']}", headers=auth(world["worker_1"]))
    assert response.status_code == 400
