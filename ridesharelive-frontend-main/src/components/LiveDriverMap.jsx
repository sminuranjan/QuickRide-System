import { useEffect, useRef, useState } from "react";

const API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;
const DEFAULT_CENTER = { lat: 17.385, lng: 78.4867 };
let mapsPromise;

function loadGoogleMaps(apiKey) {
  if (window.google?.maps?.importLibrary) {
    return Promise.resolve(window.google.maps);
  }

  if (!mapsPromise) {
    mapsPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&loading=async&v=weekly`;
      script.async = true;
      script.onload = () => resolve(window.google.maps);
      script.onerror = () => {
        mapsPromise = null;
        reject(new Error("Google Maps could not be loaded. Check the API key and Maps JavaScript API settings."));
      };
      document.head.appendChild(script);
    });
  }

  return mapsPromise;
}

function validPoint(latitude, longitude) {
  const lat = Number(latitude);
  const lng = Number(longitude);
  return latitude != null && longitude != null && Number.isFinite(lat) && Number.isFinite(lng)
    ? { lat, lng }
    : null;
}

function distanceBetween(first, second) {
  if (!first || !second) return null;
  const radians = (degrees) => degrees * Math.PI / 180;
  const dLat = radians(second.lat - first.lat);
  const dLng = radians(second.lng - first.lng);
  const a = Math.sin(dLat / 2) ** 2
    + Math.cos(radians(first.lat)) * Math.cos(radians(second.lat)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function formatDistance(km, target) {
  if (km == null) return "Waiting for Captain location";
  if (km < 1) return `Captain is about ${Math.round(km * 1000)} m from ${target} (straight-line)`;
  return `Captain is about ${km.toFixed(1)} km from ${target} (straight-line)`;
}

function directionsUrl(origin, destination) {
  if (!origin || !destination) return null;
  const params = new URLSearchParams({
    api: "1",
    origin: `${origin.lat},${origin.lng}`,
    destination: `${destination.lat},${destination.lng}`,
    travelmode: "driving",
  });
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

export default function LiveDriverMap({ driverLatitude, driverLongitude, driverUpdatedAt, riderLatitude, riderLongitude, riderUpdatedAt, pickupLatitude, pickupLongitude }) {
  const mapElement = useRef(null);
  const map = useRef(null);
  const markers = useRef({ driver: null, rider: null });
  const mapsApi = useRef(null);
  const [mapError, setMapError] = useState("");
  const [mapReady, setMapReady] = useState(false);

  useEffect(() => {
    if (!API_KEY || !mapElement.current) return undefined;
    let cancelled = false;

    async function initializeMap() {
      try {
        const maps = await loadGoogleMaps(API_KEY);
        const [{ Map }, { AdvancedMarkerElement }] = await Promise.all([
          maps.importLibrary("maps"),
          maps.importLibrary("marker"),
        ]);
        if (cancelled || !mapElement.current) return;

        mapsApi.current = maps;
        map.current = new Map(mapElement.current, {
          center: DEFAULT_CENTER,
          zoom: 14,
          mapId: "DEMO_MAP_ID",
          mapTypeControl: false,
          streetViewControl: false,
          fullscreenControl: true,
        });
        markers.current.driver = new AdvancedMarkerElement({ map: map.current, title: "QuickRide Captain location" });
        markers.current.rider = new AdvancedMarkerElement({ map: map.current, title: "Rider location" });
        setMapError("");
        setMapReady(true);
      } catch (error) {
        if (!cancelled) setMapError(error.message);
      }
    }

    initializeMap();
    return () => {
      cancelled = true;
      Object.values(markers.current).forEach((item) => { if (item) item.map = null; });
      markers.current = { driver: null, rider: null };
      mapsApi.current = null;
      map.current = null;
      setMapReady(false);
    };
  }, []);

  const driverPoint = validPoint(driverLatitude, driverLongitude);
  const liveRiderPoint = validPoint(riderLatitude, riderLongitude);
  const pickupPoint = validPoint(pickupLatitude, pickupLongitude);
  const riderPoint = liveRiderPoint || pickupPoint;
  const distanceKm = distanceBetween(driverPoint, riderPoint);
  const distanceTargetLabel = liveRiderPoint ? "rider" : "pickup";
  const mapUrl = directionsUrl(riderPoint, driverPoint);
  const updatedLabel = driverUpdatedAt ? new Date(driverUpdatedAt).toLocaleTimeString() : null;
  const riderUpdatedLabel = riderUpdatedAt ? new Date(riderUpdatedAt).toLocaleTimeString() : null;

  useEffect(() => {
    if (!mapReady || !map.current || !markers.current.driver || !markers.current.rider) return;
    const currentDriverPoint = validPoint(driverLatitude, driverLongitude);
    const currentRiderPoint = validPoint(riderLatitude, riderLongitude);
    markers.current.driver.position = currentDriverPoint;
    markers.current.rider.position = currentRiderPoint;
    const points = [currentDriverPoint, currentRiderPoint].filter(Boolean);
    if (points.length === 2) {
      const bounds = new mapsApi.current.LatLngBounds();
      points.forEach((point) => bounds.extend(point));
      map.current.fitBounds(bounds, 48);
    } else if (points[0]) {
      map.current.panTo(points[0]);
      map.current.setZoom(15);
    }
  }, [mapReady, driverLatitude, driverLongitude, riderLatitude, riderLongitude]);

  if (!API_KEY) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-5 text-slate-800">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-semibold">Live ride locations</h3>
          <span className="rounded-full bg-blue-50 px-3 py-1 text-sm font-semibold text-blue-800">{formatDistance(distanceKm, distanceTargetLabel)}</span>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <LocationCard label="QuickRide Captain" point={driverPoint} updated={updatedLabel} />
          <LocationCard label="Rider" point={riderPoint} updated={riderUpdatedLabel} />
        </div>
        {mapUrl && <a className="mt-4 inline-flex rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700" href={mapUrl} target="_blank" rel="noreferrer">Open both locations in Google Maps</a>}
        <p className="mt-3 text-xs text-slate-500">Map tiles need a Google Maps API key. Distance is approximate and measured in a straight line.</p>
      </div>
    );
  }

  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
        <div>
          <h3 className="font-semibold text-slate-800">Live ride locations</h3>
          <p className="text-sm font-medium text-blue-700">{formatDistance(distanceKm, distanceTargetLabel)}</p>
        </div>
        <span className="text-sm text-slate-500">
          {updatedLabel ? `Updated ${updatedLabel}` : "Waiting for Captain location"}
        </span>
      </div>
      {mapError ? (
        <div className="p-5 text-sm text-red-700">{mapError}</div>
      ) : (
        <>
          <div ref={mapElement} className="h-80 w-full" aria-label="Map showing QuickRide Captain location" />
          {!driverPoint || !riderPoint ? (
            <p className="px-4 py-3 text-sm text-slate-600">
              The driver location updates automatically after accepting. Rider location sharing is optional; until then, distance is measured to the pickup point.
            </p>
          ) : null}
        </>
      )}
    </section>
  );
}

function LocationCard({ label, point, updated }) {
  return (
    <div className="rounded-lg bg-slate-50 p-3">
      <p className="text-sm font-semibold">{label}</p>
      <p className="mt-1 text-sm text-slate-600">
        {point ? `${point.lat.toFixed(5)}, ${point.lng.toFixed(5)}` : "Location not shared"}
      </p>
      {updated && <p className="mt-1 text-xs text-slate-500">Updated {updated}</p>}
    </div>
  );
}
