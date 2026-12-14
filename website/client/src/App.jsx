import { useEffect, useState } from "react";
import { api } from "./api";
import CopilotDrawer from "./components/CopilotDrawer";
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
  const [status, setStatus] = useState({ ok: false, mongo: false });
  const [error, setError] = useState(null);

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
    api
      .getOverview()
      .then(setOverview)
      .catch((err) => setError(err.message));

    api
      .getHealth()
      .then((h) => setStatus({ ok: h.status === "ok", mongo: h.mongo }))
      .catch(() => setStatus({ ok: false, mongo: false }));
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
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-6 py-4">
          <div className="flex items-center gap-8">
            <button
              onClick={() => navigate("/")}
              className="inline-flex items-center gap-2.5 text-lg font-semibold tracking-tight text-white"
            >
              <RetentionMark className="h-6 w-6" />
              <span>Retention</span>
            </button>

            <nav className="hidden items-center gap-6 sm:flex">
              {NAV_ITEMS.map((item) => (
                <button
                  key={item.path}
                  onClick={() => navigate(item.path)}
                  className={`text-sm transition ${
                    route === item.path
                      ? "font-medium text-white"
                      : "text-neutral-400 hover:text-white"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-2.5 text-xs">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/10 px-3 py-1 text-neutral-400">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  status.ok ? "bg-emerald-400" : "bg-amber-400"
                }`}
              />
              {status.ok ? "ML Online" : "Connecting"}
            </span>
          </div>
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
            Could not reach backend ({error}). Start ml-service (port 8000) and website/server (port
            5000).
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
              Causal Uplift &amp; Budget Optimization Engine · Hillstrom RCT Benchmark
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-xs text-neutral-400">
            <button onClick={() => navigate("/")} className="hover:text-white">
              Overview
            </button>
            <button onClick={() => navigate("/simulator")} className="hover:text-white">
              Budget Planner
            </button>
            <button onClick={() => navigate("/customers")} className="hover:text-white">
              Check Customer
            </button>
            <button onClick={() => navigate("/contact")} className="hover:text-white">
              Contact Me
            </button>
            <button onClick={() => navigate("/privacy")} className="hover:text-white">
              Privacy Policy
            </button>
          </div>
        </div>
      </footer>

      <CopilotDrawer />
    </div>
  );
}
