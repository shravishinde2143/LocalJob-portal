from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Form
from sqlalchemy.orm import Session

from database import get_db
from locations import fill_worker_location
from models import Application, UserSession, Worker
from validators import validate_phone, validate_aadhaar
from otp import verify_otp
from sessions import create_session, require_worker

router = APIRouter(prefix="/workers", tags=["Workers"])


def _check_profile_fields(full_name: str, age: int, experience_years: int, address: str, skills: str, work_types: str):
    """Same checks for registering and editing. Returns the fields cleaned up."""
    full_name, address, skills, work_types = full_name.strip(), address.strip(), skills.strip(), work_types.strip()
    if not full_name:
        raise HTTPException(status_code=400, detail="Please enter your full name.")
    if not 14 <= age <= 100:
        raise HTTPException(status_code=400, detail="Age must be between 14 and 100")
    if not 0 <= experience_years <= 80:
        raise HTTPException(status_code=400, detail="Please enter a valid experience in years.")
    if not address:
        raise HTTPException(status_code=400, detail="Please enter your address.")
    if not skills:
        raise HTTPException(status_code=400, detail="Please select at least one skill.")
    if not work_types:
        raise HTTPException(status_code=400, detail="Please choose a work type.")
    return full_name[:100], address[:300], skills[:200], work_types[:100]


@router.post("/register")
def register_worker(
    background: BackgroundTasks,
    full_name: str = Form(...),
    age: int = Form(...),
    experience_years: int = Form(...),
    phone: str = Form(...),
    address: str = Form(...),
    skills: str = Form(...),
    work_types: str = Form(...),
    aadhaar: str = Form(...),
    otp: str = Form(...),
    db: Session = Depends(get_db)
):
    phone = validate_phone(phone)
    aadhaar = validate_aadhaar(aadhaar)
    full_name, address, skills, work_types = _check_profile_fields(
        full_name, age, experience_years, address, skills, work_types)

    if db.query(Worker).filter(Worker.phone == phone).first():
        raise HTTPException(status_code=400, detail="This phone number is already registered.")

    # Proves the number is theirs: the code was texted to this phone
    verify_otp(db, phone, "worker", "register", otp)

    new_worker = Worker(
        full_name=full_name,
        age=age,
        experience_years=experience_years,
        phone=phone,
        address=address,
        skills=skills,
        work_types=work_types,
        aadhaar_last4=aadhaar[-4:]
    )

    db.add(new_worker)
    db.commit()
    db.refresh(new_worker)

    # Rough position of their address, for "about X km away" (after replying)
    background.add_task(fill_worker_location, new_worker.id)

    return {
        "message": "Worker registered successfully",
        "worker": new_worker.to_dict(),
        # Registering also logs the user in
        "token": create_session(db, "worker", new_worker.id),
    }


@router.put("/me")
def update_my_profile(
    background: BackgroundTasks,
    full_name: str = Form(...),
    age: int = Form(...),
    experience_years: int = Form(...),
    address: str = Form(...),
    skills: str = Form(...),
    work_types: str = Form(...),
    worker: Worker = Depends(require_worker),
    db: Session = Depends(get_db)
):
    """Edit the logged-in worker's profile. Phone number and Aadhaar cannot be changed here."""
    full_name, address, skills, work_types = _check_profile_fields(
        full_name, age, experience_years, address, skills, work_types)

    worker.full_name = full_name
    worker.age = age
    worker.experience_years = experience_years
    if worker.address != address:
        worker.home_latitude = worker.home_longitude = None
        background.add_task(fill_worker_location, worker.id)
    worker.address = address
    worker.skills = skills
    worker.work_types = work_types
    db.commit()
    db.refresh(worker)
    return {"message": "Profile updated", "user": worker.to_dict()}


@router.delete("/me")
def delete_my_account(worker: Worker = Depends(require_worker), db: Session = Depends(get_db)):
    """Permanently deletes the worker, their applications and their logins."""
    db.query(Application).filter(Application.worker_id == worker.id).delete()
    db.query(UserSession).filter(UserSession.role == "worker", UserSession.user_id == worker.id).delete()
    db.delete(worker)
    db.commit()
    return {"message": "Account deleted"}
