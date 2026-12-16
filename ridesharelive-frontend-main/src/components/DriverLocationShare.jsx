import { useEffect, useRef, useState } from "react";
import { apiRequest } from "../api.jsx";

export default function DriverLocationShare({ rideId, status, token }) {
  const [sharing, setSharing] = useState(["ACCEPTED", "ARRIVED", "PICKED"].includes(status));
  const [message, setMessage] = useState("");
  const watchId = useRef(null);
  const lastSentAt = useRef(0);

  useEffect(() => {
    if (!sharing) return undefined;
    if (!navigator.geolocation) {
      setMessage("This browser does not support location sharing.");
      setSharing(false);
      return undefined;
    }

    setMessage("Waiting for location permission…");
    watchId.current = navigator.geolocation.watchPosition(
      async (position) => {
        const now = Date.now();
        if (now - lastSentAt.current < 5000) return;
        lastSentAt.current = now;

        try {
          await apiRequest(
            `/rides/${rideId}/location`,
            "POST",
            {
              latitude: position.coords.latitude,
              longitude: position.coords.longitude,
            },
            token
          );
          setMessage("Sharing live location with your rider.");
        } catch (error) {
          setMessage(`Location update failed: ${error.message}`);
          setSharing(false);
        }
      },
      (error) => {
        setMessage(`Location unavailable: ${error.message}`);
        setSharing(false);
      },
      { enableHighAccuracy: true, maximumAge: 3000, timeout: 15000 }
    );

    return () => {
      if (watchId.current != null) {
        navigator.geolocation.clearWatch(watchId.current);
        watchId.current = null;
      }
    };
  }, [rideId, sharing, token]);

  if (!["ACCEPTED", "ARRIVED", "PICKED"].includes(status)) return null;

  return (
    <div className="mt-4 flex flex-wrap items-center gap-3">
      <button
        type="button"
        onClick={() => {
          if (sharing) {
            apiRequest(`/rides/${rideId}/location/stop`, "POST", null, token)
              .then(() => setMessage("Location sharing stopped. Your location was removed from this ride."))
              .catch((error) => setMessage(`Could not stop sharing: ${error.message}`));
            setSharing(false);
          } else {
            setMessage("");
            setSharing(true);
          }
        }}
        className={`rounded px-4 py-2 font-semibold text-white ${
          sharing ? "bg-slate-600 hover:bg-slate-700" : "bg-emerald-600 hover:bg-emerald-700"
        }`}
      >
        {sharing ? "Stop sharing location" : "Share live location"}
      </button>
      {message && <span className="text-sm text-slate-600">{message}</span>}
    </div>
  );
}
