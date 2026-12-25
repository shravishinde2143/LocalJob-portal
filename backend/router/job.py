from typing import Optional

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Form
from sqlalchemy import or_
from sqlalchemy.orm import Session

from database import get_db
from geo import distance_km, bounding_box, check_coordinates
from locations import fill_job_location
from models import Job, Shopkeeper
from otp import _now
from sessions import get_optional_session, require_shopkeeper

router = APIRouter(prefix="/jobs", tags=["Jobs"])

# Keep these lists in sync with frontend/src/constants.jsx
JOB_CATEGORIES = [
    "Shop Helper / Sales",
    "Cashier / Billing",
    "Cook / Kitchen",
    "Waiter / Service",
    "Delivery",
    "Driver",
    "Security Guard",
    "Cleaning / Housekeeping",
    "Loading / Labour",
    "Office / Computer",
    "Beauty / Salon",
    "Tailoring",
    "Other",
]
WORK_TYPES = ["Full-time", "Part-time", "Daily Wage", "Contract"]
PAY_PERIODS = ["hour", "day", "month"]
GENDER_PREFERENCES = ["any", "women", "men"]


def job_form(
    title: str = Form(...),
    category: str = Form(...),
    description: str = Form(...),
    work_type: str = Form(...),
    openings: int = Form(...),
    timing: str = Form(""),
    pay_amount: int = Form(...),
    pay_period: str = Form(...),
    skills: str = Form(""),
    location: str = Form(...),
    gender_preference: str = Form("any"),
    latitude: Optional[float] = Form(None),
    longitude: Optional[float] = Form(None),
):
    """Reads and checks the job form fields (used by create and edit)."""
    latitude, longitude = check_coordinates(latitude, longitude)
    title = title.strip()
    description = description.strip()
    location = location.strip()

    if not 3 <= len(title) <= 100:
        raise HTTPException(status_code=400, detail="Job title must be 3 to 100 characters.")
    if category not in JOB_CATEGORIES:
        raise HTTPException(status_code=400, detail="Please choose a valid job category.")
    if not 10 <= len(description) <= 1000:
        raise HTTPException(status_code=400, detail="Description must be 10 to 1000 characters.")
    if work_type not in WORK_TYPES:
        raise HTTPException(status_code=400, detail="Please choose a valid work type.")
    if not 1 <= openings <= 100:
        raise HTTPException(status_code=400, detail="Openings must be between 1 and 100.")
    if not 1 <= pay_amount <= 1_000_000:
        raise HTTPException(status_code=400, detail="Please enter a valid pay amount.")
    if pay_period not in PAY_PERIODS:
        raise HTTPException(status_code=400, detail="Pay must be per hour, day or month.")
    if not location:
        raise HTTPException(status_code=400, detail="Please enter the job location.")
    if gender_preference not in GENDER_PREFERENCES:
        raise HTTPException(status_code=400, detail="Please choose who can apply.")

    return {
        "title": title,
        "category": category,
        "description": description,
        "work_type": work_type,
        "openings": openings,
        "timing": timing.strip()[:100],
        "pay_amount": pay_amount,
        "pay_period": pay_period,
        "skills": skills.strip()[:200],
        "location": location[:300],
        "gender_preference": gender_preference,
        "latitude": latitude,
        "longitude": longitude,
        # A position sent with the form comes from the phone's GPS
        "location_source": "gps" if latitude is not None else None,
    }


def _with_distance(job: Job, distance, approx: bool):
    """distance_approx: true when either end is only known roughly (from an address)."""
    return {
        **job.to_dict(),
        "distance_km": None if distance is None else round(distance, 2),
        "distance_approx": approx or job.location_source == "address",
    }


def _distance_to(job: Job, lat: float, lng: float):
    if job.latitude is None or job.longitude is None:
        return None
    return distance_km(lat, lng, job.latitude, job.longitude)


def _own_job(db: Session, job_id: int, shopkeeper: Shopkeeper) -> Job:
    job = db.query(Job).filter(Job.id == job_id).first()
    if not job:
        raise HTTPException(status_code=404, detail="Job not found.")
    if job.shopkeeper_id != shopkeeper.id:
        raise HTTPException(status_code=403, detail="You can only change your own jobs.")
    return job


