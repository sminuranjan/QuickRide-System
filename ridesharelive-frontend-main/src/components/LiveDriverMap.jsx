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

export default function LiveDriverMap({ latitude, longitude, updatedAt }) {
  const mapElement = useRef(null);
  const map = useRef(null);
  const marker = useRef(null);
  const [mapError, setMapError] = useState("");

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

        map.current = new Map(mapElement.current, {
          center: DEFAULT_CENTER,
          zoom: 14,
          mapId: "DEMO_MAP_ID",
          mapTypeControl: false,
          streetViewControl: false,
          fullscreenControl: true,
        });
        marker.current = new AdvancedMarkerElement({
          map: map.current,
          position: DEFAULT_CENTER,
          title: "Driver location",
        });
        setMapError("");
      } catch (error) {
        if (!cancelled) setMapError(error.message);
      }
    }

    initializeMap();
    return () => {
      cancelled = true;
      if (marker.current) marker.current.map = null;
      marker.current = null;
      map.current = null;
    };
  }, []);

  useEffect(() => {
    if (!map.current || latitude == null || longitude == null) return;
    const position = { lat: Number(latitude), lng: Number(longitude) };
    if (!Number.isFinite(position.lat) || !Number.isFinite(position.lng)) return;

    marker.current.position = position;
    map.current.panTo(position);
  }, [latitude, longitude]);

  const updatedLabel = updatedAt
    ? new Date(updatedAt).toLocaleTimeString()
    : null;

  if (!API_KEY) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-amber-900">
        Add <code>VITE_GOOGLE_MAPS_API_KEY</code> to the frontend
        <code> .env.local</code> file to load the live map.
      </div>
    );
  }

  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
        <h3 className="font-semibold text-slate-800">Live driver location</h3>
        <span className="text-sm text-slate-500">
          {updatedLabel ? `Updated ${updatedLabel}` : "Waiting for driver location"}
        </span>
      </div>
      {mapError ? (
        <div className="p-5 text-sm text-red-700">{mapError}</div>
      ) : (
        <>
          <div ref={mapElement} className="h-80 w-full" aria-label="Map showing driver location" />
          {latitude == null || longitude == null ? (
            <p className="px-4 py-3 text-sm text-slate-600">
              The map will center on the driver when they start sharing their location.
            </p>
          ) : null}
        </>
      )}
    </section>
  );
}
