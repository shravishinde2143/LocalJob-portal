// Location helpers. The visitor's own location is kept only in their browser.
//
// "Where am I" for distances can come from:
//   1. the phone's GPS                      { lat, lng }                    exact
//   2. an area / pincode the person typed   { lat, lng, approx, name }      rough
//   3. a logged-in worker's address         (home_latitude / home_longitude) rough

const MY_LOCATION_KEY = 'localjob_my_location';

// Browser error code -> translation key (see i18n "loc.err.*")
const ERROR_KEYS = { 1: 'loc.err.denied', 2: 'loc.err.unavailable', 3: 'loc.err.timeout' };

const locationError = (key) => Object.assign(new Error(key), { key });

const round6 = (n) => Math.round(n * 1e6) / 1e6;

// Asks the browser for the current position: resolves { lat, lng, accuracy (metres) }.
// Rejects with an Error whose .key is a translation key.
export const getCurrentLocation = () =>
  new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(locationError('loc.err.unsupported'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) =>
        resolve({
          lat: round6(pos.coords.latitude),
          lng: round6(pos.coords.longitude),
          accuracy: Math.round(pos.coords.accuracy),
        }),
      (err) => reject(locationError(ERROR_KEYS[err.code] || 'loc.err.generic')),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 }
    );
  });

export const loadMyLocation = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(MY_LOCATION_KEY));
    return saved && typeof saved.lat === 'number' && typeof saved.lng === 'number' ? saved : null;
  } catch {
    return null;
  }
};

// location: { lat, lng } from GPS, or { lat, lng, approx: true, name } from a typed place
export const saveMyLocation = (location) => {
  const saved = { lat: location.lat, lng: location.lng };
  if (location.approx) Object.assign(saved, { approx: true, name: location.name });
  try {
    localStorage.setItem(MY_LOCATION_KEY, JSON.stringify(saved));
  } catch {
    // Storage blocked: location is used for this visit only
  }
  return saved;
};

// Where to measure distances from: the saved location, else a worker's address
// (rough). Returns { lat, lng, approx, name? , fromAddress? } or null.
export const distanceOrigin = (saved, currentUser) => {
  if (saved) return { approx: false, ...saved };
  const user = currentUser?.role === 'worker' ? currentUser.data : null;
  if (user?.home_latitude != null) {
    return { lat: user.home_latitude, lng: user.home_longitude, approx: true, fromAddress: true };
  }
  return null;
};

export const clearMyLocation = () => {
  try {
    localStorage.removeItem(MY_LOCATION_KEY);
  } catch {
    // Nothing to clear
  }
};

// 0.45 -> "450 m", 3.96 -> "4.0 km", 13.1 -> "13 km"
export const formatDistance = (km) => {
  if (km === null || km === undefined) return '';
  if (km < 1) return `${Math.max(10, Math.round((km * 1000) / 10) * 10)} m`;
  if (km < 10) return `${km.toFixed(1)} km`;
  return `${Math.round(km)} km`;
};

export const mapsLink = (lat, lng) => `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;

export const directionsLink = (lat, lng) => `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
