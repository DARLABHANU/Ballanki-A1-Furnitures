const { fail } = require('./http');

const USER_AGENT = 'BallankiA1Furnitures/1.0 (https://www.ballankia1furnitures.in)';
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const MAX_CACHE_SIZE = 500;

const geocodeCache = new Map();
const routeCache = new Map();
let nextNominatimRequest = 0;

function roundKm(value) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function haversineKm(lat1, lon1, lat2, lon2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(Math.max(0, 1 - a)));
}

function cacheGet(map, key) {
  const entry = map.get(key);
  if (!entry) return null;
  if (entry.expires <= Date.now()) {
    map.delete(key);
    return null;
  }
  return entry.value;
}

function cacheSet(map, key, value) {
  if (map.size >= MAX_CACHE_SIZE) {
    map.delete(map.keys().next().value);
  }
  map.set(key, { value, expires: Date.now() + CACHE_TTL_MS });
}

function validCoords(lat, lon) {
  return (
    typeof lat === 'number' &&
    typeof lon === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    lat >= -90 &&
    lat <= 90 &&
    lon >= -180 &&
    lon <= 180
  );
}

async function nominatimQuery(params) {
  const now = Date.now();
  if (now < nextNominatimRequest) {
    const waitMs = Math.min(1200, nextNominatimRequest - now);
    await new Promise((resolve) => setTimeout(resolve, waitMs));
  }
  nextNominatimRequest = Date.now() + 1100;

  const url = new URL(process.env.GEOCODING_SEARCH_URL || 'https://nominatim.openstreetmap.org/search');
  url.search = new URLSearchParams({
    format: 'jsonv2',
    limit: '1',
    'accept-language': 'en',
    ...params,
  }).toString();

  let response;
  try {
    response = await fetch(url, {
      headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
      signal: AbortSignal.timeout(8000),
    });
  } catch {
    fail(503, 'Distance lookup service is temporarily unavailable. Please retry in a moment.');
  }
  if (!response.ok) {
    fail(503, 'Distance lookup service is temporarily unavailable. Please retry in a moment.');
  }

  let data;
  try {
    data = await response.json();
  } catch {
    fail(503, 'Distance lookup returned an invalid response. Please retry.');
  }

  const hit = Array.isArray(data) ? data[0] : null;
  if (!hit) return null;
  const latitude = Number(hit.lat);
  const longitude = Number(hit.lon);
  if (!validCoords(latitude, longitude)) return null;
  return {
    latitude,
    longitude,
    display_name: String(hit.display_name || ''),
  };
}

async function geocodeDestination(destination) {
  if (!destination || typeof destination !== 'object') {
    fail(400, 'Select a valid delivery address to calculate distance');
  }
  const pincode = typeof destination.pincode === 'string' ? destination.pincode.trim() : '';
  const city = typeof destination.city === 'string' ? destination.city.trim() : '';
  const state = typeof destination.state === 'string' ? destination.state.trim() : '';

  if (!pincode && !city) {
    fail(400, 'Select a delivery address with a valid PIN code');
  }
  if (pincode && !/^[1-9]\d{5}$/.test(pincode)) {
    fail(400, 'Select an address with a valid delivery PIN code');
  }

  const cacheKey = `${pincode}|${city.toLowerCase()}|${state.toLowerCase()}`;
  const cached = cacheGet(geocodeCache, cacheKey);
  if (cached) return cached;

  let coords = null;
  if (pincode) {
    coords = await nominatimQuery({ postalcode: pincode, country: 'India', countrycodes: 'in' });
  }
  if (!coords && pincode && (city || state)) {
    coords = await nominatimQuery({
      q: [city, state, pincode, 'India'].filter(Boolean).join(', '),
      countrycodes: 'in',
    });
  }
  if (!coords && city) {
    coords = await nominatimQuery({
      q: [city, state, 'India'].filter(Boolean).join(', '),
      countrycodes: 'in',
    });
  }

  if (!coords) {
    fail(422, 'Could not locate this delivery PIN code on the map to calculate distance. Please verify your PIN code.');
  }

  cacheSet(geocodeCache, cacheKey, coords);
  return coords;
}

async function roadDistanceKm(origin, dest) {
  const key = `${origin.latitude.toFixed(4)},${origin.longitude.toFixed(4)}->${dest.latitude.toFixed(4)},${dest.longitude.toFixed(4)}`;
  const cached = cacheGet(routeCache, key);
  if (cached) return cached;

  if (
    Math.abs(origin.latitude - dest.latitude) < 1e-6 &&
    Math.abs(origin.longitude - dest.longitude) < 1e-6
  ) {
    const exact = { distance_km: 0, distance_source: 'osrm_road' };
    cacheSet(routeCache, key, exact);
    return exact;
  }

  const base = (process.env.OSRM_URL || 'https://router.project-osrm.org/route/v1/driving').replace(/\/$/, '');
  const url = `${base}/${origin.longitude},${origin.latitude};${dest.longitude},${dest.latitude}?overview=false`;

  try {
    const response = await fetch(url, {
      headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
      signal: AbortSignal.timeout(6000),
    });
    if (response.ok) {
      const data = await response.json();
      const meters = data?.routes?.[0]?.distance;
      if (data?.code === 'Ok' && typeof meters === 'number' && Number.isFinite(meters) && meters >= 0) {
        const result = { distance_km: roundKm(meters / 1000), distance_source: 'osrm_road' };
        cacheSet(routeCache, key, result);
        return result;
      }
    }
  } catch {
    // Fall back to Haversine straight-line distance when OSRM is unavailable.
  }

  const fallback = {
    distance_km: roundKm(haversineKm(origin.latitude, origin.longitude, dest.latitude, dest.longitude)),
    distance_source: 'haversine_fallback',
  };
  return fallback;
}

async function calculateDistance(origin, destination) {
  if (!validCoords(origin?.latitude, origin?.longitude)) {
    fail(500, 'Store origin coordinates are not configured. Update them in Admin delivery settings.');
  }
  const pincode = typeof destination?.pincode === 'string' ? destination.pincode.trim() : '';
  if (origin.pincode && pincode && origin.pincode === pincode) {
    return { distance_km: 0, distance_source: 'same_pincode', destination_coords: { latitude: origin.latitude, longitude: origin.longitude } };
  }
  const coords = await geocodeDestination(destination);
  const route = await roadDistanceKm(origin, coords);
  return {
    distance_km: route.distance_km,
    distance_source: route.distance_source,
    destination_coords: { latitude: coords.latitude, longitude: coords.longitude },
  };
}

module.exports = {
  roundKm,
  haversineKm,
  geocodeDestination,
  roadDistanceKm,
  calculateDistance,
  validCoords,
};