@router.get("")
def list_open_jobs(
    q: str = "",
    category: str = "",
    work_type: str = "",
    gender: str = "",
    lat: Optional[float] = None,
    lng: Optional[float] = None,
    max_km: Optional[float] = None,
    sort: str = "newest",
    approx: bool = False,
    limit: int = 20,
    offset: int = 0,
    db: Session = Depends(get_db)
):
    """Open jobs with optional search and filters.
    gender=women shows jobs for women and for anyone (same for men).
    With lat/lng (the visitor's location) each job gets distance_km, and you can
    use sort=distance (nearest first) and max_km (only jobs within that distance).
    approx=true means lat/lng is rough (from an address, not GPS)."""
    # Only shops that passed the electricity bill check are shown to workers
    query = db.query(Job).join(Shopkeeper).filter(Job.status == "open", Shopkeeper.verification_status == "verified")

    q = q.strip()
    if q:
        like = f"%{q}%"
        query = query.filter(or_(
            Job.title.ilike(like),
            Job.description.ilike(like),
            Job.skills.ilike(like),
            Job.location.ilike(like),
            Shopkeeper.shop_name.ilike(like),
        ))
    if category:
        query = query.filter(Job.category == category)
    if work_type:
        query = query.filter(Job.work_type == work_type)
    if gender in ("women", "men"):
        query = query.filter(Job.gender_preference.in_(["any", gender]))

    offset = max(0, offset)
    limit = max(1, min(limit, 100))
    query = query.order_by(Job.created_at.desc())

    # No visitor location: plain newest-first list
    lat, lng = check_coordinates(lat, lng)
    if lat is None:
        total = query.count()
        jobs = query.offset(offset).limit(limit).all()
        return {"jobs": [job.to_dict() for job in jobs], "total": total}

    # With a location: work out each job's distance, then filter and sort by it
    if max_km:
        min_lat, max_lat, min_lng, max_lng = bounding_box(lat, lng, max_km)
        query = query.filter(Job.latitude.between(min_lat, max_lat), Job.longitude.between(min_lng, max_lng))

    results = []
    for job in query.all():
        distance = _distance_to(job, lat, lng)
        if max_km and (distance is None or distance > max_km):
            continue
        results.append((job, distance))

    if sort == "distance":
        # Nearest first; jobs without a location go last (newest first among equals)
        results.sort(key=lambda r: (r[1] is None, r[1] or 0))

    page = results[offset:offset + limit]
    return {"jobs": [_with_distance(job, d, approx) for job, d in page], "total": len(results)}


@router.get("/mine")
def my_jobs(shopkeeper: Shopkeeper = Depends(require_shopkeeper), db: Session = Depends(get_db)):
    jobs = (
        db.query(Job)
        .filter(Job.shopkeeper_id == shopkeeper.id)
        .order_by(Job.created_at.desc())
        .all()
    )
    return {"jobs": [
        {
            **job.to_dict(),
            # Applicant counts are only shown to the job's owner
            "applicant_count": len(job.applications),
            "pending_count": sum(1 for a in job.applications if a.status == "pending"),
        }
        for job in jobs
    ]}


@router.get("/{job_id}")
def get_job(
    job_id: int,
    lat: Optional[float] = None,
    lng: Optional[float] = None,
    approx: bool = False,
    current=Depends(get_optional_session),
    db: Session = Depends(get_db)
):
    """One job; with the visitor's lat/lng it also includes distance_km.
    Jobs of shops that aren't verified yet are only visible to their owner."""
    job = db.query(Job).filter(Job.id == job_id).first()
    session, _ = current
    is_owner = session is not None and session.role == "shopkeeper" and job is not None and session.user_id == job.shopkeeper_id
    if not job or (job.shopkeeper.verification_status != "verified" and not is_owner):
        raise HTTPException(status_code=404, detail="Job not found.")
    lat, lng = check_coordinates(lat, lng)
    if lat is None:
        return {"job": job.to_dict()}
    return {"job": _with_distance(job, _distance_to(job, lat, lng), approx)}


@router.post("")
def create_job(
    background: BackgroundTasks,
    fields: dict = Depends(job_form),
    shopkeeper: Shopkeeper = Depends(require_shopkeeper),
    db: Session = Depends(get_db)
):
    job = Job(**fields, shopkeeper_id=shopkeeper.id, status="open", created_at=_now())
    db.add(job)
    db.commit()
    db.refresh(job)
    # No GPS for this job: place it from its location text or the shop (after replying)
    if job.latitude is None:
        background.add_task(fill_job_location, job.id)
    return {"message": "Job posted successfully", "job": job.to_dict()}


@router.put("/{job_id}")
def update_job(
    job_id: int,
    background: BackgroundTasks,
    fields: dict = Depends(job_form),
    shopkeeper: Shopkeeper = Depends(require_shopkeeper),
    db: Session = Depends(get_db)
):
    job = _own_job(db, job_id, shopkeeper)
    for key, value in fields.items():
        setattr(job, key, value)
    db.commit()
    db.refresh(job)
    if job.latitude is None:
        background.add_task(fill_job_location, job.id)
    return {"message": "Job updated", "job": job.to_dict()}


@router.patch("/{job_id}/status")
def set_job_status(
    job_id: int,
    status: str = Form(...),
    shopkeeper: Shopkeeper = Depends(require_shopkeeper),
    db: Session = Depends(get_db)
):
    """Close a job when it's filled, or reopen it."""
    if status not in ("open", "closed"):
        raise HTTPException(status_code=400, detail="Status must be 'open' or 'closed'.")
    job = _own_job(db, job_id, shopkeeper)
    job.status = status
    db.commit()
    db.refresh(job)
    return {"message": f"Job {'reopened' if status == 'open' else 'closed'}", "job": job.to_dict()}


@router.delete("/{job_id}")
def delete_job(
    job_id: int,
    shopkeeper: Shopkeeper = Depends(require_shopkeeper),
    db: Session = Depends(get_db)
):
    job = _own_job(db, job_id, shopkeeper)
    db.delete(job)
    db.commit()
    return {"message": "Job deleted"}
