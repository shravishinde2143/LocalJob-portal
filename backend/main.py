from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from sqlalchemy import inspect, text
from database import engine
import bill_check
import models
from photos import PHOTO_DIR
from router import worker, shopkeeper, auth, job, application, places
from locations import start_backfill

app = FastAPI()

# Allow the React dev server (Vite) to call this API
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Create tables
models.Base.metadata.create_all(bind=engine)

# create_all does not change existing tables, so update the workers table here
worker_columns = [c["name"] for c in inspect(engine).get_columns("workers")]

# Accounts log in with a phone number since the switch from email. A database from before
# that has no phone column and can't be updated in place: start a new one instead.
if "phone" not in worker_columns:
    raise RuntimeError(
        "This database is from before phone login (it has no 'phone' column). "
        "Rename backend/nearjob.db (for example to nearjob.email-backup.db) and start the backend again."
    )
with engine.begin() as conn:
    if "pan" in worker_columns:  # PAN was replaced by Aadhaar
        conn.execute(text("ALTER TABLE workers DROP COLUMN pan"))
    if "aadhaar_last4" not in worker_columns:
        conn.execute(text("ALTER TABLE workers ADD COLUMN aadhaar_last4 VARCHAR(4)"))

# Columns added after a table was first created
NEW_COLUMNS = [
    ("jobs", "gender_preference", "VARCHAR(10) NOT NULL DEFAULT 'any'"),
    ("jobs", "latitude", "FLOAT"),
    ("jobs", "longitude", "FLOAT"),
    ("shopkeepers", "latitude", "FLOAT"),
    ("shopkeepers", "longitude", "FLOAT"),
    ("shopkeepers", "location_source", "VARCHAR(10)"),
    ("jobs", "location_source", "VARCHAR(10)"),
    ("workers", "home_latitude", "FLOAT"),
    ("workers", "home_longitude", "FLOAT"),
    # Shops registered before the bill check start as "unsubmitted" (jobs hidden until verified)
    ("shopkeepers", "verification_status", "VARCHAR(12) NOT NULL DEFAULT 'unsubmitted'"),
    ("shopkeepers", "verification_reasons", "VARCHAR(200)"),
    ("shopkeepers", "electricity_company", "VARCHAR(100)"),
    ("shopkeepers", "consumer_number", "VARCHAR(20)"),
    ("shopkeepers", "bill_checks", "INTEGER NOT NULL DEFAULT 0"),
    ("shopkeepers", "last_bill_check_at", "DATETIME"),
]
with engine.begin() as conn:
    for table, column, ddl in NEW_COLUMNS:
        if column not in [c["name"] for c in inspect(conn).get_columns(table)]:
            conn.execute(text(f"ALTER TABLE {table} ADD COLUMN {column} {ddl}"))

    # Positions saved before location_source existed all came from GPS
    for table in ("shopkeepers", "jobs"):
        conn.execute(text(f"UPDATE {table} SET location_source = 'gps' "
                          "WHERE latitude IS NOT NULL AND location_source IS NULL"))

    # Early test accounts typed the work type by hand ("fulltime", "full time")
    conn.execute(text("UPDATE workers SET work_types = 'Full-time' "
                      "WHERE lower(replace(replace(work_types, '-', ''), ' ', '')) = 'fulltime' "
                      "AND work_types != 'Full-time'"))
    conn.execute(text("UPDATE workers SET work_types = 'Part-time' "
                      "WHERE lower(replace(replace(work_types, '-', ''), ' ', '')) = 'parttime' "
                      "AND work_types != 'Part-time'"))

    # The bill is only kept in memory while it's checked, so a check cut off by a
    # restart can't finish: ask the shopkeeper to upload it again
    conn.execute(text("UPDATE shopkeepers SET verification_status = 'rejected', "
                      "verification_reasons = 'check_failed' WHERE verification_status = 'checking'"))

if not bill_check.api_key_configured():
    print("\n[BILL CHECK] ANTHROPIC_API_KEY is not set in backend/.env, so electricity bills "
          "can't be checked and new shops will stay unverified. See .env.example.\n", flush=True)

# Look up approximate positions for anything that has none yet (in the background)
start_backfill()

# Include routers
app.include_router(worker.router)
app.include_router(shopkeeper.router)
app.include_router(auth.router)
app.include_router(job.router)
app.include_router(application.router)
app.include_router(places.router)

# Shop photos are public: workers see them on job posts. (Bills are never saved.)
app.mount("/uploads/shop_photos", StaticFiles(directory=PHOTO_DIR), name="shop_photos")


@app.get("/")
def root():
    return {"message": "Backend running"}
