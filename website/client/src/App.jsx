import { useEffect, useState } from "react";
import { api } from "./api";
import CustomerLabTab from "./components/CustomerLabTab";
import { ContactPage, NotFoundPage, PrivacyPage } from "./components/FooterPages";
import OverviewTab from "./components/OverviewTab";
import { RetentionMark } from "./components/RetentionLogo";
import SimulatorTab from "./components/SimulatorTab";

const NAV_ITEMS = [
  { path: "/", label: "Overview" },
  { path: "/simulator", label: "Budget Planner" },
  { path: "/customers", label: "Check Customer" },
];

export default function App() {
  const [route, setRoute] = useState(() => window.location.pathname || "/");
  const [overview, setOverview] = useState(null);
  const [error, setError] = useState(null);
  const [scrollPct, setScrollPct] = useState(0);

  const navigate = (path) => {
    if (path !== route) {
      window.history.pushState({}, "", path);
      setRoute(path);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  useEffect(() => {
    const onPop = () => setRoute(window.location.pathname || "/");
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  useEffect(() => {
    const onScroll = () => {
      const doc = document.documentElement;
      const max = doc.scrollHeight - window.innerHeight;
      setScrollPct(max > 0 ? Math.min(100, (window.scrollY / max) * 100) : 0);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [route]);

  useEffect(() => {
    api
      .getOverview()
      .then(setOverview)
      .catch((err) => setError(err.message));
  }, []);

  const renderPage = () => {
    if (route === "/") {
      return <OverviewTab overview={overview} onNavigate={navigate} />;
    }
    if (route === "/simulator") {
      return <SimulatorTab />;
    }
    if (route === "/customers") {
      return <CustomerLabTab />;
    }
    if (route === "/contact") {
      return <ContactPage />;
    }
    if (route === "/privacy") {
      return <PrivacyPage />;
    }
    return <NotFoundPage onGoHome={() => navigate("/")} />;
  };

  return (
    <div className="flex min-h-screen flex-col bg-black text-white">
      <header className="sticky top-0 z-30 border-b border-white/10 bg-black/85 backdrop-blur-md">
        <div
          className="h-[2px] bg-[#10E59A] transition-[width] duration-150 ease-out"
          style={{ width: `${scrollPct}%` }}
        />
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-6 px-6 py-5">
          <div className="flex items-center gap-10">
            <button
              onClick={() => navigate("/")}
              className="inline-flex items-center gap-3 text-xl font-bold tracking-tight text-white transition hover:opacity-85"
            >
              <RetentionMark className="h-8 w-8" />
              <span>Retention</span>
            </button>

            <nav className="hidden items-center gap-7 sm:flex">
              {NAV_ITEMS.map((item) => (
                <button
                  key={item.path}
                  onClick={() => navigate(item.path)}
                  className={`text-[15px] transition ${
                    route === item.path
                      ? "font-semibold text-white"
                      : "font-medium text-neutral-400 hover:text-white"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </nav>
          </div>

          <button
            onClick={() => navigate("/simulator")}
            className="hidden rounded-full border border-white/20 px-5 py-2 text-sm font-semibold text-neutral-100 transition hover:border-white/50 hover:bg-white/[0.06] hover:text-white sm:inline-flex"
          >
            Try Planner
          </button>
        </div>

        <div className="flex gap-5 overflow-x-auto border-t border-white/5 px-6 py-2.5 sm:hidden">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.path}
              onClick={() => navigate(item.path)}
              className={`shrink-0 text-xs ${
                route === item.path ? "font-medium text-white" : "text-neutral-400"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-6">
        {error && (
          <div className="mt-6 rounded-2xl border border-rose-500/30 bg-rose-950/20 p-4 text-sm text-rose-300">
            Could not reach backend ({error}). Please verify the server and ML service are online.
          </div>
        )}
        {renderPage()}
      </main>

      <footer className="mt-16 border-t border-white/10">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-6 py-10 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="inline-flex items-center gap-2 text-sm font-semibold text-white">
              <RetentionMark className="h-4 w-4" />
              <span>Retention</span>
            </div>
            <p className="mt-1 text-xs text-neutral-500">
              Causal Uplift &amp; Budget Optimization Engine · Built by Abhishek Mishra
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-xs text-neutral-400">
            <button onClick={() => navigate("/")} className="transition hover:text-white">
              Overview
            </button>
            <button onClick={() => navigate("/simulator")} className="transition hover:text-white">
              Budget Planner
            </button>
            <button onClick={() => navigate("/customers")} className="transition hover:text-white">
              Check Customer
            </button>
            <button onClick={() => navigate("/contact")} className="transition hover:text-white">
              Contact Me
            </button>
            <button onClick={() => navigate("/privacy")} className="transition hover:text-white">
              Privacy Policy
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
