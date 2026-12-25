from typing import Optional

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Form, File, UploadFile
from sqlalchemy import or_
from sqlalchemy.orm import Session

from bill_check import check_bill_fields, read_document, run_check, start_check
from database import get_db
from geo import check_coordinates
from locations import fill_shop_location
from models import Shopkeeper, Job, UserSession
from photos import MAX_PHOTOS, MIN_PHOTOS, delete_photo_file, read_photos, save_photos
from validators import validate_phone
from otp import verify_otp
from sessions import create_session, require_shopkeeper

router = APIRouter(prefix="/shopkeepers", tags=["Shopkeepers"])


@router.post("/register")
def register_shopkeeper(
    background: BackgroundTasks,
    shop_name: str = Form(...),
    owner_name: str = Form(...),
    phone: str = Form(...),
    category: str = Form(...),
    address: str = Form(...),
    otp: str = Form(...),
    latitude: Optional[float] = Form(None),
    longitude: Optional[float] = Form(None),
    db: Session = Depends(get_db)
):
    """Quick sign-up with the basic details only. The shop starts "unsubmitted": its jobs stay
    hidden from workers until the shopkeeper adds photos and the electricity bill at /verify."""
    phone = validate_phone(phone)
    latitude, longitude = check_coordinates(latitude, longitude)
    shop_name, owner_name, category, address = _check_business_fields(shop_name, owner_name, category, address)

    if db.query(Shopkeeper).filter(Shopkeeper.phone == phone).first():
        raise HTTPException(status_code=400, detail="This phone number is already registered.")

    # Proves the number is theirs: the code was texted to this phone
    verify_otp(db, phone, "shopkeeper", "register", otp)

    new_shopkeeper = Shopkeeper(
        shop_name=shop_name,
        owner_name=owner_name,
        phone=phone,
        category=category,
        address=address,
        latitude=latitude,
        longitude=longitude,
        location_source="gps" if latitude is not None else None,
        verification_status="unsubmitted",
        bill_checks=0,
    )
    db.add(new_shopkeeper)
    db.commit()
    db.refresh(new_shopkeeper)

    # After replying: if there's no GPS, find the shop from its address
    if latitude is None:
        background.add_task(fill_shop_location, new_shopkeeper.id)

    return {
        "message": "Business registered successfully",
        "shopkeeper": new_shopkeeper.to_dict(),
        # Registering also logs the user in
        "token": create_session(db, "shopkeeper", new_shopkeeper.id),
    }


@router.put("/me")
def update_my_profile(
    background: BackgroundTasks,
    shop_name: str = Form(...),
    owner_name: str = Form(...),
    category: str = Form(...),
    address: str = Form(...),
    latitude: Optional[float] = Form(None),
    longitude: Optional[float] = Form(None),
    shopkeeper: Shopkeeper = Depends(require_shopkeeper),
    db: Session = Depends(get_db)
):
    """Edit the logged-in shopkeeper's business details. The phone number cannot be changed here.
    latitude/longitude are the shop's GPS position; leaving them out means
    "no GPS", and the position is then looked up from the address instead.
    Changing the shop name, owner or address of a checked shop means checking it again."""
    latitude, longitude = check_coordinates(latitude, longitude)
    shop_name, owner_name, category, address = _check_business_fields(shop_name, owner_name, category, address)

    address_changed = shopkeeper.address != address
    if (shop_name, owner_name) != (shopkeeper.shop_name, shopkeeper.owner_name) or address_changed:
        # The bill proved the old details, not the new ones
        if shopkeeper.verification_status in ("verified", "rejected"):
            shopkeeper.verification_status = "unsubmitted"
            shopkeeper.verification_reasons = "details_changed"

    shopkeeper.shop_name = shop_name
    shopkeeper.owner_name = owner_name
    shopkeeper.category = category
    shopkeeper.address = address

    if latitude is not None:
        shopkeeper.latitude, shopkeeper.longitude = latitude, longitude
        shopkeeper.location_source = "gps"
        # Jobs without an exact position of their own move to the shop's GPS position
        db.query(Job).filter(
            Job.shopkeeper_id == shopkeeper.id,
            or_(Job.location_source.is_(None), Job.location_source == "address"),
        ).update({"latitude": latitude, "longitude": longitude, "location_source": "gps"},
                 synchronize_session=False)
    elif shopkeeper.location_source == "gps" or address_changed or shopkeeper.latitude is None:
        # GPS removed or address changed: work it out again from the address
        shopkeeper.latitude = shopkeeper.longitude = shopkeeper.location_source = None
        background.add_task(fill_shop_location, shopkeeper.id)

    db.commit()
    db.refresh(shopkeeper)
    return {"message": "Profile updated", "user": shopkeeper.to_dict()}


