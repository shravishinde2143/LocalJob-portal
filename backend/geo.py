import math
from typing import Optional

from fastapi import HTTPException

EARTH_RADIUS_KM = 6371.0
KM_PER_DEGREE = 111.0  # roughly, for latitude


def distance_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    """Straight-line ("as the crow flies") distance between two GPS points."""
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = p2 - p1
    dl = math.radians(lng2 - lng1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * EARTH_RADIUS_KM * math.asin(math.sqrt(a))


def bounding_box(lat: float, lng: float, km: float):
    """(min_lat, max_lat, min_lng, max_lng) around a point; a quick first filter
    before the exact distance check."""
    d_lat = km / KM_PER_DEGREE
    d_lng = km / (KM_PER_DEGREE * max(math.cos(math.radians(lat)), 0.01))
    return lat - d_lat, lat + d_lat, lng - d_lng, lng + d_lng


def check_coordinates(latitude: Optional[float], longitude: Optional[float]):
    """Both or neither must be given, and they must be real GPS values."""
    if (latitude is None) != (longitude is None):
        raise HTTPException(status_code=400, detail="Location is incomplete. Please set it again.")
    if latitude is not None and not (-90 <= latitude <= 90 and -180 <= longitude <= 180):
        raise HTTPException(status_code=400, detail="Invalid location.")
    return latitude, longitude
