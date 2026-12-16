import { useCallback, useEffect, useState } from "react";
import { apiRequest } from "../api.jsx";

export default function LicenseReviewDashboard() {
  const [drivers, setDrivers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const token = localStorage.getItem("token");

  const refresh = useCallback(async () => {
    setError("");
    try {
      setDrivers(await apiRequest("/admin/drivers/pending", "GET", null, token));
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => { refresh(); }, [refresh]);

  const review = async (driverId, status) => {
    setError("");
    setNotice("");
    try {
      await apiRequest(`/admin/drivers/${driverId}/license-status`, "POST", { status }, token);
      setNotice(status === "VERIFIED" ? "QuickRide Captain marked verified." : "QuickRide Captain application rejected.");
      await refresh();
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  return (
    <main className="container mx-auto max-w-5xl px-4 py-8">
      <h1 className="mb-2 text-2xl font-bold text-slate-900">QuickRide Captain license review</h1>
      <p className="mb-6 text-slate-600">Check each license using your approved verification process before marking it verified. This screen does not call API Setu.</p>
      {error && <p role="alert" className="mb-4 rounded bg-red-50 p-3 text-red-800">{error}</p>}
      {notice && <p role="status" className="mb-4 rounded bg-green-50 p-3 text-green-800">{notice}</p>}
      {loading ? <p>Loading pending applications…</p> : drivers.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-6 text-slate-600">No pending QuickRide Captain applications.</div>
      ) : (
        <div className="space-y-4">
          {drivers.map((driver) => (
            <article key={driver.id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="grid gap-2 sm:grid-cols-3">
                <p><span className="font-semibold">Name:</span> {driver.name}</p>
                <p><span className="font-semibold">Email:</span> {driver.email}</p>
                <p><span className="font-semibold">License:</span> <span className="font-mono">{driver.drivingLicenseNumber}</span></p>
              </div>
              <div className="mt-4 flex flex-wrap gap-3">
                <button onClick={() => review(driver.id, "VERIFIED")} className="rounded-lg bg-emerald-600 px-4 py-2 font-semibold text-white hover:bg-emerald-700">Mark verified</button>
                <button onClick={() => review(driver.id, "REJECTED")} className="rounded-lg bg-rose-600 px-4 py-2 font-semibold text-white hover:bg-rose-700">Reject</button>
              </div>
            </article>
          ))}
        </div>
      )}
    </main>
  );
}
