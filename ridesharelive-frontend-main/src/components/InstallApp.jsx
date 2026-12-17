import { useEffect, useState } from "react";

export default function InstallApp() {
  const [prompt, setPrompt] = useState(null);
  const [installed, setInstalled] = useState(false);
  useEffect(() => {
    const onPrompt = (event) => { event.preventDefault(); setPrompt(event); };
    const onInstalled = () => { setInstalled(true); setPrompt(null); };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => { window.removeEventListener("beforeinstallprompt", onPrompt); window.removeEventListener("appinstalled", onInstalled); };
  }, []);
  if (installed) return null;
  if (!prompt) return /iphone|ipad|ipod/i.test(navigator.userAgent) ? <p className="mt-4 text-center text-xs text-white/70">In Safari, tap Share, then “Add to Home Screen” to install QuickRide.</p> : null;
  return <button className="mt-4 rounded-lg border border-white/30 px-4 py-2 text-sm font-semibold text-white hover:bg-white/10" onClick={async () => { await prompt.prompt(); await prompt.userChoice; setPrompt(null); }}>Install QuickRide</button>;
}
