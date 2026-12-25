from sqlalchemy import Column, Integer, String, DateTime, Float, ForeignKey, UniqueConstraint
from sqlalchemy.orm import relationship
from database import Base

class Worker(Base):
    __tablename__ = "workers"

    id = Column(Integer, primary_key=True, index=True)
    full_name = Column(String(100), nullable=False)
    age = Column(Integer)
    experience_years = Column(Integer)
    # Login and contact: "+91" and 10 digits (see validators.validate_phone)
    phone = Column(String(13), unique=True, nullable=False, index=True)
    address = Column(String(300))
    skills = Column(String(200))
    work_types = Column(String(100))
    # Only the last 4 digits are stored; full Aadhaar numbers must not be kept
    aadhaar_last4 = Column(String(4))
    # Rough position of the worker's address (rounded to ~1 km), used to show
    # "about X km away" when they haven't shared GPS. Filled in by locations.py.
    home_latitude = Column(Float)
    home_longitude = Column(Float)

    def to_dict(self):
        return {
            "id": self.id,
            "full_name": self.full_name,
            "age": self.age,
            "experience_years": self.experience_years,
            "phone": self.phone,
            "address": self.address,
            "skills": self.skills,
            "work_types": self.work_types,
            "aadhaar_last4": self.aadhaar_last4,
            "home_latitude": self.home_latitude,
            "home_longitude": self.home_longitude,
        }


class Shopkeeper(Base):
    __tablename__ = "shopkeepers"

    id = Column(Integer, primary_key=True, index=True)
    shop_name = Column(String(150), nullable=False)
    owner_name = Column(String(100), nullable=False)
    # Login and contact: "+91" and 10 digits (see validators.validate_phone)
    phone = Column(String(13), unique=True, nullable=False, index=True)
    category = Column(String(100))
    address = Column(String(300))
    # Map position of the shop (used for "jobs near me")
    latitude = Column(Float)
    longitude = Column(Float)
    # "gps" (exact, from the shopkeeper's phone) or "address" (approximate)
    location_source = Column(String(10))

    # Shop check with an electricity bill (see bill_check.py). The bill itself is never saved.
    #   unsubmitted -> checking -> verified / rejected
    # Jobs are only shown to workers once the shop is verified.
    verification_status = Column(String(12), nullable=False, default="unsubmitted")
    # Why the last check failed: comma separated codes like "old_bill,name_mismatch"
    verification_reasons = Column(String(200))
    electricity_company = Column(String(100))
    # Digits only; one bill can verify only one shop
    consumer_number = Column(String(20), index=True)
    bill_checks = Column(Integer, nullable=False, default=0)   # checks in the current 24 hours
    last_bill_check_at = Column(DateTime)

    photos = relationship("ShopPhoto", back_populates="shopkeeper", order_by="ShopPhoto.id",
                          cascade="all, delete-orphan", lazy="selectin")

    def photo_urls(self):
        return [{"id": p.id, "url": p.url()} for p in self.photos]

    def to_dict(self):
        """The shopkeeper's own view of their account."""
        return {
            "id": self.id,
            "shop_name": self.shop_name,
            "owner_name": self.owner_name,
            "phone": self.phone,
            "category": self.category,
            "address": self.address,
            "latitude": self.latitude,
            "longitude": self.longitude,
            "location_source": self.location_source,
            "photos": self.photo_urls(),
            "verification_status": self.verification_status,
            "verification_reasons": self.verification_reasons.split(",") if self.verification_reasons else [],
            "electricity_company": self.electricity_company,
            "consumer_number": self.consumer_number,
        }


class ShopPhoto(Base):
    """A photo of the shop, shown to workers on the shop's jobs.
    The file is saved as uploads/shop_photos/<filename> (see photos.py)."""
    __tablename__ = "shop_photos"

    id = Column(Integer, primary_key=True, index=True)
    shopkeeper_id = Column(Integer, ForeignKey("shopkeepers.id"), nullable=False, index=True)
    filename = Column(String(64), nullable=False)
    created_at = Column(DateTime, nullable=False)

    shopkeeper = relationship("Shopkeeper", back_populates="photos")

    def url(self):
        return f"/uploads/shop_photos/{self.filename}"


