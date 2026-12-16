
import { useState, useEffect } from "react";
import { apiRequest } from "../api.jsx";
import LiveDriverMap from "./LiveDriverMap.jsx";
import RiderLocationShare from "./RiderLocationShare.jsx";

export default function RideStatus({ ride, onComplete }) {

  const [currentRide, setCurrentRide] = useState(ride);
  const token = localStorage.getItem("token");

  useEffect(() => {
    setCurrentRide(ride);

    if (!ride?.id) return;

    let active = true;

    const fetchStatus = async () => {
      try {
        const data = await apiRequest(
          `/rides/status/${ride.id}`,
          "GET",
          null,
          token
        );

        if (active) {
          setCurrentRide(data);
        }
      } catch (err) {
        console.error("Status Error:", err.message);
      }
    };

    fetchStatus();

    const interval = setInterval(fetchStatus, 5000);

    return () => {
      active = false;
      clearInterval(interval);
    };

  }, [ride, token]);

  useEffect(() => {
    if (currentRide?.status === "COMPLETED") {
      onComplete?.();
    }
  }, [currentRide?.status, onComplete]);

  if (!currentRide) return null;

  const statusSteps = [
    "REQUESTED",
    "ACCEPTED",
    "PICKED",
    "COMPLETED"
  ];

  const currentStepIdx =
    statusSteps.indexOf(currentRide.status);

  return (
    <div className="bg-gradient-to-br from-blue-50 to-purple-50
                    rounded-2xl shadow-lg p-8 mb-4">

      <h2 className="text-2xl font-bold mb-6 text-blue-800">
        Current Ride Status
      </h2>

      <div className="flex justify-between mb-6">

        {statusSteps.map((step, idx) => (

          <div key={step} className="flex-1 text-center">

            <div className={`w-10 h-10 mx-auto rounded-full
              flex items-center justify-center font-bold
              ${idx < currentStepIdx
                ? "bg-green-500 text-white"
                : idx === currentStepIdx
                ? "bg-blue-600 text-white"
                : "bg-gray-200 text-gray-500"
              }`}>
              {idx + 1}
            </div>

            <span className="text-xs font-semibold">
              {step}
            </span>

          </div>

        ))}

      </div>

      <div className="space-y-3">

        <p>
          Pickup: <strong>{currentRide.pickupLocation}</strong>
        </p>

        <p>
          Drop: <strong>{currentRide.dropLocation}</strong>
        </p>

        <p>
          Fare: <strong>₹{currentRide.fare}</strong>
        </p>

        <p>
          Status: <strong>{currentRide.status}</strong>
        </p>

        <p>
          Payment: <strong>{currentRide.paymentMode}</strong>
        </p>

      </div>

      {currentRide.status === "REQUESTED" ? (
        <p className="mt-6 rounded-lg bg-blue-50 p-4 text-sm text-blue-800">
          Your map will appear after a driver accepts the ride and shares their location.
        </p>
      ) : currentRide.status === "ACCEPTED" || currentRide.status === "PICKED" ? (
        <div className="mt-6">
          <RiderLocationShare rideId={currentRide.id} status={currentRide.status} token={token} />
          <LiveDriverMap
            driverLatitude={currentRide.driverLatitude}
            driverLongitude={currentRide.driverLongitude}
            driverUpdatedAt={currentRide.driverLocationUpdatedAt}
            riderLatitude={currentRide.riderLatitude}
            riderLongitude={currentRide.riderLongitude}
            riderUpdatedAt={currentRide.riderLocationUpdatedAt}
          />
        </div>
      ) : null}

    </div>
  );
}