@router.delete("/me")
def delete_my_account(shopkeeper: Shopkeeper = Depends(require_shopkeeper), db: Session = Depends(get_db)):
    """Permanently deletes the shop, its photos, its jobs (with their applications) and its logins."""
    for job in db.query(Job).filter(Job.shopkeeper_id == shopkeeper.id):
        db.delete(job)  # also deletes the job's applications
    db.query(UserSession).filter(UserSession.role == "shopkeeper", UserSession.user_id == shopkeeper.id).delete()
    photos = list(shopkeeper.photos)
    db.delete(shopkeeper)
    db.commit()
    for photo in photos:
        delete_photo_file(photo)
    return {"message": "Account deleted"}


@router.post("/me/verification")
def submit_bill(
    background: BackgroundTasks,
    electricity_company: str = Form(...),
    consumer_number: str = Form(...),
    bill: UploadFile = File(...),
    rent_agreement: Optional[UploadFile] = File(None),
    shopkeeper: Shopkeeper = Depends(require_shopkeeper),
    db: Session = Depends(get_db)
):
    """Upload an electricity bill (and, for a rented shop, the rent agreement) to verify
    the shop: first time, or again after a rejection."""
    if len(shopkeeper.photos) < MIN_PHOTOS:
        raise HTTPException(status_code=400, detail=f"Please add {MIN_PHOTOS} or {MAX_PHOTOS} photos of your shop.")
    electricity_company, consumer_number = check_bill_fields(electricity_company, consumer_number)
    bill_file = read_document(bill)
    agreement_file = read_document(rent_agreement, "rent agreement") if rent_agreement else None
    start_check(db, shopkeeper, electricity_company, consumer_number)
    db.commit()
    db.refresh(shopkeeper)
    background.add_task(run_check, shopkeeper.id, bill_file, agreement_file)
    return {"message": "Bill received. Checking it now.", "user": shopkeeper.to_dict()}


@router.post("/me/photos")
def add_shop_photos(
    photos: list[UploadFile] = File(...),
    shopkeeper: Shopkeeper = Depends(require_shopkeeper),
    db: Session = Depends(get_db)
):
    if len(shopkeeper.photos) + len(photos) > MAX_PHOTOS:
        raise HTTPException(status_code=400, detail=f"You can have at most {MAX_PHOTOS} photos. Remove one first.")
    save_photos(shopkeeper, read_photos(photos))
    db.commit()
    db.refresh(shopkeeper)
    return {"message": "Photos added", "user": shopkeeper.to_dict()}


@router.delete("/me/photos/{photo_id}")
def delete_shop_photo(
    photo_id: int,
    shopkeeper: Shopkeeper = Depends(require_shopkeeper),
    db: Session = Depends(get_db)
):
    photo = next((p for p in shopkeeper.photos if p.id == photo_id), None)
    if not photo:
        raise HTTPException(status_code=404, detail="Photo not found.")
    if len(shopkeeper.photos) <= MIN_PHOTOS:
        raise HTTPException(status_code=400, detail=f"Your shop needs at least {MIN_PHOTOS} photos. Add a new one before removing this one.")
    shopkeeper.photos.remove(photo)
    db.commit()
    delete_photo_file(photo)
    db.refresh(shopkeeper)
    return {"message": "Photo removed", "user": shopkeeper.to_dict()}


def _check_business_fields(shop_name: str, owner_name: str, category: str, address: str):
    shop_name, owner_name, category, address = shop_name.strip(), owner_name.strip(), category.strip(), address.strip()
    if not shop_name:
        raise HTTPException(status_code=400, detail="Please enter your shop name.")
    if not owner_name:
        raise HTTPException(status_code=400, detail="Please enter the owner's name.")
    if not category:
        raise HTTPException(status_code=400, detail="Please select a business category.")
    if not address:
        raise HTTPException(status_code=400, detail="Please enter your shop address.")
    return shop_name[:150], owner_name[:100], category[:100], address[:300]