class Job(Base):
    __tablename__ = "jobs"

    id = Column(Integer, primary_key=True, index=True)
    shopkeeper_id = Column(Integer, ForeignKey("shopkeepers.id"), nullable=False, index=True)
    title = Column(String(100), nullable=False)
    category = Column(String(50), nullable=False)
    description = Column(String(1000), nullable=False)
    work_type = Column(String(30), nullable=False)    # Full-time, Part-time, Daily Wage, Contract
    openings = Column(Integer, nullable=False, default=1)
    timing = Column(String(100))                      # e.g. "10 AM - 8 PM"
    pay_amount = Column(Integer, nullable=False)      # in rupees
    pay_period = Column(String(10), nullable=False)   # hour, day, month
    skills = Column(String(200))                      # comma separated
    location = Column(String(300), nullable=False)
    # Map position of the workplace (defaults to the shop's)
    latitude = Column(Float)
    longitude = Column(Float)
    # "gps" (exact) or "address" (approximate)
    location_source = Column(String(10))
    gender_preference = Column(String(10), nullable=False, default="any")  # any, women, men
    status = Column(String(10), nullable=False, default="open")  # open or closed
    created_at = Column(DateTime, nullable=False)

    shopkeeper = relationship("Shopkeeper")
    # Deleting a job also deletes its applications
    applications = relationship("Application", back_populates="job", cascade="all, delete-orphan")

    def to_dict(self):
        return {
            "id": self.id,
            "shopkeeper_id": self.shopkeeper_id,
            "shop_name": self.shopkeeper.shop_name,
            "shop_category": self.shopkeeper.category,
            "shop_address": self.shopkeeper.address,
            "shop_photos": self.shopkeeper.photo_urls(),
            "shop_verified": self.shopkeeper.verification_status == "verified",
            "title": self.title,
            "category": self.category,
            "description": self.description,
            "work_type": self.work_type,
            "openings": self.openings,
            "timing": self.timing,
            "pay_amount": self.pay_amount,
            "pay_period": self.pay_period,
            "skills": self.skills,
            "location": self.location,
            "latitude": self.latitude,
            "longitude": self.longitude,
            "location_source": self.location_source,
            "gender_preference": self.gender_preference,
            "status": self.status,
            "created_at": self.created_at.isoformat() + "Z",
        }


class Application(Base):
    """A worker applying for a job."""
    __tablename__ = "applications"
    __table_args__ = (UniqueConstraint("job_id", "worker_id"),)  # one application per job

    id = Column(Integer, primary_key=True, index=True)
    job_id = Column(Integer, ForeignKey("jobs.id"), nullable=False, index=True)
    worker_id = Column(Integer, ForeignKey("workers.id"), nullable=False, index=True)
    message = Column(String(500))
    status = Column(String(10), nullable=False, default="pending")  # pending, accepted, rejected
    created_at = Column(DateTime, nullable=False)
    updated_at = Column(DateTime, nullable=False)

    job = relationship("Job", back_populates="applications")
    worker = relationship("Worker")

    def _base(self):
        return {
            "id": self.id,
            "job_id": self.job_id,
            "status": self.status,
            "message": self.message,
            "created_at": self.created_at.isoformat() + "Z",
            "updated_at": self.updated_at.isoformat() + "Z",
        }

    def for_worker(self):
        """What the worker sees: the job, plus the shop's phone number once accepted."""
        data = {**self._base(), "job": self.job.to_dict()}
        if self.status == "accepted":
            data["shop_phone"] = self.job.shopkeeper.phone
        return data

    def for_shopkeeper(self):
        """What the shopkeeper sees: the worker's profile, plus phone number once accepted.
        The Aadhaar digits are never shared."""
        w = self.worker
        worker = {
            "id": w.id,
            "full_name": w.full_name,
            "age": w.age,
            "experience_years": w.experience_years,
            "address": w.address,
            "skills": w.skills,
            "work_types": w.work_types,
        }
        if self.status == "accepted":
            worker["phone"] = w.phone
        return {**self._base(), "worker": worker}


class UserSession(Base):
    """A logged-in browser. The browser keeps the token; we keep only its hash."""
    __tablename__ = "user_sessions"

    id = Column(Integer, primary_key=True, index=True)
    token_hash = Column(String(64), unique=True, nullable=False, index=True)
    role = Column(String(20), nullable=False)      # "worker" or "shopkeeper"
    user_id = Column(Integer, nullable=False)
    created_at = Column(DateTime, nullable=False)
    expires_at = Column(DateTime, nullable=False)


class PhoneOTP(Base):
    """A login code sent to a phone (see otp.py)."""
    __tablename__ = "phone_otps"

    id = Column(Integer, primary_key=True, index=True)
    phone = Column(String(13), nullable=False, index=True)
    role = Column(String(20), nullable=False)      # "worker" or "shopkeeper"
    purpose = Column(String(20), nullable=False)   # "register" or "login"
    # Hash of the code in test mode; empty when Twilio made the code (Twilio checks it).
    # The code itself is never stored.
    code_hash = Column(String(64))
    attempts = Column(Integer, default=0, nullable=False)
    created_at = Column(DateTime, nullable=False)
    expires_at = Column(DateTime, nullable=False)
