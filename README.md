# LocalJob Portal

**Find work near home. Hire from your neighbourhood.**

A local job portal where **workers** find jobs close to where they live, and **shopkeepers** post jobs for their business. Built for India: phone number login with SMS codes, English / Hindi / Marathi on every screen, and verified shops so workers stay safe from fake job posts.

![Python](https://img.shields.io/badge/Python-3.12+-3776AB?logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-0.128-009688?logo=fastapi&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![Vite](https://img.shields.io/badge/Vite-7-646CFF?logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-SQLAlchemy_2-003B57?logo=sqlite&logoColor=white)
![Tests](https://img.shields.io/badge/tests-117_passing-brightgreen)

---

## Table of Contents

1. [Project Overview](#project-overview)
2. [Problem Statement](#problem-statement)
3. [Key Features](#key-features)
4. [Technology Stack](#technology-stack)
5. [Project Architecture](#project-architecture)
6. [System Workflow](#system-workflow)
7. [Folder Structure](#folder-structure)
8. [Prerequisites](#prerequisites)
9. [Installation](#installation)
10. [Environment Variables](#environment-variables)
11. [How to Run the Project](#how-to-run-the-project)
12. [API Documentation](#api-documentation)
13. [Screenshots](#screenshots)
14. [Database Structure](#database-structure)
15. [AI Model Details](#ai-model-details)
16. [Testing](#testing)
17. [Future Improvements](#future-improvements)
18. [Challenges and Solutions](#challenges-and-solutions)
19. [Author](#author)
20. [Repository](#repository)
21. [License](#license)

---

## Project Overview

LocalJob Portal connects two groups who usually find each other only by word of mouth:

- **Workers** (shop helpers, cashiers, cooks, delivery riders, cleaners, security guards and more) browse jobs, see how far each one is from home, and apply in a few taps.
- **Shopkeepers** post jobs, review applicants, and accept or reject them. Phone numbers are shared only after a shopkeeper accepts, so both sides can then call or WhatsApp each other.

Every shop is verified before its jobs become visible: the shopkeeper uploads shop photos and an electricity bill, and **Claude (Anthropic's AI)** reads the bill while the app's own rules decide whether the shop is real.

## Problem Statement

Local, everyday jobs in Indian towns and cities are mostly filled informally, through a board outside the shop or a friend of a friend. That creates real problems:

- **Workers can't see what's available nearby**, so they miss jobs a short walk away or travel far for low pay.
- **Most job sites don't fit these users.** They expect an email address, a CV and English, while many workers use a phone number and WhatsApp and are more comfortable in Hindi or Marathi.
- **Fake job posts put workers at risk**, especially women, when anyone can post a job under any shop name.
- **Small shops have no simple way to hire** people from their own area.

LocalJob Portal solves this with phone-based sign-up, distance-sorted job search, three languages, and verified shops.

## Key Features

**For workers**
- Sign up and log in with a mobile number and a 6-digit SMS code (no password, no email)
- Browse and search jobs with filters: category, work type, "women preferred" / "men preferred" / anyone
- See the distance to every job; sort nearest first or limit to 2 / 5 / 10 / 25 km
- Share GPS, or type an area or pincode for an approximate location
- Apply with an optional message, withdraw a pending application, and track its status
- After being accepted, call or WhatsApp the shop in one tap

**For shopkeepers**
- Quick sign-up: shop name, owner, mobile number, type of business and address
- Post, edit, close, reopen and delete jobs
- Review applicants and accept or reject them; see a worker's number only after accepting
- Verify the shop with 2–3 photos and an electricity bill (a rent agreement for rented shops)

**Trust, safety and privacy**
- Jobs from unverified shops are hidden from workers
- Changing the shop name, owner or address after verification requires a new check
- Electricity bills and rent agreements are checked in memory and **never saved**
- Hidden photo data (including GPS) is removed from uploaded shop photos
- Only the last 4 digits of a worker's Aadhaar number are stored
- Login codes and session tokens are stored only as hashes

**Accessibility**
- Full English, Hindi (हिंदी) and Marathi (मराठी) on every screen, in simple everyday words
- Mobile-first design for phone users

## Technology Stack

| Layer | Technology |
|---|---|
| Frontend | React 19, React Router 7, Vite 7, Tailwind CSS 4, Axios |
| Backend | Python, FastAPI 0.128, Uvicorn, Pydantic |
| Database | SQLite with SQLAlchemy 2.0 ORM |
| SMS login codes | Twilio Verify |
| Shop verification (AI) | Anthropic Claude API (structured outputs) |
| Maps and geocoding | Browser Geolocation API, OpenStreetMap Nominatim |
| Image processing | Pillow |
| Testing | pytest, FastAPI TestClient |
| Code quality | ESLint |

## Project Architecture

```mermaid
flowchart LR
    subgraph Client["Browser (phone or desktop)"]
        UI["React app<br/>Vite + Tailwind<br/>EN / HI / MR"]
    end

    subgraph Server["FastAPI backend"]
        API["REST API<br/>routers: auth, workers,<br/>shopkeepers, jobs,<br/>applications, geo"]
        OTP["otp.py<br/>codes, limits, expiry"]
        BILL["bill_check.py<br/>background shop check"]
        GEO["geocode.py<br/>approximate locations"]
        DB[("SQLite<br/>nearjob.db")]
        FILES[["uploads/shop_photos"]]
    end

    TWILIO["Twilio Verify<br/>(SMS codes)"]
    CLAUDE["Anthropic Claude API<br/>(reads bills)"]
    OSM["OpenStreetMap<br/>Nominatim"]

    UI -- "HTTPS / JSON<br/>Bearer token" --> API
    API --> OTP --> TWILIO
    API --> BILL --> CLAUDE
    API --> GEO --> OSM
    API --> DB
    BILL --> DB
    API --> FILES
```

## System Workflow

### Overall user journey

```mermaid
flowchart TD
    H[Home page] --> FJ["Find Jobs"]
    H --> PJ["Post a Job"]
    H --> R["Register / Login"]

    R --> W["Worker"]
    R --> S["Shopkeeper"]

    W --> WO["Mobile number + SMS code"] --> WD["Worker dashboard"]
    WD --> BJ["Browse jobs by distance"] --> AP["Apply"] --> WT["Wait for shopkeeper"]
    WT -->|Accepted| CW["Call / WhatsApp the shop"]

    S --> SO["Mobile number + SMS code"] --> SD["Shopkeeper dashboard"]
    SD --> V["Verify shop: photos + electricity bill"]
    V -->|Verified| JV["Jobs visible to workers"]
    SD --> P["Post jobs"] --> RV["Review applicants"] -->|Accept| CS["Call / WhatsApp the worker"]
```

### Login with an SMS code

```mermaid
sequenceDiagram
    actor U as User
    participant F as React app
    participant B as FastAPI
    participant T as Twilio Verify

    U->>F: Enter mobile number
    F->>B: POST /auth/send-otp
    B->>T: Start verification (SMS)
    T-->>U: SMS with 6-digit code
    U->>F: Enter code
    F->>B: POST /auth/login
    B->>T: Check code
    T-->>B: approved
    B-->>F: Session token (valid 30 days)
```

### Shop verification

```mermaid
sequenceDiagram
    actor S as Shopkeeper
    participant B as FastAPI
    participant C as Claude API

    S->>B: Upload photos + electricity bill (/verify)
    B-->>S: Status "checking"
    B->>C: Bill (+ rent agreement) and shop details
    C-->>B: Structured reading (name, address, date, consumer no.)
    B->>B: Apply rules (match, age, edits, duplicates)
    B-->>S: "verified" (jobs go live) or "rejected" with reasons
```

## Folder Structure

```
LocalJob_portal/
├── backend/
│   ├── main.py               # App setup, CORS, table creation, routers
│   ├── config.py             # Loads backend/.env
│   ├── database.py           # SQLAlchemy engine and sessions
│   ├── models.py             # Database tables
│   ├── sessions.py           # Login tokens, role checks (worker / shopkeeper)
│   ├── otp.py                # 6-digit codes: limits, expiry, attempts
│   ├── sms_service.py        # Twilio Verify connection
│   ├── bill_check.py         # Shop verification with Claude + rules
│   ├── photos.py             # Shop photo checks, resizing, EXIF removal
│   ├── validators.py         # Phone and Aadhaar checks
│   ├── geo.py, geocode.py    # Distances and address lookup
│   ├── locations.py          # Background location filling
│   ├── router/               # API endpoints
│   │   ├── auth.py  worker.py  shopkeeper.py
│   │   └── job.py  application.py  places.py
│   ├── tests/                # pytest suite (117 tests)
│   ├── requirements.txt
│   ├── requirements-dev.txt
│   └── .env.example          # Template for secret keys
├── frontend/
│   ├── src/
│   │   ├── App.jsx           # Routes and login state
│   │   ├── components/       # Forms, dashboards, cards, OTP screen
│   │   ├── pages/            # Jobs, job details, post job, profile, verify
│   │   ├── i18n/             # en.js, hi.js, mr.js translations
│   │   └── services/api.js   # All calls to the backend
│   ├── package.json
│   └── vite.config.js
├── docs/screenshots/
└── README.md
```

## Prerequisites

- **Python** 3.12 or newer
- **Node.js** 20 or newer (with npm)
- **Git**
- Optional, for real SMS: a **Twilio** account with a Verify service
- Optional, for shop verification: an **Anthropic API key**

Without the optional keys the app still runs: login codes are printed in the backend terminal (test mode), and shop checks report "try again".

## Installation

```bash
git clone https://github.com/shravishinde2143/LocalJob-portal.git
cd LocalJob-portal
```

**Backend**

```bash
cd backend
python -m venv env
env\Scripts\activate          # Windows
# source env/bin/activate     # macOS / Linux
pip install -r requirements.txt
```

**Frontend**

```bash
cd frontend
npm install
```

## Environment Variables

Copy `backend/.env.example` to `backend/.env` and fill in the values. Never commit `.env`; it is listed in `.gitignore`.

| Variable | Required | Where to find it |
|---|---|---|
| `TWILIO_ACCOUNT_SID` | For real SMS | Twilio Console home page (starts with `AC`) |
| `TWILIO_AUTH_TOKEN` | For real SMS | Twilio Console home page |
| `TWILIO_VERIFY_SERVICE_SID` | For real SMS | Twilio Console → Verify → Services (starts with `VA`) |
| `ANTHROPIC_API_KEY` | For shop verification | [platform.claude.com](https://platform.claude.com/settings/keys) |

> **Twilio trial accounts** can only send codes to numbers added under *Phone Numbers → Manage → Verified Caller IDs*.

## How to Run the Project

Run the backend and frontend at the same time, in two terminals.

**Terminal 1: backend** (http://localhost:8000)

```bash
cd backend
env\Scripts\activate
fastapi dev main.py
```

**Terminal 2: frontend** (http://localhost:5173)

```bash
cd frontend
npm run dev
```

Open **http://localhost:5173**. In test mode (no Twilio keys), look for `[TEST MODE] OTP for ...` in the backend terminal to get the login code.

> Browsers share GPS only on `localhost` or `https://` sites, so a live deployment must use HTTPS.

## API Documentation

Interactive docs (Swagger UI) are available at **http://localhost:8000/docs** while the backend runs.
Requests send form data; protected routes need the header `Authorization: Bearer <token>`.

**Auth**

| Method | Endpoint | Access | Description |
|---|---|---|---|
| POST | `/auth/send-otp` | Public | Send a 6-digit code to a phone (`register` or `login`) |
| POST | `/auth/login` | Public | Log in with phone + code; returns a token |
| GET | `/auth/me` | Logged in | Current user and role |
| POST | `/auth/logout` | Logged in | End this session |

**Workers**

| Method | Endpoint | Access | Description |
|---|---|---|---|
| POST | `/workers/register` | Public | Create a worker account (needs the code) |
| PUT | `/workers/me` | Worker | Edit profile |
| DELETE | `/workers/me` | Worker | Delete account and applications |

**Shopkeepers**

| Method | Endpoint | Access | Description |
|---|---|---|---|
| POST | `/shopkeepers/register` | Public | Create a shop account (basic details + code) |
| PUT | `/shopkeepers/me` | Shopkeeper | Edit shop details |
| DELETE | `/shopkeepers/me` | Shopkeeper | Delete shop, jobs and photos |
| POST | `/shopkeepers/me/verification` | Shopkeeper | Upload electricity bill (and rent agreement) |
| POST | `/shopkeepers/me/photos` | Shopkeeper | Add shop photos (2–3 in total) |
| DELETE | `/shopkeepers/me/photos/{id}` | Shopkeeper | Remove a photo |

**Jobs**

| Method | Endpoint | Access | Description |
|---|---|---|---|
| GET | `/jobs` | Public | Open jobs from verified shops; search, filters, distance |
| GET | `/jobs/mine` | Shopkeeper | Own jobs with applicant counts |
| GET | `/jobs/{id}` | Public | One job |
| POST | `/jobs` | Shopkeeper | Post a job |
| PUT | `/jobs/{id}` | Job owner | Edit a job |
| PATCH | `/jobs/{id}/status` | Job owner | Close or reopen |
| DELETE | `/jobs/{id}` | Job owner | Delete a job |

**Applications**

| Method | Endpoint | Access | Description |
|---|---|---|---|
| POST | `/jobs/{id}/apply` | Worker | Apply for a job |
| GET | `/applications/mine` | Worker | Own applications |
| DELETE | `/applications/{id}` | Worker | Withdraw a pending application |
| GET | `/jobs/{id}/applications` | Job owner | Applicants for a job |
| PATCH | `/applications/{id}/status` | Job owner | Accept, reject, or move back to pending |

**Location**

| Method | Endpoint | Access | Description |
|---|---|---|---|
| GET | `/geo/search?q=` | Public | Area name or pincode → approximate position |

## Screenshots

| Home page | Home page in Hindi |
|---|---|
| ![Home page](docs/screenshots/home.jpg) | ![Home page in Hindi](docs/screenshots/home-hindi.jpg) |

| Shopkeeper registration | Worker login with mobile number |
|---|---|
| ![Shopkeeper registration](docs/screenshots/shopkeeper-registration.jpg) | ![Worker login](docs/screenshots/worker-login.jpg) |

**Job search results**

![Job search results](docs/screenshots/jobs.jpg)

## Database Structure

```mermaid
erDiagram
    SHOPKEEPERS ||--o{ JOBS : posts
    SHOPKEEPERS ||--o{ SHOP_PHOTOS : has
    JOBS ||--o{ APPLICATIONS : receives
    WORKERS ||--o{ APPLICATIONS : sends

    WORKERS {
        int id PK
        string full_name
        int age
        int experience_years
        string phone UK
        string address
        string skills
        string work_types
        string aadhaar_last4
        float home_latitude
        float home_longitude
    }
    SHOPKEEPERS {
        int id PK
        string shop_name
        string owner_name
        string phone UK
        string category
        string address
        float latitude
        float longitude
        string verification_status
        string verification_reasons
        string electricity_company
        string consumer_number
        int bill_checks
    }
    SHOP_PHOTOS {
        int id PK
        int shopkeeper_id FK
        string filename
    }
    JOBS {
        int id PK
        int shopkeeper_id FK
        string title
        string category
        string work_type
        int openings
        int pay_amount
        string pay_period
        string location
        float latitude
        float longitude
        string gender_preference
        string status
    }
    APPLICATIONS {
        int id PK
        int job_id FK
        int worker_id FK
        string message
        string status
    }
```

Two supporting tables are not drawn above:
- **`user_sessions`**: login sessions (token hash, role, user id, expiry)
- **`phone_otps`**: pending codes (phone, role, purpose, attempts, expiry)

A worker can apply to a job only once (unique `job_id` + `worker_id`).

## AI Model Details

Shop verification uses **Claude** (`claude-opus-5-5`) through the Anthropic API. This is not a trained ML model: it uses a hosted AI model to read documents, plus the app's own rules to make the decision.

| Step | What happens |
|---|---|
| Input | Electricity bill (photo or PDF), optional rent agreement, and the details the shopkeeper typed |
| Pre-processing | Images are rotated upright, resized to at most 2400 px and converted to JPEG, all in memory |
| AI reading | Claude returns a **structured output** (Pydantic schema): company, consumer number, name, address, bill date, whether the name and address match, and signs of editing |
| Decision rules | The bill must be an electricity bill, readable, have a matching consumer number, be from the last 3 months, match the shop address, show no edits, and not already verify another shop. The owner is proven by the bill's name, or for rented shops by a valid rent agreement linking tenant and landlord |
| Output | `verified`, or `rejected` with reason codes the website translates into all 3 languages |
| Limits | 5 checks per shop per day (each is a paid API call); failed API calls aren't counted |
| Privacy | Documents are never written to disk or the database |
| Safety | Text inside a document is treated as data; a document that addresses the checker is marked suspicious |

## Testing

The backend has **117 automated tests** (pytest) covering:

| Area | Tests | Examples |
|---|---|---|
| OTP codes | 33 | Phone number formats, wrong-code limit, expiry, one-time use, resend wait, Twilio success and failure |
| Login | 15 | Registration, login, logout, 30-day session expiry, hashed tokens, account deletion |
| Permissions | 26 | Logged-out access, worker vs shopkeeper actions, other users' jobs and applications, phone shared only after accept |
| Shop verification | 43 | Hidden jobs until verified, photo and bill rules, daily limit, duplicate bills, every bill and rent-agreement rule |

The tests use a throwaway database and fake the SMS, AI and map services, so they are free and safe to run.

```bash
cd backend
env\Scripts\activate
pip install -r requirements-dev.txt
python -m pytest
```

Frontend linting: `cd frontend && npm run lint`

## Future Improvements

- **Notifications**: SMS or WhatsApp alerts when an application is accepted
- **Database migrations** with Alembic, and PostgreSQL for production
- **Rate limiting** per visitor on code requests, and not revealing whether a number is registered
- **Background job queue** (e.g. Celery or RQ) so shop checks survive a server restart
- **Worker verification** through a proper KYC provider
- **Deployment** with HTTPS, a paid geocoding service, and CI that runs the tests on every push
- **Frontend tests** and a mobile app (PWA)
- Ratings and reviews after a job is completed

## Challenges and Solutions

| Challenge | Solution |
|---|---|
| Many target users don't use email | Switched to mobile number login with SMS codes and contact by phone / WhatsApp |
| India's SMS rules (DLT registration) make sending OTPs hard | Used **Twilio Verify**, which handles the registration and code checking |
| Fake shops could post jobs and put workers at risk | Jobs stay hidden until the shop passes an electricity bill check read by Claude and judged by strict rules |
| Rented shops' bills are in the landlord's name | Added an optional rent agreement check linking tenant, landlord and address |
| Bills are sensitive documents | Checked only in memory and never stored; only the company and consumer number are kept |
| Phone photos contain hidden GPS data | Every shop photo is re-saved, which removes EXIF data |
| Workers who don't share GPS still need distances | Approximate locations from the address or pincode via OpenStreetMap, labelled "about X km" |
| Free geocoding allows only 1 request per second | Lookups run in the background after saving, with caching |
| Search and filters must work in every language | Categories and statuses are stored in English and translated only on screen |
| A long sign-up form made shopkeepers give up | Sign-up asks only basic details; verification happens afterwards from the dashboard |

## Author

**Shravani Shinde**
GitHub: [@shravishinde2143](https://github.com/shravishinde2143)

## Repository

**https://github.com/shravishinde2143/LocalJob-portal**

Issues and suggestions are welcome through [GitHub Issues](https://github.com/shravishinde2143/LocalJob-portal/issues).

## License

**Copyright © 2026 Shravani Shinde. All rights reserved.**

The source code is shared for viewing and evaluation only. No permission is granted to copy, modify, distribute or use it, in whole or in part, without written permission from the author.
