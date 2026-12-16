const GOOGLE_MAPS_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;
let mapsPromise;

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
