# LocalJob Portal

A local job portal. **Workers** find jobs near them and **shopkeepers** post jobs for their business.
The UI is available in English, Hindi and Marathi.

- `backend/`: FastAPI + SQLAlchemy + SQLite (`nearjob.db`)
- `frontend/`: React 19 + Vite + Tailwind CSS

## Running locally

**Backend** (http://localhost:8000, API docs at http://localhost:8000/docs)

```bash
cd backend
python -m venv env              # first time only
env\Scripts\activate            # Windows (macOS/Linux: source env/bin/activate)
pip install -r requirements.txt # first time only
fastapi dev main.py
```

**Frontend** (http://localhost:5173)

```bash
cd frontend
npm install                     # first time only
npm run dev
```

Run both at the same time. The backend only accepts requests from `localhost:5173` (CORS).

## Phone login (SMS OTP)

Accounts use an Indian **mobile number**, not email. Registration and login both use a 6-digit
code sent by SMS through **Twilio Verify** (`backend/sms_service.py`, `backend/otp.py`).
Twilio makes, sends and checks the code, and handles India's SMS (DLT) rules.

- **Real SMS:** add `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN` and `TWILIO_VERIFY_SERVICE_SID` to
  `backend/.env` (the steps are in `backend/.env.example`) and restart the backend. A Twilio
  trial account can only text numbers you add as Verified Caller IDs in the Twilio console.
  Never share or commit the `.env` file.
- **Test mode (no Twilio keys yet):** the code is printed in the backend terminal instead:
  look for `[TEST MODE] OTP for ...`. The website shows a yellow "Test mode" note.
- After a shopkeeper **accepts** an applicant, both see each other's number with "Call" and
  "WhatsApp" buttons. Before that, numbers stay hidden.

**Database:** the switch from email to phone needs a new database. The old one was kept as
`backend/nearjob.email-backup.db`. If the backend says "This database is from before phone
login", rename `backend/nearjob.db` and start it again.

## Shop verification (electricity bill + shop photos)

Workers only see jobs from **verified** shops, so fake shops can't post jobs.

- Shopkeeper sign-up asks only for the shop name, owner, mobile number, type of business and
  address. Their dashboard then shows **"Verify my shop"**, which opens `/verify`.
- At `/verify` the shopkeeper adds **2 or 3 shop photos** and their **electricity bill**
  (photo or PDF, plus the electricity company and consumer number). The bill proves the shop's exact location.
- **Rented shops** tick "My shop is rented" and also upload their **rent agreement**, because their bill is
  usually in the landlord's name. The agreement proves the shopkeeper runs the shop.
- Claude (Anthropic API) reads the documents in the background (`backend/bill_check.py`). Our own rules then
  decide:
  - Bill: the consumer number must match, the bill must be from the last 3 months, the address must match the
    shop, there must be no signs of editing, and the bill must not already be used by another shop.
  - Owner: the bill's name must match the owner or shop. For a rented shop, the agreement's tenant must match
    the owner, its landlord must match the bill's name, its address must match the shop, and it must not have ended.
  - A shop gets 5 checks a day.
- If any rule fails, the shopkeeper sees the reason on their dashboard and uploads again at `/verify`.
  Their jobs stay hidden from workers until the shop is verified.
- Changing the shop name, owner name or address later means the shop has to be verified again.
- **The bill and rent agreement are never saved**: they're only kept in memory while they're checked. Only the company name and
  consumer number are kept. Shop photos are public (workers see them on job posts) and are saved in
  `backend/uploads/shop_photos/`, with the phone's hidden photo data (including GPS) removed.

**Setup:** put an Anthropic API key in `backend/.env` as `ANTHROPIC_API_KEY=...` (see `.env.example`)
and restart the backend. Without it, every bill check fails and shows "try again".

## Website flow

```
                          Home page
        ┌───────────────────┼─────────────────────┐
        │                   │                     │
   "Find Jobs" card    "Post Job" card     Navbar Login / Register
   "Build My Profile"       │                     │
        │                   │              Choose account type
        ▼                   ▼              (Worker / Shopkeeper)
 Worker Registration  Shopkeeper Registration     │
        │                   │                     │
        ▼                   ▼                     │
 Worker Dashboard     Shopkeeper Dashboard        │
                                          ┌───────┴────────┐
                                          ▼                ▼
                                    Worker Login    Shopkeeper Login
                                    (phone + OTP)    (phone + OTP)
                                          │                │
                                          ▼                ▼
                                   Worker Dashboard  Shopkeeper Dashboard

Registration also asks for an SMS code before the account is created.
A new shop's jobs stay hidden until the shop is verified at /verify.
```

| Page | URL |
|---|---|
| Home | `/` |
| Choose Worker / Shopkeeper | `/login`, `/register` |
| Login | `/login/worker`, `/login/shopkeeper` |
| Registration | `/register/worker`, `/register/shopkeeper` |
| Dashboard (logged-in users only) | `/dashboard` |
| Edit your profile | `/profile/edit` |
| All jobs with search and filters | `/jobs` (e.g. `/jobs?category=Delivery&gender=women`) |
| One job with full description | `/jobs/:id` |
| Post / edit a job (shopkeepers only) | `/jobs/new`, `/jobs/:id/edit` |
| Applicants for a job (job owner only) | `/jobs/:id/applicants` |
| Verify the shop with an electricity bill (shopkeepers only) | `/verify` |

After login or registration the user stays logged in for 30 days, even after a page refresh,
until they click Logout. Logged-in users who open a login or register page are sent to their dashboard.

Every screen has a "Cancel & Go Back" link back to the home page. The language switch (EN / HI / MR) is in the navbar.

## Progress

| Feature | Status |
|---|---|
| Home page, job cards, translations | Done |
| Worker / Shopkeeper registration (form + API + database) | Done |
| Worker / Shopkeeper dashboards | Done |
| Phone number login with SMS code (Twilio Verify), stays logged in after refresh | Done |
| Page URLs (Back button, refresh, bookmarks work) | Done |
| Post, edit, close/reopen, delete jobs (shopkeeper) | Done |
| Latest open jobs on home page and worker dashboard | Done |
| "Who can apply" on jobs (anyone / women preferred / men preferred) | Done |
| Jobs page with search and filters, job details page | Done |
| Apply for a job, withdraw, see status (worker) | Done |
| See applicants, accept / reject (shopkeeper); phone numbers shared only after accept | Done |
| Edit profile (worker and shopkeeper; phone number and Aadhaar locked) | Done |
| GPS: shop/job location, distance on jobs, nearest first, within 2/5/10/25 km | Done |
| Approximate distance from typed addresses / area / pincode when GPS isn't shared | Done |
| Full English / Hindi / Marathi on every page (simple everyday language) | Done |
| Shop verification with electricity bill (checked by Claude); jobs hidden until verified | Done |
| 2–3 shop photos (added at `/verify`), shown to workers on job cards and job pages | Done |
| Profile icon menu: My profile, Edit profile, Logout, Delete account | Done |
| Backend tests: login, OTP, permissions, shop verification | Done |

## Tests

The backend has automated tests in `backend/tests/` for login, OTP codes, permissions and
shop verification. They use a throwaway database and never send an SMS, call Claude or look
up addresses, so they're free and safe to run any time.

```bash
cd backend
env\Scripts\activate
pip install -r requirements-dev.txt   # first time only
python -m pytest
```

**Translations** live in `frontend/src/i18n/` (`en.js`, `hi.js`, `mr.js`). To change a word,
edit it in all three files under the same key. Categories, work types and statuses are saved
in English in the database and only translated on screen, so search and filters work in every language.
Server error messages are translated through `i18n/serverMessages.js`.

**Approximate locations:** when there's no GPS, the backend looks the address up with
OpenStreetMap's free Nominatim service (`backend/geocode.py`), only if it has a pincode or at
least "area, city". Distances from these show as "about 3 km". Nominatim allows 1 request per
second, so a busy live site should switch to a paid geocoding service.

**About GPS:** browsers only share location on `localhost` or on an `https://` site,
so the live website must use HTTPS. A worker's own location is kept only in their
browser; shop and job locations are saved on the server.
