import { useEffect, useState } from "react";
import { BookmarkPlus, Check, Download, Loader2 } from "lucide-react";
import { api } from "../api";
import { deltaColorClass, formatCurrencyDelta, formatPercentDelta } from "../format";

export default function SimulatorTab() {
  const [budgetStr, setBudgetStr] = useState("500");
  const [costStr, setCostStr] = useState("0.25");
  const [marginStr, setMarginStr] = useState("45");
  const [excludeSleepingDogs, setExcludeSleepingDogs] = useState(true);

  const [sim, setSim] = useState(null);
  const [savedList, setSavedList] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [savedOk, setSavedOk] = useState(false);
  const [error, setError] = useState(null);
  const [lastRunAt, setLastRunAt] = useState(null);

  const parsedParams = () => ({
    monthly_budget: Math.max(1, Number(budgetStr) || 500),
    offer_cost: Math.max(0.01, Number(costStr) || 0.25),
    gross_margin: Math.min(1, Math.max(0.01, (Number(marginStr) || 45) / 100)),
    exclude_sleeping_dogs: excludeSleepingDogs,
  });

  const runSimulation = async (override) => {
    setLoading(true);
    setError(null);
    const p = override || parsedParams();
    try {
      const res = await api.simulateBudget({ ...p, limit: 25 });
      setSim(res);
      setLastRunAt(new Date().toLocaleTimeString());
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const loadSaved = async () => {
    try {
      const res = await api.getSimulations();
      setSavedList(res.simulations || []);
    } catch {
      setSavedList([]);
    }
  };

  useEffect(() => {
    runSimulation({
      monthly_budget: 500,
      offer_cost: 0.25,
      gross_margin: 0.45,
      exclude_sleeping_dogs: true,
    });
    loadSaved();
  }, []);

  const handleSave = async () => {
    if (!sim) return;
    setSaving(true);
    setSavedOk(false);
    const p = parsedParams();
    try {
      const up = sim.policies.uplift_optimizer;
      const pr = sim.policies.propensity_baseline;
      await api.saveSimulation({
        name: `$${p.monthly_budget} Budget · $${p.offer_cost.toFixed(2)} Cost`,
        monthly_budget: p.monthly_budget,
        offer_cost: p.offer_cost,
        gross_margin: p.gross_margin,
        exclude_sleeping_dogs: p.exclude_sleeping_dogs,
        uplift_net_profit: up.net_profit,
        uplift_roi_pct: up.roi_pct,
        propensity_net_profit: pr.net_profit,
        n_targeted: up.n_targeted,
      });
      setSavedOk(true);
      await loadSaved();
      setTimeout(() => setSavedOk(false), 2000);
    } finally {
      setSaving(false);
    }
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      const blob = await api.exportTargetsCsv({ ...parsedParams(), limit: 500 });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "campaign_target_list.csv";
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setExporting(false);
    }
  };

  const up = sim?.policies?.uplift_optimizer;
  const pr = sim?.policies?.propensity_baseline;
  const all = sim?.policies?.send_to_everyone;

  return (
    <div className="space-y-8 py-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-6">
        <div className="max-w-2xl">
          <div className="font-mono text-xs text-neutral-500">CAMPAIGN BUDGET PLANNER</div>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight text-white">
            Plan Your Marketing Budget &amp; Profit
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-neutral-400">
            Enter how much you can spend, the cost per offer, and your product profit margin. Our AI
            picks only profitable customers within your budget and compares real profit against
            old-style buyer prediction (Propensity) and messaging everyone.
          </p>
        </div>
        {lastRunAt && (
          <div className="font-mono text-xs text-neutral-500">
            {loading ? "Computing..." : `Updated ${lastRunAt}`}
          </div>
        )}
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-950/20 px-4 py-3 text-sm text-rose-300">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            runSimulation();
          }}
          className="lg:col-span-4 rounded-2xl border border-white/10 bg-[#0d0d0d] p-6 space-y-6 h-fit"
        >
          <div>
            <div className="flex items-center justify-between text-xs text-neutral-400">
              <span>Monthly Budget ($)</span>
              <input
                type="text"
                inputMode="decimal"
                value={budgetStr}
                onChange={(e) => setBudgetStr(e.target.value)}
                className="w-24 rounded-lg border border-white/15 bg-black px-2.5 py-1 text-right font-mono text-sm text-white focus:border-white/40 focus:outline-none"
              />
            </div>
            <input
              type="range"
              min="100"
              max="2500"
              step="50"
              value={Math.min(2500, Math.max(100, Number(budgetStr) || 500))}
              onChange={(e) => setBudgetStr(e.target.value)}
              className="mt-3 w-full accent-white"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-xs text-neutral-400">
              <span>Offer / Contact Cost ($)</span>
              <input
                type="text"
                inputMode="decimal"
                value={costStr}
                onChange={(e) => setCostStr(e.target.value)}
                className="w-24 rounded-lg border border-white/15 bg-black px-2.5 py-1 text-right font-mono text-sm text-white focus:border-white/40 focus:outline-none"
              />
            </div>
            <input
              type="range"
              min="0.10"
              max="2.00"
              step="0.05"
              value={Math.min(2, Math.max(0.1, Number(costStr) || 0.25))}
              onChange={(e) => setCostStr(e.target.value)}
              className="mt-3 w-full accent-white"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-xs text-neutral-400">
              <span>Gross Margin (%)</span>
              <input
                type="text"
                inputMode="decimal"
                value={marginStr}
                onChange={(e) => setMarginStr(e.target.value)}
                className="w-24 rounded-lg border border-white/15 bg-black px-2.5 py-1 text-right font-mono text-sm text-white focus:border-white/40 focus:outline-none"
              />
            </div>
            <input
              type="range"
              min="15"
              max="80"
              step="5"
              value={Math.min(80, Math.max(15, Number(marginStr) || 45))}
              onChange={(e) => setMarginStr(e.target.value)}
              className="mt-3 w-full accent-white"
            />
          </div>

          <label className="flex cursor-pointer items-center justify-between rounded-xl border border-white/10 bg-black px-4 py-3 text-xs text-neutral-300">
            <span>Suppress negative-uplift users</span>
            <input
              type="checkbox"
              checked={excludeSleepingDogs}
              onChange={(e) => setExcludeSleepingDogs(e.target.checked)}
              className="h-4 w-4 accent-white"
            />
          </label>

          <div className="space-y-2.5 pt-1">
            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-white py-3 text-sm font-bold text-black transition hover:bg-neutral-200 disabled:opacity-60"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              {loading ? "Calculating best plan..." : "Calculate Best Profit"}
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleSave}
                disabled={saving || !sim}
                className="flex items-center justify-center gap-1.5 rounded-full border border-white/15 bg-transparent py-2 text-xs font-medium text-neutral-200 hover:border-white/35 disabled:opacity-50"
              >
                {saving ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : savedOk ? (
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                ) : (
                  <BookmarkPlus className="h-3.5 w-3.5" />
                )}
                {savedOk ? "Saved" : "Save Plan"}
              </button>

              <button
                type="button"
                onClick={handleExport}
                disabled={exporting}
                className="flex items-center justify-center gap-1.5 rounded-full border border-white/15 bg-transparent py-2 text-xs font-medium text-neutral-200 hover:border-white/35 disabled:opacity-50"
              >
                {exporting ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Download className="h-3.5 w-3.5" />
                )}
                {exporting ? "Exporting..." : "Export CSV"}
              </button>
            </div>
          </div>
        </form>

        <div className="lg:col-span-8 space-y-6">
          {sim && (
            <div
              className={`grid grid-cols-1 gap-4 sm:grid-cols-3 transition-opacity ${
                loading ? "opacity-50" : "opacity-100"
              }`}
            >
              {[
                { label: "UPLIFT OPTIMIZER", data: up, active: true },
                { label: "PROPENSITY BASELINE", data: pr, active: false },
                { label: "SEND TO EVERYONE", data: all, active: false },
              ].map(({ label, data, active }) => (
                <div
                  key={label}
                  className={`rounded-2xl border p-5 ${
                    active ? "border-white/25 bg-[#121212]" : "border-white/10 bg-[#0d0d0d]"
                  }`}
                >
                  <div className="text-[11px] font-medium text-neutral-400">{label}</div>
                  <div
                    className={`mt-2 text-2xl font-semibold tracking-tight ${deltaColorClass(
                      data.net_profit
                    )}`}
                  >
                    {formatCurrencyDelta(data.net_profit)}
                  </div>
                  <div className="mt-2 space-y-1 text-xs text-neutral-400">
                    <div>ROI: {formatPercentDelta(data.roi_pct, 2, true)}</div>
                    <div>Targeted: {data.n_targeted.toLocaleString()}</div>
                    <div>Spend Lift: {formatCurrencyDelta(data.incremental_spend)}</div>
                    <div>Cost: ${data.campaign_cost.toFixed(2)}</div>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="rounded-2xl border border-white/10 bg-[#0d0d0d] p-5">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-sm font-medium text-white">
                Prioritized Campaign Targets
              </h3>
              <span className="font-mono text-xs text-neutral-500">
                Top {sim?.top_targets?.length || 0} by expected net profit
              </span>
            </div>

            <div className="max-h-72 overflow-auto">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 border-b border-white/10 bg-[#0d0d0d] text-neutral-500">
                  <tr>
                    <th className="py-2 pr-3 font-medium">ID</th>
                    <th className="py-2 pr-3 font-medium">Last Order</th>
                    <th className="py-2 pr-3 font-medium">Past Spend</th>
                    <th className="py-2 pr-3 font-medium">Channel</th>
                    <th className="py-2 pr-3 font-medium">Buy Chance Lift</th>
                    <th className="py-2 pr-3 font-medium">Extra Spend</th>
                    <th className="py-2 font-medium">Est. Profit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 text-neutral-300">
                  {(sim?.top_targets || []).map((row) => (
                    <tr key={row.customer_id} className="hover:bg-white/[0.03]">
                      <td className="py-2.5 pr-3 font-mono text-white">#{row.customer_id}</td>
                      <td className="py-2.5 pr-3">{row.recency}m</td>
                      <td className="py-2.5 pr-3">${row.history.toFixed(0)}</td>
                      <td className="py-2.5 pr-3">{row.channel}</td>
                      <td className={`py-2.5 pr-3 font-mono ${deltaColorClass(row.pred_conv_uplift)}`}>
                        {formatPercentDelta(row.pred_conv_uplift)}
                      </td>
                      <td className={`py-2.5 pr-3 font-mono ${deltaColorClass(row.pred_spend_uplift)}`}>
                        {formatCurrencyDelta(row.pred_spend_uplift)}
                      </td>
                      <td className={`py-2.5 font-mono font-medium ${deltaColorClass(row.expected_net_profit)}`}>
                        {formatCurrencyDelta(row.expected_net_profit)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {savedList.length > 0 && (
            <div className="rounded-2xl border border-white/10 bg-[#0d0d0d] p-5">
              <h3 className="mb-3 text-sm font-medium text-white">Saved Scenario Snapshots</h3>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {savedList.slice(0, 6).map((item) => (
                  <div
                    key={item._id}
                    className="flex items-center justify-between rounded-xl border border-white/10 bg-black px-4 py-3 text-xs"
                  >
                    <div>
                      <div className="font-medium text-white">{item.name}</div>
                      <div className="text-neutral-500">
                        {item.n_targeted} users · {Math.round(item.gross_margin * 100)}% margin
                      </div>
                    </div>
                    <div className="text-right font-mono">
                      <div className={deltaColorClass(item.uplift_net_profit)}>
                        {formatCurrencyDelta(item.uplift_net_profit)}
                      </div>
                      <div className="text-neutral-500">
                        {formatPercentDelta(item.uplift_roi_pct, 2, true)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
