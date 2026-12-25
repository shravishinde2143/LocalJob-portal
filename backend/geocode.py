"""Approximate map positions from typed addresses, using OpenStreetMap's free
Nominatim search (https://nominatim.org). Used when someone hasn't shared GPS.

Careful by design: a wrong place is worse than none (e.g. "khopi" alone matches a
village in Uttarakhand). So an address is only used if it has a 6-digit pincode,
or at least "area, city"; city-wide matches are rejected as too rough.

Nominatim's rules: at most 1 request per second and a clear User-Agent. For a busy
live site, switch to a paid geocoding service or a self-hosted Nominatim.
"""
import json
import re
import threading
import time
import urllib.parse
import urllib.request

NOMINATIM_URL = "https://nominatim.openstreetmap.org/search"
USER_AGENT = "LocalJob/1.0 (local job portal)"
MIN_PLACE_RANK = 17  # 16 = whole city (too rough); 17+ = area / street level

_lock = threading.Lock()
_last_request = [0.0]
_cache = {}

PINCODE = re.compile(r"\b([1-9]\d{5})\b")
# "shop no 02", "flat 4b", "h.no. 12", "plot 7", "2nd floor"... carry no location
NOISE = re.compile(
    r"\b(?:shop|flat|house|h\.?\s?no|room|plot|office|gala|unit|no|number|bldg|building)\b\.?\s*[-#:]?\s*\w*"
    r"|\b\d+(?:st|nd|rd|th)?\s*floor\b|\b\d{1,4}[a-z]?\b",
    re.IGNORECASE,
)


def _search(params: dict):
    """One Nominatim request (cached, max 1/second). Returns the first result or None."""
    key = json.dumps(params, sort_keys=True)
    if key in _cache:
        return _cache[key]

    with _lock:
        wait = 1.1 - (time.time() - _last_request[0])
        if wait > 0:
            time.sleep(wait)
        url = f"{NOMINATIM_URL}?{urllib.parse.urlencode({**params, 'format': 'json', 'limit': 1, 'countrycodes': 'in'})}"
        request = urllib.request.Request(url, headers={"User-Agent": USER_AGENT, "Accept-Language": "en"})
        try:
            with urllib.request.urlopen(request, timeout=8) as response:
                results = json.load(response)
        except Exception:
            return None  # network problem: don't cache, try again next time
        finally:
            _last_request[0] = time.time()

    result = results[0] if results else None
    _cache[key] = result
    return result


def _point(result):
    return (float(result["lat"]), float(result["lon"]))


def geocode_address(address: str):
    """(lat, lng) for an address typed by a user, or None if it's too vague."""
    if not address:
        return None

    pincode = PINCODE.search(address)
    if pincode:
        result = _search({"postalcode": pincode.group(1), "country": "India"})
        if result:
            return _point(result)

    # Needs at least "area, city": try the cleaned address, then drop the first part
    parts = [NOISE.sub(" ", p).strip(" -,.") for p in re.split(r"[,\n]", address)]
    parts = [re.sub(r"\s+", " ", p) for p in parts if len(p) >= 3]
    for start in range(len(parts) - 1):
        result = _search({"q": ", ".join(parts[start:])})
        if result and int(result.get("place_rank", 0)) >= MIN_PLACE_RANK:
            return _point(result)
    return None


def search_place(text: str):
    """For the 'type your area or pincode' box: (lat, lng, place name) or None.
    The place name is shown so the person can check it's the right one."""
    text = text.strip()
    if not text:
        return None
    if PINCODE.fullmatch(text):
        result = _search({"postalcode": text, "country": "India"})
    else:
        result = _search({"q": text})
    if not result:
        return None
    name = ", ".join(result["display_name"].split(", ")[:3])
    return (*_point(result), name)
