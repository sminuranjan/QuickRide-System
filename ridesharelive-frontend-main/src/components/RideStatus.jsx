
import { useState, useEffect } from "react";
import { apiRequest } from "../api.jsx";
import LiveDriverMap from "./LiveDriverMap.jsx";
import RiderLocationShare from "./RiderLocationShare.jsx";

export default function RideStatus({ ride, onComplete }) {

  const [currentRide, setCurrentRide] = useState(ride);
  const [startOtp, setStartOtp] = useState("");
  const [arrivalError, setArrivalError] = useState("");
  const [paymentError, setPaymentError] = useState("");
  const [paying, setPaying] = useState(false);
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

  useEffect(() => {
    if (currentRide?.status !== "ARRIVED") {
      setStartOtp("");
      return undefined;
    }
    let active = true;
    apiRequest(`/rides/${currentRide.id}/start-otp`, "GET", null, token)
      .then((data) => { if (active) setStartOtp(data.otp); })
      .catch((error) => { if (active) setArrivalError(error.message); });
    return () => { active = false; };
  }, [currentRide?.id, currentRide?.status, token]);

  if (!currentRide) return null;

  if (currentRide.status === "PAYMENT_PENDING") return (
    <div className="mb-4 rounded-2xl border border-amber-200 bg-amber-50 p-6 shadow">
      <h2 className="text-xl font-bold text-amber-900">Payment pending</h2>
      <p className="mt-2 text-amber-800">This ride has not been sent to drivers. Complete payment below to request your ride. If you were charged but the ride remains pending, retry once or contact support.</p>
      <p className="mt-2">Ride #{currentRide.id} · ₹{Number(currentRide.fare).toFixed(2)}</p>
      <button type="button" disabled={paying} onClick={async () => {
        setPaying(true); setPaymentError("");
        try {
          const order = await apiRequest(`/payments/ride/${currentRide.id}/order`, "POST", {}, token);
          if (!window.Razorpay) await new Promise((resolve, reject) => { const s = document.createElement("script"); s.src = "https://checkout.razorpay.com/v1/checkout.js"; s.onload = resolve; s.onerror = () => reject(new Error("Could not load secure checkout.")); document.body.appendChild(s); });
          await new Promise((resolve, reject) => {
            const checkout = new window.Razorpay({ key: order.keyId, amount: order.amount, currency: order.currency, name: order.name, description: order.description, order_id: order.orderId,
              handler: async (response) => { try { await apiRequest(`/payments/ride/${currentRide.id}/verify`, "POST", response, token); resolve(); onComplete?.(); } catch (error) { reject(error); } },
              modal: { ondismiss: () => reject(new Error("Payment was not completed. The ride remains pending.")) },
            });
            checkout.on("payment.failed", (event) => reject(new Error(event.error?.description || "Payment failed.")));
            checkout.open();
          });
        } catch (error) { setPaymentError(error.message); }
        finally { setPaying(false); }
      }} className="mt-4 rounded-lg bg-blue-700 px-4 py-2 font-bold text-white disabled:opacity-60">{paying ? "Opening secure checkout…" : "Pay securely with Razorpay"}</button>
      {paymentError && <p role="alert" className="mt-3 text-sm text-red-700">{paymentError}</p>}
    </div>
  );

  if (currentRide.status === "CANCELLED") return null;

  const statusSteps = [
    "REQUESTED",
    "ACCEPTED",
    "ARRIVED",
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
          Vehicle: <strong>{currentRide.rideCategory || "—"}</strong>
          {currentRide.distanceKm != null && <> · Route: <strong>{Number(currentRide.distanceKm).toFixed(1)} km</strong></>}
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
          Your map will appear after a QuickRide Captain accepts the ride and shares their location.
        </p>
      ) : ["ACCEPTED", "ARRIVED", "PICKED"].includes(currentRide.status) ? (
        <div className="mt-6">
          <RiderLocationShare rideId={currentRide.id} status={currentRide.status} token={token} />
          {currentRide.status === "ACCEPTED" && currentRide.driverArrivalReported
            && currentRide.pickupLatitude == null && currentRide.pickupLongitude == null && (
              <div className="my-4 rounded-xl border border-amber-200 bg-amber-50 p-4">
                <p className="font-semibold text-amber-900">Your QuickRide Captain reported reaching the typed pickup.</p>
                <p className="mt-1 text-sm text-amber-800">Confirm the Captain is physically with you to reveal the ride start code.</p>
                <button
                  type="button"
                  onClick={async () => {
                    setArrivalError("");
                    try {
                      const updated = await apiRequest(`/rides/${currentRide.id}/confirm-arrival`, "POST", null, token);
                      setCurrentRide(updated);
                    } catch (error) { setArrivalError(error.message); }
                  }}
                  className="mt-3 rounded-lg bg-amber-600 px-4 py-2 font-semibold text-white hover:bg-amber-700"
                >Confirm Captain is here</button>
              </div>
            )}
          {arrivalError && <p role="alert" className="my-3 text-sm text-red-700">{arrivalError}</p>}
          {currentRide.status === "ARRIVED" && (
            <div className="my-4 rounded-xl border border-emerald-200 bg-emerald-50 p-5">
              <p className="font-semibold text-emerald-900">Your ride start code</p>
              <p className="my-2 font-mono text-4xl font-bold tracking-[0.3em] text-emerald-800" aria-live="polite">{startOtp || "••••••"}</p>
              <p className="text-sm text-emerald-800">Give this code to your QuickRide Captain only when you are ready to start the ride.</p>
            </div>
          )}
          <LiveDriverMap
            driverLatitude={currentRide.driverLatitude}
            driverLongitude={currentRide.driverLongitude}
            driverUpdatedAt={currentRide.driverLocationUpdatedAt}
            riderLatitude={currentRide.riderLatitude}
            riderLongitude={currentRide.riderLongitude}
            riderUpdatedAt={currentRide.riderLocationUpdatedAt}
            pickupLatitude={currentRide.pickupLatitude}
            pickupLongitude={currentRide.pickupLongitude}
          />
        </div>
      ) : null}

    </div>
  );
}
