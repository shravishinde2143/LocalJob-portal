"""Fills in approximate map positions from typed addresses (see geocode.py).

Runs in the background after a save, so registering or posting a job never waits
for the address lookup. GPS positions are never overwritten by approximate ones.
"""
import threading

from database import SessionLocal
from geocode import geocode_address
from models import Job, Shopkeeper, Worker


def fill_shop_location(shop_id: int):
    db = SessionLocal()
    try:
        shop = db.get(Shopkeeper, shop_id)
        if not shop or shop.location_source == "gps":
            return
        point = geocode_address(shop.address)
        shop.latitude, shop.longitude = point if point else (None, None)
        shop.location_source = "address" if point else None
        db.commit()
        # Its jobs without their own position follow the shop
        for job in db.query(Job).filter(Job.shopkeeper_id == shop.id, Job.location_source.is_(None)):
            _fill_job(db, job)
        db.commit()
    finally:
        db.close()


def _fill_job(db, job: Job):
    if job.location_source == "gps":
        return
    shop = job.shopkeeper
    point = None
    # A job somewhere other than the shop: look up its own location text
    if job.location.strip().lower() != (shop.address or "").strip().lower():
        point = geocode_address(job.location)
    if point:
        job.latitude, job.longitude = point
        job.location_source = "address"
    elif shop.latitude is not None:
        job.latitude, job.longitude = shop.latitude, shop.longitude
        job.location_source = shop.location_source
    else:
        job.latitude = job.longitude = job.location_source = None


def fill_job_location(job_id: int):
    db = SessionLocal()
    try:
        job = db.get(Job, job_id)
        if job:
            _fill_job(db, job)
            db.commit()
    finally:
        db.close()


def fill_worker_location(worker_id: int):
    db = SessionLocal()
    try:
        worker = db.get(Worker, worker_id)
        if not worker:
            return
        point = geocode_address(worker.address)
        # Rounded to 2 decimals (~1 km): enough for "about X km", not a home location
        worker.home_latitude, worker.home_longitude = (
            (round(point[0], 2), round(point[1], 2)) if point else (None, None)
        )
        db.commit()
    finally:
        db.close()


def _backfill():
    """Older shops, jobs and workers that have no position yet."""
    db = SessionLocal()
    try:
        shop_ids = [s.id for s in db.query(Shopkeeper).filter(Shopkeeper.latitude.is_(None))]
        job_ids = [j.id for j in db.query(Job).filter(Job.latitude.is_(None))]
        worker_ids = [w.id for w in db.query(Worker).filter(Worker.home_latitude.is_(None))]
    finally:
        db.close()
    for shop_id in shop_ids:
        fill_shop_location(shop_id)
    for job_id in job_ids:
        fill_job_location(job_id)
    for worker_id in worker_ids:
        fill_worker_location(worker_id)


def start_backfill():
    threading.Thread(target=_backfill, daemon=True).start()
