import { useState } from "react";
import quickRideBg from "../assets/quickride-hero.svg";
import { apiRequest } from "../api.jsx";
import GoogleLocationInput from "./GoogleLocationInput.jsx";
import { geocodeAddress, getRoadRoute } from "./googleMaps.js";

const VEHICLES = [
  { name: "Bike", icon: "🏍️" },
  { name: "Car", icon: "🚗" },
  { name: "Premium", icon: "✨" },
  { name: "Car XL", icon: "🚙" },
  { name: "Parcel Bike", icon: "📦" },
];
const PAYMENT_MODES = ["CASH", "UPI", "CARD"];

export default function RideBookingForm({ onBook }) {
  const [pickup, setPickup] = useState("");
  const [pickupPlace, setPickupPlace] = useState(null);
  const [drop, setDrop] = useState("");
  const [dropPlace, setDropPlace] = useState(null);
  const [locatingPickup, setLocatingPickup] = useState(false);
  const [trip, setTrip] = useState(null);
  const [fareQuotes, setFareQuotes] = useState({});
  const [rideType, setRideType] = useState("");
  const [paymentMode, setPaymentMode] = useState("CASH");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [couponCode, setCouponCode] = useState("");
  const [coupon, setCoupon] = useState(null);

  const verifyCoupon = async () => {
    setError(""); setCoupon(null);
    if (!trip || !rideType || !couponCode.trim()) { setError("Choose a vehicle and enter a coupon code first."); return; }
    setBusy(true);
    try {
      const token = localStorage.getItem("token");
      const result = await apiRequest("/rides/coupon/verify", "POST", { code: couponCode, distanceKm: trip.distanceKm, rideCategory: rideType }, token);
      setCoupon({ code: couponCode.trim(), rideType, ...result });
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  };

  const changePickup = (value) => {
    setPickup(value);
    setPickupPlace(null);
    setTrip(null);
    setFareQuotes({});
    setRideType("");
    setCoupon(null);
  };
  const changeDrop = (value) => {
    setDrop(value);
    setDropPlace(null);
    setTrip(null);
    setFareQuotes({});
    setRideType("");
    setCoupon(null);
  };

  const useCurrentPickup = () => {
    setError("");
    if (!navigator.geolocation) {
      setError("This browser does not support live location. Choose a pickup suggestion instead.");
      return;
    }
    setLocatingPickup(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const point = { lat: coords.latitude, lng: coords.longitude };
        const label = `My current location (${coords.latitude.toFixed(5)}, ${coords.longitude.toFixed(5)})`;
        setPickup(label);
        setPickupPlace({ label, point });
        setTrip(null);
        setFareQuotes({});
        setRideType("");
        setLocatingPickup(false);
      },
      (locationError) => {
        setError(`Could not get your location: ${locationError.message}`);
        setLocatingPickup(false);
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 }
    );
  };

  const confirmRoute = async () => {
    setError("");
    setSuccess("");
    if ((!pickupPlace?.point && !pickup.trim()) || (!dropPlace?.point && !drop.trim())) {
      setError("Enter both pickup and drop locations, or use your live pickup location.");
      return;
    }
    setBusy(true);
    try {
      const token = localStorage.getItem("token");
      if (!token) throw new Error("Please sign in to see your trip fare.");
      const resolvedPickup = pickupPlace?.point ? pickupPlace : await geocodeAddress(pickup);
      const resolvedDrop = dropPlace?.point ? dropPlace : await geocodeAddress(drop);
      const route = await getRoadRoute(resolvedPickup.point, resolvedDrop.point);
      const quotes = await apiRequest("/rides/quotes", "POST", { distanceKm: route.distanceKm }, token);
      setPickup(resolvedPickup.label);
      setPickupPlace(resolvedPickup);
      setDrop(resolvedDrop.label);
      setDropPlace(resolvedDrop);
      setTrip(route);
      setFareQuotes(quotes);
      setRideType("");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const bookRide = async () => {
    setError("");
    setSuccess("");
    const token = localStorage.getItem("token");
    if (!token) {
      setError("Please log in before requesting a ride.");
      return;
    }
    if (!trip || !rideType) {
      setError("Confirm the route and select a vehicle category first.");
      return;
    }
    setBusy(true);
    let createdRide = null;
    try {
      const ride = {
        pickupLocation: pickupPlace.label,
        pickupLatitude: pickupPlace.point.lat,
        pickupLongitude: pickupPlace.point.lng,
        dropLocation: dropPlace.label,
        fare: coupon?.rideType === rideType && coupon?.code === couponCode.trim() ? coupon.fare : selectedFare,
        distanceKm: trip.distanceKm,
        rideCategory: rideType,
        status: "REQUESTED",
        paymentMode,
        couponCode: coupon?.rideType === rideType && coupon?.code === couponCode.trim() ? coupon.code : null,
      };
      const booked = await apiRequest("/rides/book", "POST", ride, token);
      createdRide = booked;
      if (paymentMode !== "CASH") {
        const order = await apiRequest(`/payments/ride/${booked.id}/order`, "POST", {}, token);
        if (!window.Razorpay) {
          await new Promise((resolve, reject) => {
            const script = document.createElement("script");
            script.src = "https://checkout.razorpay.com/v1/checkout.js";
            script.onload = resolve; script.onerror = () => reject(new Error("Could not load secure payment checkout."));
            document.body.appendChild(script);
          });
        }
        await new Promise((resolve, reject) => {
          const checkout = new window.Razorpay({
            key: order.keyId, amount: order.amount, currency: order.currency,
            name: order.name, description: order.description, order_id: order.orderId,
            prefill: {}, theme: { color: "#2563eb" },
            handler: async (response) => {
              try {
                await apiRequest(`/payments/ride/${booked.id}/verify`, "POST", response, token);
                resolve();
              } catch (verifyError) { reject(verifyError); }
            },
            modal: { ondismiss: () => reject(new Error("Payment was not completed. Your ride is not sent to drivers.")) },
          });
          checkout.on("payment.failed", (event) => reject(new Error(event.error?.description || "Payment failed. Your ride is not sent to drivers.")));
          checkout.open();
        });
      }
      setSuccess(paymentMode === "CASH" ? `Ride request sent to ${rideType} QuickRide Captains.` : `Payment confirmed. Your ride request was sent to ${rideType} QuickRide Captains.`);
      setPickup("");
      setPickupPlace(null);
      setDrop("");
      setDropPlace(null);
      setTrip(null);
      setFareQuotes({});
      setRideType("");
      setPaymentMode("CASH");
      setCouponCode(""); setCoupon(null);
      onBook?.();
    } catch (err) {
      setError(err.message);
      if (createdRide && paymentMode !== "CASH") onBook?.();
    } finally {
      setBusy(false);
    }
  };

  const selectedFare = rideType ? fareQuotes[rideType] ?? null : null;

  return (
    <section className="relative flex min-h-[70vh] w-full flex-col items-center justify-center bg-cover bg-center py-10" style={{ backgroundImage: `url(${quickRideBg})` }}>
      <div className="absolute inset-0 bg-white/50 backdrop-blur-sm" />
      <div className="relative z-10 mx-auto flex w-full max-w-3xl flex-col items-center rounded-2xl bg-white/95 p-6 shadow-xl md:p-8">
        <h1 className="mb-2 text-center text-4xl font-extrabold text-slate-900">Book your ride</h1>
        <p className="mb-6 text-center text-slate-600">Add your pickup and destination to see available fares.</p>

        <div className="w-full space-y-5">
          <div>
            <GoogleLocationInput label="Pickup location" value={pickup} onChange={changePickup} onSelect={(place) => { setPickupPlace(place); setTrip(null); setRideType(""); }} selectedPlace={pickupPlace} placeholder="Search pickup address" />
            <button type="button" onClick={useCurrentPickup} disabled={locatingPickup} className="mt-2 rounded-lg border border-blue-200 px-4 py-2 text-sm font-semibold text-blue-800 hover:bg-blue-50 disabled:opacity-60">
              {locatingPickup ? "Getting your location…" : "Use my live location for pickup"}
            </button>
          </div>
          <GoogleLocationInput label="Drop location" value={drop} onChange={changeDrop} onSelect={(place) => { setDropPlace(place); setTrip(null); setRideType(""); }} selectedPlace={dropPlace} placeholder="Search destination" />
          {!import.meta.env.VITE_GOOGLE_MAPS_API_KEY && <p className="text-xs text-slate-500">Address search and road distance use OpenStreetMap data. © OpenStreetMap contributors.</p>}

          <button type="button" onClick={confirmRoute} disabled={busy || !pickup.trim() || !drop.trim()} className="w-full rounded-xl bg-blue-700 px-5 py-3 font-bold text-white shadow hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50">
            {busy && !trip ? "Calculating road distance…" : "Confirm locations"}
          </button>

          {trip && (
            <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-4 md:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 p-4">
                <span className="font-semibold text-slate-800">Road distance: {trip.distanceKm.toFixed(1)} km</span>
                <span className="text-sm text-slate-600">Estimated drive: {trip.durationMinutes} min</span>
              </div>

              <fieldset>
                <legend className="mb-3 font-bold text-slate-900">Choose a vehicle</legend>
                <div className="grid gap-3 sm:grid-cols-2">
                  {VEHICLES.map((vehicle) => {
                    const price = fareQuotes[vehicle.name];
                    const selected = rideType === vehicle.name;
                    return (
                      <button key={vehicle.name} type="button" onClick={() => { setRideType(vehicle.name); setCoupon(null); }} aria-pressed={selected} className={`flex items-center justify-between rounded-xl border p-4 text-left transition ${selected ? "border-blue-600 bg-blue-50 ring-2 ring-blue-200" : "border-slate-200 hover:border-blue-300 hover:bg-slate-50"}`}>
                        <span className="flex items-center gap-3"><span className="text-2xl" aria-hidden="true">{vehicle.icon}</span><span><span className="block font-bold text-slate-900">{vehicle.name}</span><span className="text-xs text-slate-500">Distance-based fare</span></span></span>
                        <span className="font-extrabold text-slate-900">{price == null ? "—" : `₹${Number(coupon?.code === couponCode.trim() && coupon?.rideType === vehicle.name ? coupon.fare : price).toFixed(2)}`}</span>
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              <fieldset>
                <legend className="mb-3 font-bold text-slate-900">Payment option</legend>
                <div className="grid grid-cols-3 gap-2">
                  {PAYMENT_MODES.map((mode) => (
                    <button key={mode} type="button" onClick={() => setPaymentMode(mode)} aria-pressed={paymentMode === mode} className={`rounded-lg border px-3 py-3 font-semibold ${paymentMode === mode ? "border-blue-600 bg-blue-50 text-blue-800 ring-2 ring-blue-100" : "border-slate-200 text-slate-700 hover:bg-slate-50"}`}>
                      {mode === "CASH" ? "💵 Cash" : mode === "UPI" ? "📱 UPI" : "💳 Card"}
                    </button>
                  ))}
                </div>
              </fieldset>

              <div className="rounded-xl border border-slate-200 p-4">
                <label htmlFor="coupon-code" className="mb-2 block font-semibold text-slate-800">Coupon code</label>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input id="coupon-code" value={couponCode} onChange={(event) => { setCouponCode(event.target.value); setCoupon(null); }} placeholder="Enter coupon code" className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2" />
                  <button type="button" onClick={verifyCoupon} disabled={busy || !couponCode.trim()} className="rounded-lg border border-blue-300 px-4 py-2 font-semibold text-blue-800 disabled:opacity-50">Verify coupon</button>
                </div>
                {coupon && <p role="status" className="mt-2 text-sm text-emerald-700">Coupon applied · ₹{coupon.discount.toFixed(2)} off</p>}
              </div>

              <button type="button" onClick={bookRide} disabled={busy || !rideType || selectedFare == null} className="w-full rounded-xl bg-emerald-600 px-5 py-3 font-bold text-white shadow hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50">
                {busy ? "Processing securely…" : selectedFare == null ? "Select a vehicle to continue" : `${paymentMode === "CASH" ? "Confirm & request" : "Continue to secure payment"} ${rideType} · ₹${Number(coupon?.code === couponCode.trim() && coupon?.rideType === rideType ? coupon.fare : selectedFare).toFixed(2)}`}
              </button>
            </div>
          )}

          {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
          {success && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{success}</p>}
        </div>
      </div>
    </section>
  );
}
