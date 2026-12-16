import { useEffect, useState } from "react";
import quickRideLogo from "./assets/quickride-system.svg";
import quickRideHero from "./assets/quickride-hero.svg";
import quickRideSafety from "./assets/quickride-safety.svg";
import Login from "./Login";
import Signup from "./Signup";
import RiderDashboard from "./pages/RiderDashboard";
import DriverDashboard from "./pages/DriverDashboard";
import LicenseReviewDashboard from "./pages/LicenseReviewDashboard";

function App() {
  const [showAuth, setShowAuth] = useState(false);
  const [authMode, setAuthMode] = useState("login");
  const [authNotice, setAuthNotice] = useState("");
  const [signupRole, setSignupRole] = useState("RIDER");
  const [signupRoleLocked, setSignupRoleLocked] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [role, setRole] = useState(
    localStorage.getItem("role")?.toLowerCase() || "guest"
  );
  const [currentPage, setCurrentPage] = useState("home");

  const openAuth = (mode = "login", requestedRole = "RIDER", lockRequestedRole = false) => {
    setAuthMode(mode);
    setSignupRole(requestedRole);
    setSignupRoleLocked(lockRequestedRole);
    setAuthNotice("");
    setShowAuth(true);
  };

  const handleSignup = (result) => {
    setAuthMode("login");
    setAuthNotice(result?.message || "");
  };

  const handleLogin = (data) => {
    setRole(data.role.toLowerCase());
    setShowAuth(false);
    setCurrentPage(data.role.toLowerCase());
  };

  const handleLogout = () => {
    setRole("guest");
    setCurrentPage("home");
    localStorage.removeItem("token");
    localStorage.removeItem("name");
    localStorage.removeItem("role");
    localStorage.removeItem("userId");
  };

  useEffect(() => {
    if (role === "rider") setCurrentPage("rider");
    else if (role === "driver") setCurrentPage("driver");
    else if (role === "admin") setCurrentPage("admin");
    else setCurrentPage("home");
  }, [role]);

  useEffect(() => {
    if (!showAuth) return undefined;
    const closeOnEscape = (event) => { if (event.key === "Escape") setShowAuth(false); };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [showAuth]);

  return (
    <div className="app-shell flex flex-col min-h-screen bg-gray-50 w-full">
      {/* Header */}
      <header className="site-header text-white">
        <div className="container mx-auto flex items-center justify-between gap-5 px-6 py-3">
          <a href="#home" className="flex shrink-0 items-center gap-3" aria-label="QuickRide home">
            <span className="brand-logo-frame"><img src={quickRideLogo} alt="QuickRide logo" /></span>
            <span className="font-extrabold text-xl tracking-tight">QuickRide <span className="brand-header-caption">Ride with freedom</span></span>
          </a>
          {role === "guest" && (
            <nav className="hidden items-center gap-7 text-sm font-semibold text-white/85 md:flex" aria-label="Main navigation">
              <a className="brand-nav-link" href="#how-it-works">How it works</a>
              <a className="brand-nav-link" href="#services">Our rides</a>
              <a className="brand-nav-link" href="#safety">Safety</a>
            </nav>
          )}
          <div className="flex items-center gap-2">
            {role === "guest" && (
              <button type="button" className="header-menu-button md:hidden" aria-label="Toggle navigation menu" aria-expanded={mobileMenuOpen} onClick={() => setMobileMenuOpen((open) => !open)}>
                {mobileMenuOpen ? "×" : "☰"}
              </button>
            )}
            {role === "guest" ? (
              <>
                <button className="header-login" onClick={() => openAuth("login")}>Log in</button>
                <button className="header-signup hidden sm:block" onClick={() => openAuth("signup", "RIDER")}>Get started <span aria-hidden="true">↗</span></button>
              </>
            ) : (
              <button className="header-login" onClick={handleLogout}>Log out</button>
            )}
          </div>
          {mobileMenuOpen && role === "guest" && (
            <nav className="brand-mobile-nav md:hidden" aria-label="Mobile navigation">
              <a href="#how-it-works" onClick={() => setMobileMenuOpen(false)}>How it works <span>→</span></a>
              <a href="#services" onClick={() => setMobileMenuOpen(false)}>Our rides <span>→</span></a>
              <a href="#safety" onClick={() => setMobileMenuOpen(false)}>Safety <span>→</span></a>
              <button onClick={() => { setMobileMenuOpen(false); openAuth("signup", "DRIVER", true); }}>Register as a new driver <span>↗</span></button>
            </nav>
          )}
        </div>
      </header>

      <main className="flex-1 w-full overflow-y-auto">
        {/* Home Section */}
        {/* <section className="py-20 flex flex-col items-center justify-center min-h-[80vh] w-full">
          <h1 className="text-4xl font-bold mb-8">Book Your Ride</h1>
          <div className="bg-white rounded-xl p-8 w-full max-w-md mx-auto">
            <p className="text-center text-gray-500">
              Please login to book a ride
            </p>
          </div>
        </section> */}
        {currentPage === "rider" ? (
          <RiderDashboard />
        ) : currentPage === "driver" ? (
          <DriverDashboard />
        ) : currentPage === "admin" ? (
          <LicenseReviewDashboard />
        ) : (
          <>
            <section id="home" className="brand-hero w-full flex flex-col md:flex-row items-center justify-center gap-12">
              <div className="flex-1 flex flex-col justify-center items-start max-w-xl px-6">
                <div className="brand-eyebrow"><span className="brand-eyebrow-dot" /> YOUR CITY. YOUR RIDE.</div>
                <h2 className="text-4xl font-bold mb-2 text-gray-900">
                  Move your way.<br />
                  <span className="inline-block border-b-4 border-yellow-400 pb-1">Ride with QuickRide.</span>
                </h2>
                <p className="text-xl text-gray-700 mb-8 mt-4">
                  Two wheels, four wheels, and your next adventure. Book a ride with clear fares and live trip updates.
                </p>
                <div className="flex w-full flex-wrap gap-3">
                  <button onClick={() => openAuth("signup", "RIDER", true)} className="hero-cta text-white">Book a ride <span aria-hidden="true">→</span></button>
                  <button onClick={() => openAuth("signup", "DRIVER", true)} className="hero-captain-cta">Register as a new driver <span aria-hidden="true">↗</span></button>
                </div>
                <div className="hero-assurance"><span>✓</span> Live ride updates <span className="assurance-divider">·</span> Clear category fares</div>
              </div>
              <div className="hero-image-wrap flex-1 flex justify-center items-center max-w-lg px-6">
                <div className="hero-image-orbit" />
                <img
                  src={quickRideHero}
                  alt="QuickRide city ride illustration with a Captain and passenger"
                  className="rounded-2xl object-cover w-full h-80"
                />
                <div className="hero-image-tag"><span>✦</span> Your ride is a tap away</div>
              </div>
            </section>

            {/* How It Works Section */}
            <section id="how-it-works" className="py-16 w-full bg-gradient-to-r from-yellow-50 to-blue-50">
              <h2 className="text-3xl font-bold text-center mb-10 text-gray-900">
                How It Works
              </h2>
              <div className="flex flex-col md:flex-row justify-center items-center gap-8 max-w-5xl mx-auto">
                {[
                  {
                    icon: "📱",
                    title: "Request a Ride",
                    desc: "Enter your pickup and drop locations and request a ride instantly.",
                  },
                  {
                    icon: "🤝",
                    title: "Get Matched",
                    desc: "We match you with a nearby QuickRide Captain for pickup.",
                  },
                  {
                    icon: "🛵",
                    title: "Enjoy Your Trip",
                    desc: "Sit back, relax, and enjoy a safe, affordable ride.",
                  },
                  {
                    icon: "💳",
                    title: "Easy Payment",
                    desc: "Pay seamlessly with cash, card, or wallet after your ride.",
                  },
                ].map((step, idx) => (
                  <div
                    key={step.title}
                    className="flex flex-col items-center bg-white rounded-xl shadow-md p-6 w-64 transition-transform hover:-translate-y-2 hover:shadow-xl"
                  >
                    <div className="text-5xl mb-4">{step.icon}</div>
                    <h3 className="font-bold text-lg mb-2 text-gray-800">
                      {step.title}
                    </h3>
                    <p className="text-gray-600 text-center">{step.desc}</p>
                    {idx < 3 && (
                      <div className="hidden md:block w-8 h-1 bg-yellow-400 mt-4 mb-0"></div>
                    )}
                  </div>
                ))}
              </div>
            </section>

            {/* Stats Section */}
            <section className="py-16 w-full bg-white">
              <div className="max-w-5xl mx-auto flex flex-wrap justify-center gap-12">
                {[
                  { label: "Rides Completed", value: "1M+" },
                  { label: "Happy Users", value: "500K+" },
                  { label: "Cities Covered", value: "100+" },
                  { label: "Avg. Rating", value: "4.8/5" },
                ].map((stat) => (
                  <div key={stat.label} className="flex flex-col items-center">
                    <div className="text-4xl font-extrabold text-blue-600 mb-2 animate-pulse">
                      {stat.value}
                    </div>
                    <div className="text-lg text-gray-700 font-semibold">
                      {stat.label}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Why Choose Us Section */}
            <section className="py-16 w-full bg-gradient-to-r from-blue-50 to-purple-50">
              <h2 className="text-3xl font-bold text-center mb-10 text-gray-900">
                Why Choose Us?
              </h2>
              <div className="flex flex-wrap justify-center gap-8 max-w-5xl mx-auto">
                {[
                  {
                    icon: "⏱️",
                    title: "Instant Booking",
                    desc: "Book a ride in seconds with our easy-to-use app.",
                  },
                  {
                    icon: "🛡️",
                    title: "Verified Captains",
                    desc: "QuickRide Captains are reviewed before they can accept trips.",
                  },
                  {
                    icon: "💸",
                    title: "Affordable Fares",
                    desc: "Transparent pricing with no hidden charges.",
                  },
                  {
                    icon: "📍",
                    title: "Live Tracking",
                    desc: "Track your ride in real-time from start to finish.",
                  },
                  {
                    icon: "📞",
                    title: "24/7 Support",
                    desc: "We're here for you anytime, anywhere.",
                  },
                ].map((benefit) => (
                  <div
                    key={benefit.title}
                    className="flex flex-col items-center bg-white rounded-xl shadow-md p-6 w-64 transition-transform hover:-translate-y-2 hover:shadow-xl"
                  >
                    <div className="text-4xl mb-4">{benefit.icon}</div>
                    <h3 className="font-bold text-lg mb-2 text-gray-800">
                      {benefit.title}
                    </h3>
                    <p className="text-gray-600 text-center">{benefit.desc}</p>
                  </div>
                ))}
              </div>
            </section>

            {/* Testimonials Section */}
            <section className="py-16 w-full bg-white">
              <h2 className="text-3xl font-bold text-center mb-10 text-gray-900">
                What Our Users Say
              </h2>
              <div className="flex flex-wrap justify-center gap-8 max-w-5xl mx-auto">
                {[
                  {
                    name: "Amit S.",
                    text: "Super quick and affordable! My go-to app for daily commutes.",
                    rating: 5,
                  },
                  {
                    name: "Priya K.",
                    text: "QuickRide Captains are always polite and the rides are safe.",
                    rating: 5,
                  },
                  {
                    name: "Rahul D.",
                    text: "Love the live tracking and easy payments!",
                    rating: 4,
                  },
                ].map((testimonial) => (
                  <div
                    key={testimonial.name}
                    className="bg-gray-50 rounded-xl shadow-md p-6 w-80 flex flex-col items-center"
                  >
                    <div className="flex items-center mb-2">
                      {Array.from({ length: testimonial.rating }).map(
                        (_, i) => (
                          <span key={i} className="text-yellow-400 text-xl">
                            ★
                          </span>
                        )
                      )}
                      {Array.from({ length: 5 - testimonial.rating }).map(
                        (_, i) => (
                          <span key={i} className="text-gray-300 text-xl">
                            ★
                          </span>
                        )
                      )}
                    </div>
                    <p className="text-gray-700 italic mb-2 text-center">
                      "{testimonial.text}"
                    </p>
                    <div className="font-semibold text-gray-900">
                      - {testimonial.name}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* About Section (Safety for all) */}
            <section id="safety" className="py-16 w-full bg-white flex flex-col md:flex-row items-center justify-center gap-12">
              <div className="flex-1 flex justify-center items-center max-w-lg px-6 order-1 md:order-none">
                <img
                  src={quickRideSafety}
                  alt="Safety for all"
                  className="rounded-2xl object-cover w-full h-80"
                />
              </div>
              <div className="flex-1 flex flex-col justify-center items-start max-w-xl px-6 order-2 md:order-none">
                <h1 className="text-4xl font-bold mb-4 text-gray-900">
                  Safety for all
                  <div className="w-16 h-1 bg-yellow-400 mt-2 mb-4"></div>
                </h1>
                <p className="text-xl text-gray-700 mb-8">
                  At QuickRide, your safety is our priority. We're dedicated to
                  making every ride safe and comfortable.
                </p>
                <button onClick={() => openAuth("signup", "RIDER")} className="safety-cta">Ride with peace of mind <span aria-hidden="true">→</span></button>
              </div>
            </section>

            {/* Services Section */}
            <section id="services" className="py-16 bg-gray-100 w-full">
              <h2 className="text-3xl font-bold text-center mb-10">
                Our Services
              </h2>
              <div className="flex flex-wrap justify-center gap-6 w-full">
                {[
                  {
                    title: "Bike",
                    desc: "Quick trips through the city",
                    rate: "₹10/km",
                    icon: "🚗",
                  },
                  {
                    title: "Car",
                    desc: "Comfortable everyday rides",
                    rate: "₹13/km",
                    icon: "🚕",
                  },
                  {
                    title: "Premium",
                    desc: "A little extra comfort on the way",
                    rate: "₹14/km",
                    icon: "👑",
                  },
                  {
                    title: "Car XL",
                    desc: "More room for people and bags",
                    rate: "₹15/km",
                    icon: "🚙",
                  },
                  {
                    title: "Parcel Bike",
                    desc: "Send parcels across town",
                    rate: "₹10.50/km",
                    icon: "📦",
                  },
                ].map((s) => (
                  <div
                    key={s.title}
                    className="brand-service-card bg-white rounded-xl p-6 w-64 flex flex-col items-center"
                  >
                    <div className="text-4xl mb-2">{s.icon}</div>
                    <h3 className="font-bold text-xl mb-2">{s.title}</h3>
                    <p className="mb-2 text-center">{s.desc}</p>
                    <div className="mb-4 text-lg font-extrabold text-emerald-900">{s.rate}</div>
                    <button type="button" onClick={() => openAuth("signup", "RIDER", true)} className="service-action">Choose this ride <span aria-hidden="true">→</span></button>
                  </div>
                ))}
              </div>
            </section>

            <section className="brand-bottom-cta w-full px-6 py-16 text-center">
              <div className="bottom-cta-glow" />
              <img src={quickRideLogo} alt="QuickRide logo" className="bottom-cta-logo" />
              <p className="brand-eyebrow justify-center"><span className="brand-eyebrow-dot" /> RIDE. EARN. REPEAT.</p>
              <h2 className="mb-3 text-3xl font-extrabold text-white md:text-4xl">Your next ride starts here.</h2>
              <p className="mx-auto mb-7 max-w-xl text-white/70">Book a ride or join the QuickRide Captain community. Your city is ready.</p>
              <div className="relative z-10 flex flex-wrap justify-center gap-3">
                <button onClick={() => openAuth("signup", "RIDER", true)} className="bottom-cta-button">Ride with QuickRide <span aria-hidden="true">→</span></button>
                <button onClick={() => openAuth("signup", "DRIVER", true)} className="bottom-cta-outline">Register as a new driver <span aria-hidden="true">↗</span></button>
              </div>
            </section>
          </>
        )}
      </main>

      {showAuth && (
        <div className="auth-backdrop fixed inset-0 z-50 flex items-center justify-center" onMouseDown={(event) => { if (event.target === event.currentTarget) setShowAuth(false); }}>
          <div className="auth-card relative grid w-full max-w-5xl grid-cols-1 overflow-hidden bg-white p-0 md:grid-cols-[0.9fr_1.1fr]" role="dialog" aria-modal="true" aria-labelledby="auth-heading">
            <aside className="auth-brand-panel relative hidden min-h-[630px] flex-col justify-between overflow-hidden p-9 text-white md:flex">
              <img src={quickRideSafety} alt="QuickRide Captain sharing a helmet with a rider" className="auth-brand-photo" />
              <div className="auth-brand-shade" />
              <div className="relative z-10 flex items-center gap-3">
                <span className="brand-logo-frame"><img src={quickRideLogo} alt="QuickRide logo" /></span>
                <span className="text-xl font-extrabold">QuickRide</span>
              </div>
              <div className="relative z-10 pb-3">
                <span className="auth-brand-kicker">YOUR CITY, YOUR WAY</span>
                <h3 className="mb-3 mt-3 text-4xl font-extrabold leading-tight">Good journeys<br />begin together.</h3>
                <p className="max-w-sm text-sm leading-6 text-white/85">Get where you’re going with a ride that fits your day.</p>
                <div className="mt-7 flex items-center gap-2 text-sm font-semibold"><span className="auth-brand-check">✓</span> Live trip updates <span className="px-1 text-white/50">·</span> Clear fares</div>
              </div>
            </aside>

            <section className="auth-form-panel relative p-6 sm:p-9 md:p-11">
              <button aria-label="Close sign in dialog" className="auth-close absolute right-4 top-4" onClick={() => setShowAuth(false)}>×</button>
              <div className="mb-7 flex items-center gap-3 md:hidden">
                <span className="brand-logo-frame"><img src={quickRideLogo} alt="QuickRide logo" /></span>
                <span className="font-extrabold text-emerald-950">QuickRide</span>
              </div>
              <p className="auth-form-eyebrow">WELCOME TO QUICKRIDE</p>
              <h2 id="auth-heading" className="mt-2 text-3xl font-extrabold text-slate-950">
                {authMode === "login" ? "Welcome back" : signupRole === "DRIVER" ? "Join as a QuickRide Captain" : "Create your account"}
              </h2>
              <p className="mb-6 mt-2 text-sm leading-6 text-slate-600">
                {authMode === "login" ? "Sign in to continue your journey." : signupRole === "DRIVER" ? "Set up your vehicle category and Captain details." : "A smoother ride is just around the corner."}
              </p>
              {authMode === "signup" && signupRoleLocked && (
                <div className="mb-5 rounded-xl border border-emerald-100 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-900">
                  {signupRole === "DRIVER" ? "QuickRide Captain registration" : "Rider account registration"}
                </div>
              )}
              {authNotice && <p role="status" className="mb-4 rounded-xl border border-blue-100 bg-blue-50 p-3 text-sm text-blue-900">{authNotice}</p>}
              <div className="auth-mode-switch mb-6" role="tablist" aria-label="Account access">
                <button role="tab" aria-selected={authMode === "login"} className={authMode === "login" ? "auth-mode-active" : ""} onClick={() => { setAuthNotice(""); setAuthMode("login"); }}>Log in</button>
                <button role="tab" aria-selected={authMode === "signup"} className={authMode === "signup" ? "auth-mode-active" : ""} onClick={() => { setAuthNotice(""); setAuthMode("signup"); }}>Sign up</button>
              </div>
              {authMode === "login" ? (
                <Login onLogin={handleLogin} />
              ) : (
                <Signup initialRole={signupRole} roleLocked={signupRoleLocked} onRoleChange={setSignupRole} onSignup={handleSignup} />
              )}
              <p className="auth-privacy-note">By continuing, you agree to use your QuickRide account responsibly.</p>
            </section>
          </div>
        </div>
      )}
      <footer className="brand-footer text-white">
        <a href="#home" className="flex items-center gap-3" aria-label="Back to QuickRide home"><span className="brand-logo-frame"><img src={quickRideLogo} alt="QuickRide logo" /></span><span className="font-bold">QuickRide</span></a>
        <span>© 2026 QuickRide. Built for riders and QuickRide Captains.</span>
        <a href="#home" className="footer-top-link">Back to top ↑</a>
      </footer>
    </div>
  );
}

export default App;
