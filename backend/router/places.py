from fastapi import APIRouter, HTTPException

from geocode import search_place

router = APIRouter(prefix="/geo", tags=["Location"])


@router.get("/search")
def search(q: str):
    """Area name or pincode -> rough position, for people who don't share GPS.
    Returns the matched place name so the person can check it's right."""
    q = q.strip()
    if not 3 <= len(q) <= 100:
        raise HTTPException(status_code=400, detail="Please type your area or pincode.")
    found = search_place(q)
    if not found:
        raise HTTPException(status_code=404, detail="Place not found. Try your area and city, or your pincode.")
    lat, lng, name = found
    return {"lat": round(lat, 3), "lng": round(lng, 3), "name": name}
