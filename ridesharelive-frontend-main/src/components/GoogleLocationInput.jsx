import { useEffect, useRef, useState } from "react";
import { getPlaceSuggestions, hasGoogleMapsKey, resolvePlace } from "./googleMaps.js";

export default function GoogleLocationInput({ label, value, onChange, onSelect, selectedPlace, placeholder }) {
  const [suggestions, setSuggestions] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const requestId = useRef(0);

  useEffect(() => {
    const request = ++requestId.current;
    if (!hasGoogleMapsKey() || value.trim().length < 3 || selectedPlace?.label === value) {
      setSuggestions([]);
      return undefined;
    }
    const timer = setTimeout(async () => {
      setLoading(true);
      setError("");
      try {
        const next = await getPlaceSuggestions(value.trim());
        if (request === requestId.current) setSuggestions(next.slice(0, 5));
      } catch (err) {
        if (request === requestId.current) setError(err.message);
      } finally {
        if (request === requestId.current) setLoading(false);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [value, selectedPlace]);

  const chooseSuggestion = async (prediction) => {
    try {
      const place = await resolvePlace(prediction);
      onChange(place.label);
      onSelect(place);
      setSuggestions([]);
      setError("");
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="relative">
      <label className="mb-1 block font-semibold">{label}</label>
      <input
        type="text"
        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-3 text-gray-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
        value={value}
        onChange={(event) => { onChange(event.target.value); onSelect(null); }}
        placeholder={placeholder}
        autoComplete="off"
        required
      />
      {loading && <p className="mt-1 text-xs text-slate-500">Searching Google Maps…</p>}
      {hasGoogleMapsKey() && suggestions.length > 0 && (
        <ul className="absolute z-30 mt-1 max-h-64 w-full overflow-auto rounded-lg border border-slate-200 bg-white py-1 shadow-xl" role="listbox">
          {suggestions.map((suggestion, index) => (
            <li key={`${suggestion.placePrediction.placeId}-${index}`}>
              <button type="button" className="w-full px-4 py-3 text-left text-sm hover:bg-blue-50" onClick={() => chooseSuggestion(suggestion.placePrediction)}>
                {suggestion.placePrediction.text.toString()}
              </button>
            </li>
          ))}
        </ul>
      )}
      {selectedPlace && <p className="mt-1 text-xs text-emerald-700">Google Maps location selected</p>}
      {error && <p className="mt-1 text-xs text-red-700">{error}</p>}
      {!hasGoogleMapsKey() && <p className="mt-1 text-xs text-amber-800">Add VITE_GOOGLE_MAPS_API_KEY to enable place suggestions and road distance.</p>}
    </div>
  );
}
