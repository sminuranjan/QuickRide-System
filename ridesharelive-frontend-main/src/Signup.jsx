import { useState } from "react";
import { apiRequest } from "./api.jsx";

export default function Signup({ onSignup, initialRole = "RIDER", roleLocked = false, onRoleChange }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState(initialRole);
  const [drivingLicenseNumber, setDrivingLicenseNumber] = useState("");
  const [vehicleCategory, setVehicleCategory] = useState("Bike");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    try {
      const data = await apiRequest("/auth/signup", "POST", {
        name,
        email,
        password,
        role,
        drivingLicenseNumber,
        vehicleCategory,
      });
      setSuccess(data.message || "Signup successful.");
      onSignup && onSignup(data);
    } catch (err) {
      setError("Sign-up failed: " + err.message);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <input
        type="text"
        placeholder="Name"
        className="w-full border rounded px-3 py-2 bg-white text-gray-900"
        value={name}
        onChange={(e) => setName(e.target.value)}
        required
      />
      <input
        type="email"
        placeholder="Email"
        className="w-full border rounded px-3 py-2 bg-white text-gray-900"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        required
      />
      <div className="relative">
        <input
          type={showPassword ? "text" : "password"}
          placeholder="Create a password"
          autoComplete="new-password"
          className="w-full border rounded px-3 py-2 pr-20 bg-white text-gray-900"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          minLength={8}
          required
        />
        <button type="button" onClick={() => setShowPassword((visible) => !visible)} className="absolute inset-y-0 right-3 text-sm font-semibold text-emerald-800">
          {showPassword ? "Hide" : "Show"}
        </button>
      </div>
      {!roleLocked && <select
        className="w-full border rounded px-3 py-2 bg-white text-gray-900"
        value={role}
        onChange={(e) => {
          setRole(e.target.value);
          onRoleChange?.(e.target.value);
        }}
      >
        <option value="RIDER">Rider</option>
        <option value="DRIVER">QuickRide Captain</option>
      </select>}
      {role === "DRIVER" && (
        <div className="space-y-3 rounded-lg border border-amber-200 bg-amber-50 p-4">
          <label className="block text-sm font-semibold text-gray-800" htmlFor="vehicle-category">Vehicle category</label>
          <select id="vehicle-category" value={vehicleCategory} onChange={(event) => setVehicleCategory(event.target.value)} className="w-full rounded border bg-white px-3 py-2 text-gray-900">
            {["Bike", "Car", "Premium", "Car XL", "Parcel Bike"].map((category) => <option key={category}>{category}</option>)}
          </select>
          <label className="block text-sm font-semibold text-gray-800" htmlFor="driver-license-number">
            Driving license number
          </label>
          <input
            id="driver-license-number"
            type="text"
            autoComplete="off"
            placeholder="Enter your driving license number"
            className="w-full rounded border bg-white px-3 py-2 text-gray-900"
            value={drivingLicenseNumber}
            onChange={(e) => setDrivingLicenseNumber(e.target.value)}
            required
          />
          <p className="text-xs text-amber-900">The licence number is checked for valid format only; government verification is not performed.</p>
        </div>
      )}
      {error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</div>}
      {success && <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">{success}</div>}
      <button
        type="submit"
        className="w-full bg-emerald-900 py-3 font-bold text-white shadow-lg shadow-emerald-950/10 transition hover:-translate-y-0.5 hover:bg-emerald-800"
      >
        Sign Up
      </button>
      {success && onSignup && (
        <button type="button" onClick={() => onSignup()} className="w-full rounded border border-blue-600 py-2 font-semibold text-blue-700">
          Go to Login
        </button>
      )}
    </form>
  );
}
