import { useEffect, useRef, useState } from "react";
import { apiRequest } from "../api.jsx";

export default function RiderLocationShare({ rideId, status, token }) {
  const [sharing, setSharing] = useState(false);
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
      async ({ coords }) => {
        if (Date.now() - lastSentAt.current < 5000) return;
        lastSentAt.current = Date.now();
        try {
          await apiRequest(`/rides/${rideId}/rider-location`, "POST", {
            latitude: coords.latitude,
            longitude: coords.longitude,
          }, token);
          setMessage("Sharing your live location with your QuickRide Captain.");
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

  const stopSharing = async () => {
    setSharing(false);
    try {
      await apiRequest(`/rides/${rideId}/location/stop`, "POST", null, token);
      setMessage("Location sharing stopped. Your location was removed from this ride.");
    } catch (error) {
      setMessage(`Could not stop sharing: ${error.message}`);
    }
  };

  return (
    <div className="mt-4 rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-semibold text-slate-800">Share your location (optional)</p>
          <p className="text-sm text-slate-600">Share it so your QuickRide Captain can see your position and approximate distance.</p>
        </div>
        <button
          type="button"
          onClick={() => sharing ? stopSharing() : (setMessage(""), setSharing(true))}
          className={`rounded-lg px-4 py-2 font-semibold text-white ${sharing ? "bg-slate-600 hover:bg-slate-700" : "bg-blue-600 hover:bg-blue-700"}`}
        >
          {sharing ? "Stop sharing" : "Share my location"}
        </button>
      </div>
      {message && <p className="mt-2 text-sm text-slate-600" role="status">{message}</p>}
    </div>
  );
}
