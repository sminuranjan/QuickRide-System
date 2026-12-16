
import { useState, useEffect } from "react";
import { apiRequest } from "../api.jsx";

export default function RideHistory() {

  const [rides, setRides] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {

    const token = localStorage.getItem("token");
    let active = true;

    const fetchRides = async () => {
      try {
        const data = await apiRequest(
          "/rides/history",
          "GET",
          null,
          token
        );

        if (active) {
          setRides(data);
          setError("");
        }

      } catch (err) {
        if (active) setError(err.message);
      } finally {
        if (active) setLoading(false);
      }
    };

    fetchRides();

    const interval = setInterval(fetchRides, 10000);

    return () => {
      active = false;
      clearInterval(interval);
    };

  }, []);

  if (loading) return <p>Loading ride history...</p>;

  if (error) {
    return <p className="text-red-500">{error}</p>;
  }

  if (rides.length === 0) {
    return <p>No rides found.</p>;
  }

  return (
    <div className="mt-8">

      <h2 className="text-2xl font-bold mb-6 text-blue-700">
        Ride History
      </h2>

      <div className="overflow-x-auto">

        <table className="min-w-full bg-white shadow-lg">

          <thead className="bg-blue-50">
            <tr>
              <th className="p-3 text-left">Pickup</th>
              <th className="p-3 text-left">Drop</th>
              <th className="p-3 text-left">Fare</th>
              <th className="p-3 text-left">Status</th>
              <th className="p-3 text-left">Payment</th>
            </tr>
          </thead>

          <tbody>
            {rides.map((ride) => (
              <tr key={ride.id} className="border-t">

                <td className="p-3">
                  {ride.pickupLocation}
                </td>

                <td className="p-3">
                  {ride.dropLocation}
                </td>

                <td className="p-3">
                  ₹{ride.fare}
                </td>

                <td className="p-3">
                  {ride.status}
                </td>

                <td className="p-3">
                  {ride.paymentMode || "-"}
                </td>

              </tr>
            ))}
          </tbody>

        </table>

      </div>

    </div>
  );
}
