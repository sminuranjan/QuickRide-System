import { useState, useEffect, useCallback } from "react";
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

  const token = localStorage.getItem("token");
  const myUserId = localStorage.getItem("userId");

  const fetchRides = useCallback(async () => {
    setError("");
    try {
      const active = await apiRequest("/rides/requested", "GET", null, token);
      setActiveRides(active);
      const all = await apiRequest("/rides/history", "GET", null, token);
      const mine = all.filter(
        (ride) => ride.driverId && myUserId && ride.driverId.toString() === myUserId
      );
      setAssignedRides(
        mine.filter((ride) => ["ACCEPTED", "PICKED"].includes(ride.status))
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

  const updateStatus = async (rideId, status) => {
    try {
      await apiRequest(`/rides/status/${rideId}`, "POST", { status }, token);
      fetchRides();
    } catch (err) {
      setError("Failed " + err.message);
    }
  };

  return (
    <div className="container mx-auto py-8">
      {/* Welcome Banner */}
      <div className="bg-gradient-to-r from-yellow-400 to-orange-500 text-white rounded-xl shadow p-6 mb-8 flex flex-col md:flex-row items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold mb-2">Welcome, Driver!</h1>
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
                    Fare: ₹{ride.fare} · Status: {ride.status}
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
                    />
                  </div>
                  {ride.status === "ACCEPTED" && (
                    <button
                      className="mt-4 rounded bg-yellow-500 px-4 py-2 text-white"
                      onClick={() => updateStatus(ride.id, "PICKED")}
                    >
                      Picked up rider
                    </button>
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
                    {ride.status === "ACCEPTED" &&
                      ride.driverId &&
                      ride.driverId.toString() === myUserId && (
                        <button
                          className="bg-yellow-500 text-white px-4 py-2 rounded"
                          onClick={() => updateStatus(ride.id, "PICKED")}
                        >
                          Picked
                        </button>
                      )}
                    {ride.status === "PICKED" &&
                      ride.driverId &&
                      ride.driverId.toString() === myUserId && (
                        <button
                          className="bg-green-600 text-white px-4 py-2 rounded"
                          onClick={() => updateStatus(ride.id, "COMPLETED")}
                        >
                          Complete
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
              Driver Tips & Recognition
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
                  text: "Top 10% drivers this week! Keep up the great work.",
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
