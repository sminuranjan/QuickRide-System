import { useState, useEffect, useCallback, useRef } from "react";
import RideHistory from "../components/RideHistory.jsx";
import DriverLocationShare from "../components/DriverLocationShare.jsx";
import LiveDriverMap from "../components/LiveDriverMap.jsx";
import { apiRequest } from "../api.jsx";

export default function DriverDashboard() {
  const [activeRides, setActiveRides] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [assignedRides, setAssignedRides] = useState([]);
  const [history, setHistory] = useState([]);
  const [startCodes, setStartCodes] = useState({});
  const [newRequestAlert, setNewRequestAlert] = useState(null);
  const [notificationPermission, setNotificationPermission] = useState(() => (
    "Notification" in window ? Notification.permission : "unsupported"
  ));
  const knownRequestIds = useRef(null);

  const token = localStorage.getItem("token");
  const myUserId = localStorage.getItem("userId");

  const fetchRides = useCallback(async () => {
    setError("");
    try {
      const active = await apiRequest("/rides/requested", "GET", null, token);
      setActiveRides(active);
      const known = knownRequestIds.current;
      const incoming = known === null ? [] : active.filter((ride) => !known.has(ride.id));
      knownRequestIds.current = new Set([...(known || []), ...active.map((ride) => ride.id)]);
      if (incoming.length > 0) {
        const first = incoming[0];
        setNewRequestAlert({ count: incoming.length, ride: first });
        if ("Notification" in window && Notification.permission === "granted") {
          new Notification(`${incoming.length} new ${incoming.length === 1 ? "ride request" : "ride requests"} for your vehicle`, {
            body: `${first.rideCategory}: ${first.pickupLocation} → ${first.dropLocation} · ₹${first.fare}`,
          });
        }
      }
      const all = await apiRequest("/rides/history", "GET", null, token);
      const mine = all.filter(
        (ride) => ride.driverId && myUserId && ride.driverId.toString() === myUserId
      );
      setAssignedRides(
        mine.filter((ride) => ["ACCEPTED", "ARRIVED", "PICKED"].includes(ride.status))
      );
      setHistory(
        mine.filter((ride) => ride.status === "COMPLETED")
      );
    } catch (err) {
      setError("Failed " + err.message);
    }
    setLoading(false);
  }, [myUserId, token]);

  useEffect(() => {
    fetchRides();
    const interval = setInterval(fetchRides, 10000);
    return () => clearInterval(interval);
  }, [fetchRides]);

  const acceptRide = async (ride) => {
    try {
      await apiRequest(
        `/rides/status/${ride.id}`,
        "POST",
        { status: "ACCEPTED" },
        token
      );
      fetchRides();
    } catch (err) {
      setError("Failed " + err.message);
    }
  };

  const enableNotifications = async () => {
    if (!("Notification" in window)) return;
    const permission = await Notification.requestPermission();
    setNotificationPermission(permission);
  };

  const updateStatus = async (rideId, status, otp = "") => {
    try {
      await apiRequest(`/rides/status/${rideId}`, "POST", { status, ...(otp ? { otp } : {}) }, token);
      fetchRides();
    } catch (err) {
      setError("Failed " + err.message);
    }
  };

  const reportArrival = (rideId) => {
    setError("");
    if (!navigator.geolocation) {
      setError("Location is required to confirm that you reached pickup.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        try {
          await apiRequest(`/rides/${rideId}/arrived`, "POST", {
            latitude: coords.latitude,
            longitude: coords.longitude,
          }, token);
          await fetchRides();
        } catch (err) { setError(err.message); }
      },
      (err) => setError(`Location is required to report arrival: ${err.message}`),
      { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 }
    );
  };

  return (
    <div className="container mx-auto py-8">
      {/* Welcome Banner */}
      <div className="bg-gradient-to-r from-yellow-400 to-orange-500 text-white rounded-xl shadow p-6 mb-8 flex flex-col md:flex-row items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold mb-2">Welcome, QuickRide Captain!</h1>
          <p className="text-lg">
            Thank you for keeping the city moving. Have a great day on the road!
          </p>
        </div>
        <div className="flex gap-4 mt-4 md:mt-0">
          <div className="bg-white bg-opacity-20 rounded-lg px-4 py-2 flex flex-col items-center">
            <span className="text-xl font-bold">🚗</span>
            <span className="font-semibold">85</span>
            <span className="text-xs">Rides Today</span>
          </div>
          <div className="bg-white bg-opacity-20 rounded-lg px-4 py-2 flex flex-col items-center">
            <span className="text-xl font-bold">💰</span>
            <span className="font-semibold">₹1,200</span>
            <span className="text-xs">Earnings</span>
          </div>
          <div className="bg-white bg-opacity-20 rounded-lg px-4 py-2 flex flex-col items-center">
            <span className="text-xl font-bold">⭐</span>
            <span className="font-semibold">4.9/5</span>
            <span className="text-xs">Rating</span>
          </div>
        </div>
      </div>
      {/* End Welcome Banner */}
      {notificationPermission === "default" && (
        <button type="button" onClick={enableNotifications} className="mb-4 rounded-lg border border-blue-300 bg-blue-50 px-4 py-2 text-sm font-semibold text-blue-900">
          Enable browser notifications for matching ride requests
        </button>
      )}
      {notificationPermission === "denied" && (
        <p className="mb-4 text-sm text-slate-600">Browser notifications are blocked. Keep this dashboard open to see in-app ride request alerts.</p>
      )}
      {newRequestAlert && (
        <div role="status" className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-300 bg-emerald-50 p-4 text-emerald-950">
          <div><strong>New matching ride request{newRequestAlert.count === 1 ? "" : "s"}!</strong><p className="text-sm">{newRequestAlert.ride.rideCategory} · {newRequestAlert.ride.pickupLocation} → {newRequestAlert.ride.dropLocation} · ₹{newRequestAlert.ride.fare}</p></div>
          <button type="button" className="rounded border border-emerald-400 px-3 py-1 text-sm font-semibold" onClick={() => setNewRequestAlert(null)}>Dismiss</button>
        </div>
      )}
      {error && <div className="text-red-500 mb-4">{error}</div>}
      {loading ? (
        <div>Loading...</div>
      ) : (
        <>
          <h2 className="text-xl font-bold mb-4">My Current Rides</h2>
          {assignedRides.length === 0 ? (
            <div className="mb-8">No rides assigned to you yet.</div>
          ) : (
            <div className="space-y-4 mb-8">
              {assignedRides.map((ride) => (
                <div key={ride.id} className="rounded-xl bg-white p-6 shadow-md">
                  <div className="mb-2 font-semibold">
                    {ride.pickupLocation} → {ride.dropLocation}
                  </div>
                  <div className="text-slate-600">
                    {ride.rideCategory} · {Number(ride.distanceKm || 0).toFixed(1)} km · Fare: ₹{ride.fare} · Status: {ride.status}
                  </div>
                  <DriverLocationShare
                    rideId={ride.id}
                    status={ride.status}
                    token={token}
                  />
                  <div className="mt-4">
                    <LiveDriverMap
                      driverLatitude={ride.driverLatitude}
                      driverLongitude={ride.driverLongitude}
                      driverUpdatedAt={ride.driverLocationUpdatedAt}
                      riderLatitude={ride.riderLatitude}
                      riderLongitude={ride.riderLongitude}
                      riderUpdatedAt={ride.riderLocationUpdatedAt}
                      pickupLatitude={ride.pickupLatitude}
                      pickupLongitude={ride.pickupLongitude}
                    />
                  </div>
                  {ride.status === "ACCEPTED" && (
                    <div className="mt-4">
                      <p className="mb-2 text-sm text-slate-600">Arrival is checked against the rider's recent shared location when available, otherwise against the booked pickup pin. The driver must be within 150 m.</p>
                      <button
                        className="rounded bg-yellow-500 px-4 py-2 font-semibold text-white"
                        onClick={() => reportArrival(ride.id)}
                      >
                        I’m at the pickup location
                      </button>
                      {ride.driverArrivalReported && ride.pickupLatitude == null && ride.pickupLongitude == null && (
                        <p className="mt-2 text-sm text-amber-800">Waiting for the rider to confirm you are there.</p>
                      )}
                    </div>
                  )}
                  {ride.status === "ARRIVED" && (
                    <div className="mt-4 rounded-xl border border-blue-200 bg-blue-50 p-4">
                      <label htmlFor={`start-code-${ride.id}`} className="mb-2 block font-semibold text-blue-900">Enter the rider’s six-digit start code</label>
                      <div className="flex flex-wrap gap-3">
                        <input
                          id={`start-code-${ride.id}`}
                          inputMode="numeric"
                          autoComplete="one-time-code"
                          maxLength={6}
                          pattern="[0-9]{6}"
                          value={startCodes[ride.id] || ""}
                          onChange={(event) => setStartCodes((current) => ({ ...current, [ride.id]: event.target.value.replace(/\D/g, "").slice(0, 6) }))}
                          className="w-44 rounded border border-blue-300 px-3 py-2 font-mono text-lg tracking-widest"
                        />
                        <button
                          className="rounded bg-blue-700 px-4 py-2 font-semibold text-white disabled:opacity-50"
                          disabled={(startCodes[ride.id] || "").length !== 6}
                          onClick={() => updateStatus(ride.id, "PICKED", startCodes[ride.id])}
                        >Start ride</button>
                      </div>
                    </div>
                  )}
                  {ride.status === "PICKED" && (
                    <button
                      className="mt-4 rounded bg-green-600 px-4 py-2 text-white"
                      onClick={() => updateStatus(ride.id, "COMPLETED")}
                    >
                      Complete ride
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
          <h2 className="text-xl font-bold mb-4">Active Rides</h2>
          {activeRides.length === 0 ? (
            <div>No active rides at the moment.</div>
          ) : (
            <div className="space-y-4 mb-8">
              {activeRides.map((ride) => (
                <div
                  key={ride.id}
                  className="bg-white rounded-xl shadow-md p-6"
                >
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-blue-600 text-xl">📍</span>
                    <span>
                      Pickup:{" "}
                      <span className="font-semibold">
                        {ride.pickupLocation}
                      </span>
                    </span>
                  </div>
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-green-600 text-xl">🏁</span>
                    <span>
                      Drop:{" "}
                      <span className="font-semibold">{ride.dropLocation}</span>
                    </span>
                  </div>
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-yellow-600 text-xl">💸</span>
                    <span>
                      Fare: <span className="font-semibold">₹{ride.fare}</span>
                    </span>
                  </div>
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-purple-600 text-xl">🔖</span>
                    <span>
                      Status:{" "}
                      <span className="font-semibold">{ride.status}</span>
                    </span>
                  </div>
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-pink-600 text-xl">💳</span>
                    <span>
                      Payment Mode:{" "}
                      <span className="font-semibold">{ride.paymentMode}</span>
                    </span>
                  </div>
                  <div className="flex gap-2 mt-2">
                    {ride.status === "REQUESTED" && (
                      <button
                        className="bg-blue-600 text-white px-4 py-2 rounded"
                        onClick={() => acceptRide(ride)}
                      >
                        Accept
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
          <RideHistory rides={history} />
          {/* Tips/Recognition Section */}
          <section className="mt-12">
            <h2 className="text-xl font-bold mb-4 text-gray-800">
              QuickRide Captain Tips & Recognition
            </h2>
            <div className="flex flex-wrap gap-4">
              {[
                {
                  icon: "🦺",
                  text: "Always wear your helmet and follow traffic rules.",
                },
                {
                  icon: "😊",
                  text: "Greet your riders with a smile for a great experience.",
                },
                {
                  icon: "🧼",
                  text: "Keep your vehicle clean and well-maintained.",
                },
                {
                  icon: "🏆",
                  text: "Top 10% of QuickRide Captains this week! Keep it up.",
                },
              ].map((tip, idx) => (
                <div
                  key={idx}
                  className="bg-yellow-50 rounded-lg p-4 flex items-center gap-3 shadow w-72"
                >
                  <span className="text-2xl">{tip.icon}</span>
                  <span className="text-gray-700">{tip.text}</span>
                </div>
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
