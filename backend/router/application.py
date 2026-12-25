from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Form
from sqlalchemy.orm import Session

from database import get_db
from models import Application, Job, Shopkeeper, Worker
from otp import _now
from sessions import require_worker, require_shopkeeper

router = APIRouter(tags=["Applications"])


def _get_job(db: Session, job_id: int) -> Job:
    job = db.query(Job).filter(Job.id == job_id).first()
    if not job:
        raise HTTPException(status_code=404, detail="Job not found.")
    return job


# ---- Worker ----

@router.post("/jobs/{job_id}/apply")
def apply_for_job(
    job_id: int,
    message: str = Form(""),
    worker: Worker = Depends(require_worker),
    db: Session = Depends(get_db)
):
    job = _get_job(db, job_id)
    if job.shopkeeper.verification_status != "verified":
        raise HTTPException(status_code=404, detail="Job not found.")
    if job.status != "open":
        raise HTTPException(status_code=400, detail="This job is closed and no longer accepting applications.")

    existing = db.query(Application).filter(Application.job_id == job_id, Application.worker_id == worker.id).first()
    if existing:
        raise HTTPException(status_code=400, detail="You have already applied for this job.")

    application = Application(
        job_id=job_id,
        worker_id=worker.id,
        message=message.strip()[:500] or None,
        status="pending",
        created_at=_now(),
        updated_at=_now(),
    )
    db.add(application)
    db.commit()
    db.refresh(application)
    return {"message": "Application sent", "application": application.for_worker()}


@router.get("/applications/mine")
def my_applications(
    job_id: Optional[int] = None,
    worker: Worker = Depends(require_worker),
    db: Session = Depends(get_db)
):
    """The worker's applications, newest first. Pass job_id to check one job."""
    query = db.query(Application).filter(Application.worker_id == worker.id)
    if job_id is not None:
        query = query.filter(Application.job_id == job_id)
    applications = query.order_by(Application.created_at.desc()).all()
    return {"applications": [a.for_worker() for a in applications]}


@router.delete("/applications/{application_id}")
def withdraw_application(
    application_id: int,
    worker: Worker = Depends(require_worker),
    db: Session = Depends(get_db)
):
    application = db.query(Application).filter(Application.id == application_id).first()
    if not application or application.worker_id != worker.id:
        raise HTTPException(status_code=404, detail="Application not found.")
    if application.status != "pending":
        raise HTTPException(status_code=400, detail="Only applications that are still waiting can be withdrawn.")
    db.delete(application)
    db.commit()
    return {"message": "Application withdrawn"}


# ---- Shopkeeper ----

@router.get("/jobs/{job_id}/applications")
def job_applications(
    job_id: int,
    shopkeeper: Shopkeeper = Depends(require_shopkeeper),
    db: Session = Depends(get_db)
):
    job = _get_job(db, job_id)
    if job.shopkeeper_id != shopkeeper.id:
        raise HTTPException(status_code=403, detail="You can only see applicants for your own jobs.")
    applications = (
        db.query(Application)
        .filter(Application.job_id == job_id)
        .order_by(Application.created_at.desc())
        .all()
    )
    return {"job": job.to_dict(), "applications": [a.for_shopkeeper() for a in applications]}


@router.patch("/applications/{application_id}/status")
def set_application_status(
    application_id: int,
    status: str = Form(...),
    shopkeeper: Shopkeeper = Depends(require_shopkeeper),
    db: Session = Depends(get_db)
):
    """Accept or reject an applicant (or move them back to pending)."""
    if status not in ("pending", "accepted", "rejected"):
        raise HTTPException(status_code=400, detail="Status must be pending, accepted or rejected.")
    application = db.query(Application).filter(Application.id == application_id).first()
    if not application or application.job.shopkeeper_id != shopkeeper.id:
        raise HTTPException(status_code=404, detail="Application not found.")

    application.status = status
    application.updated_at = _now()
    db.commit()
    db.refresh(application)
    return {"message": f"Application {status}", "application": application.for_shopkeeper()}
