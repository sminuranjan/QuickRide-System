const GOOGLE_MAPS_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;
let mapsPromise;
let lastNominatimRequestAt = 0;
let nominatimQueue = Promise.resolve();
let lastOsrmRequestAt = 0;
let osrmQueue = Promise.resolve();

export function hasGoogleMapsKey() {
  return Boolean(GOOGLE_MAPS_KEY);
}

export function loadGoogleMaps() {
  if (!GOOGLE_MAPS_KEY) return Promise.reject(new Error("Google Maps is not configured."));
  if (window.google?.maps?.importLibrary) return Promise.resolve(window.google.maps);
  if (!mapsPromise) {
    mapsPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(GOOGLE_MAPS_KEY)}&loading=async&v=weekly`;
      script.async = true;
      script.onload = () => resolve(window.google.maps);
      script.onerror = () => {
        mapsPromise = null;
        reject(new Error("Google Maps failed to load. Check the API key and enabled APIs."));
      };
      document.head.appendChild(script);
    });
  }
  return mapsPromise;
}

export async function getPlaceSuggestions(input) {
  const maps = await loadGoogleMaps();
  const { AutocompleteSuggestion } = await maps.importLibrary("places");
  const { suggestions = [] } = await AutocompleteSuggestion.fetchAutocompleteSuggestions({
    input,
    includedRegionCodes: ["in"],
  });
  return suggestions.filter((suggestion) => suggestion.placePrediction);
}

export async function resolvePlace(prediction) {
  const place = prediction.toPlace();
  await place.fetchFields({ fields: ["formattedAddress", "location", "displayName"] });
  if (!place.location) throw new Error("This place has no map coordinates. Choose another suggestion.");
  return {
    label: place.formattedAddress || place.displayName,
    point: { lat: place.location.lat(), lng: place.location.lng() },
  };
}

export async function geocodeAddress(address) {
  if (!GOOGLE_MAPS_KEY) return geocodeWithOpenStreetMap(address);
  const maps = await loadGoogleMaps();
  const { Geocoder } = await maps.importLibrary("geocoding");
  const result = await new Geocoder().geocode({ address, region: "IN" });
  const location = result.results?.[0];
  if (!location?.geometry?.location) {
    throw new Error(`Google Maps could not find “${address}”. Choose a suggestion or check the address.`);
  }
  const point = location.geometry.location;
  return {
    label: location.formatted_address || address,
    point: { lat: point.lat(), lng: point.lng() },
  };
}

export async function getRoadRoute(origin, destination) {
  if (!GOOGLE_MAPS_KEY) return getRoadRouteWithOpenStreetMap(origin, destination);
  const maps = await loadGoogleMaps();
  const { Route } = await maps.importLibrary("routes");
  const result = await Route.computeRoutes({
    origin,
    destination,
    travelMode: "DRIVING",
    fields: ["routes.distanceMeters", "routes.durationMillis"],
  });
  const route = result.routes?.[0];
  if (!route?.distanceMeters) throw new Error("Google Maps could not find a driving route between those places.");
  return {
    distanceKm: route.distanceMeters / 1000,
    durationMinutes: Math.max(1, Math.round((route.durationMillis || 0) / 60000)),
  };
}

async function geocodeWithOpenStreetMap(address) {
  const cacheKey = `quickride:geocode:${address.trim().toLocaleLowerCase()}`;
  try {
    const cached = localStorage.getItem(cacheKey);
    if (cached) return JSON.parse(cached);
  } catch { /* Storage may be disabled; continue with a network lookup. */ }

  // Nominatim's shared public service allows at most one request per second.
  const lookup = nominatimQueue.then(async () => {
    const wait = Math.max(0, 1100 - (Date.now() - lastNominatimRequestAt));
    if (wait) await new Promise((resolve) => setTimeout(resolve, wait));
    lastNominatimRequestAt = Date.now();
    const url = new URL("https://nominatim.openstreetmap.org/search");
    url.search = new URLSearchParams({ q: address.trim(), format: "jsonv2", limit: "1", countrycodes: "in" });
    const response = await fetch(url, { headers: { Accept: "application/json" } });
    if (!response.ok) throw new Error(response.status === 429 ? "Address lookup is busy. Wait a few seconds and try again." : "Address lookup is temporarily unavailable. Try again shortly.");
    const results = await response.json();
    if (!results.length) throw new Error(`We couldn't find “${address}”. Add a neighbourhood, city, or PIN code and try again.`);
    const place = { label: results[0].display_name || address, point: { lat: Number(results[0].lat), lng: Number(results[0].lon) } };
    try { localStorage.setItem(cacheKey, JSON.stringify(place)); } catch { /* Storage is optional. */ }
    return place;
  });
  nominatimQueue = lookup.catch(() => undefined);
  return lookup;
}

async function getRoadRouteWithOpenStreetMap(origin, destination) {
  const coords = `${origin.lng},${origin.lat};${destination.lng},${destination.lat}`;
  const url = `https://router.project-osrm.org/route/v1/driving/${coords}?overview=false`;
  const routePromise = osrmQueue.then(async () => {
    const wait = Math.max(0, 1100 - (Date.now() - lastOsrmRequestAt));
    if (wait) await new Promise((resolve) => setTimeout(resolve, wait));
    lastOsrmRequestAt = Date.now();
    const response = await fetch(url, { headers: { Accept: "application/json" } });
    if (!response.ok) throw new Error("Road distance is temporarily unavailable. Please try again shortly.");
    const data = await response.json();
    const route = data.routes?.[0];
    if (data.code !== "Ok" || !route?.distance) throw new Error("We couldn't find a road route between those locations. Check the addresses and try again.");
    return { distanceKm: route.distance / 1000, durationMinutes: Math.max(1, Math.round(route.duration / 60)) };
  });
  osrmQueue = routePromise.catch(() => undefined);
  return routePromise;
}
