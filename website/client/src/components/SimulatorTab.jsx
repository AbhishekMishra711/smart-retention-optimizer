import { useEffect, useState } from "react";
import { BookmarkPlus, Check, Download, Loader2 } from "lucide-react";
import { api } from "../api";
import { deltaColorClass, formatCurrencyDelta, formatPercentDelta } from "../format";

export default function SimulatorTab() {
  const [budgetStr, setBudgetStr] = useState("500");
  const [costStr, setCostStr] = useState("0.25");
  const [marginStr, setMarginStr] = useState("35");
  const [excludeSleepingDogs, setExcludeSleepingDogs] = useState(true);

  const [sim, setSim] = useState(null);
  const [savedList, setSavedList] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [savedOk, setSavedOk] = useState(false);
  const [error, setError] = useState(null);
  const [lastRunAt, setLastRunAt] = useState(null);
  const [dirty, setDirty] = useState(false);

  const parsedParams = () => ({
    monthly_budget: Math.max(1, Number(budgetStr) || 500),
    offer_cost: Math.max(0.01, Number(costStr) || 0.25),
    gross_margin: Math.min(1, Math.max(0.01, (Number(marginStr) || 35) / 100)),
    exclude_sleeping_dogs: excludeSleepingDogs,
  });

  const runSimulation = async (override) => {
    setLoading(true);
    setError(null);
    const p = override || parsedParams();
    try {
      const res = await api.simulateBudget({ ...p, limit: 25 });
      setSim(res);
      setDirty(false);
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

  const previewBudget = Math.max(1, Number(budgetStr) || 500);
  const previewCost = Math.max(0.01, Number(costStr) || 0.25);
  const maxReachable = Math.floor(previewBudget / previewCost);

  const up = sim?.policies?.uplift_optimizer;
  const pr = sim?.policies?.propensity_baseline;
  const all = sim?.policies?.send_to_everyone;
  const profitEdgeVsOld = up && pr ? up.net_profit - pr.net_profit : 0;

  return (
    <div className="space-y-8 py-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-6">
        <div className="max-w-2xl">
          <div className="font-mono text-xs text-[#10E59A]">CAMPAIGN BUDGET PLANNER</div>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight text-white">
            Plan Your Marketing Budget &amp; Profit
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-neutral-400">
            Enter how much you want to spend, what one email/coupon costs, and your profit margin.
            Click <span className="text-white">Calculate Best Profit</span> to see how much money
            our AI earns compared to old-style targeting and messaging everyone.
          </p>
        </div>
        <div className="font-mono text-xs text-neutral-500">
          {loading
            ? "Calculating..."
            : dirty
            ? "Inputs changed — click Calculate Best Profit"
            : lastRunAt
            ? `Updated ${lastRunAt}`
            : ""}
        </div>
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
            <div className="flex items-center justify-between text-xs">
              <div>
                <div className="font-medium text-white">Monthly Budget ($)</div>
                <div className="text-[11px] text-neutral-500">Total campaign spend limit</div>
              </div>
              <input
                type="text"
                inputMode="decimal"
                value={budgetStr}
                onChange={(e) => {
                  setBudgetStr(e.target.value);
                  setDirty(true);
                }}
                className="w-24 rounded-lg border border-white/15 bg-black px-2.5 py-1.5 text-right font-mono text-sm text-white focus:border-white/40 focus:outline-none"
              />
            </div>
            <input
              type="range"
              min="100"
              max="2500"
              step="50"
              value={Math.min(2500, Math.max(100, Number(budgetStr) || 500))}
              onChange={(e) => {
                setBudgetStr(e.target.value);
                setDirty(true);
              }}
              className="mt-3 w-full accent-white"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-xs">
              <div>
                <div className="font-medium text-white">Cost Per Offer ($)</div>
                <div className="text-[11px] text-neutral-500">Cost to message 1 customer</div>
              </div>
              <input
                type="text"
                inputMode="decimal"
                value={costStr}
                onChange={(e) => {
                  setCostStr(e.target.value);
                  setDirty(true);
                }}
                className="w-24 rounded-lg border border-white/15 bg-black px-2.5 py-1.5 text-right font-mono text-sm text-white focus:border-white/40 focus:outline-none"
              />
            </div>
            <input
              type="range"
              min="0.10"
              max="2.00"
              step="0.05"
              value={Math.min(2, Math.max(0.1, Number(costStr) || 0.25))}
              onChange={(e) => {
                setCostStr(e.target.value);
                setDirty(true);
              }}
              className="mt-3 w-full accent-white"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-xs">
              <div>
                <div className="font-medium text-white">Profit Margin (%)</div>
                <div className="text-[11px] text-neutral-500">Your profit kept per sale</div>
              </div>
              <input
                type="text"
                inputMode="decimal"
                value={marginStr}
                onChange={(e) => {
                  setMarginStr(e.target.value);
                  setDirty(true);
                }}
                className="w-24 rounded-lg border border-white/15 bg-black px-2.5 py-1.5 text-right font-mono text-sm text-white focus:border-white/40 focus:outline-none"
              />
            </div>
            <input
              type="range"
              min="15"
              max="80"
              step="5"
              value={Math.min(80, Math.max(15, Number(marginStr) || 35))}
              onChange={(e) => {
                setMarginStr(e.target.value);
                setDirty(true);
              }}
              className="mt-3 w-full accent-white"
            />
          </div>

          <label className="flex cursor-pointer items-start justify-between gap-3 rounded-xl border border-white/10 bg-black p-3.5 text-xs">
            <div>
              <div className="font-medium text-white">Skip customers annoyed by offers</div>
              <div className="mt-0.5 text-[11px] leading-relaxed text-neutral-500">
                Blocks negative-uplift users (&ldquo;Sleeping Dogs&rdquo;) whose buying drops if
                messaged.
              </div>
            </div>
            <input
              type="checkbox"
              checked={excludeSleepingDogs}
              onChange={(e) => {
                setExcludeSleepingDogs(e.target.checked);
                setDirty(true);
              }}
              className="mt-0.5 h-4 w-4 shrink-0 accent-white"
            />
          </label>

          <div className="flex items-center justify-between rounded-xl border border-white/5 bg-black/60 px-3.5 py-2 text-xs text-neutral-400">
            <span>Max customers your budget can reach</span>
            <span className="font-mono font-semibold text-white">
              {maxReachable.toLocaleString()}
            </span>
          </div>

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
          {!sim ? (
            <div className="flex min-h-[360px] flex-col items-center justify-center rounded-2xl border border-dashed border-white/15 bg-[#0d0d0d] p-10 text-center">
              {loading ? (
                <div className="flex items-center gap-2.5 text-sm text-neutral-300">
                  <Loader2 className="h-4 w-4 animate-spin text-[#10E59A]" />
                  Calculating best campaign allocation...
                </div>
              ) : (
                <div className="max-w-md space-y-3">
                  <div className="text-xs font-semibold tracking-wider text-[#10E59A] uppercase">
                    Ready to simulate
                  </div>
                  <h3 className="text-xl font-semibold text-white">
                    Your live profit results will appear here
                  </h3>
                  <p className="text-sm leading-relaxed text-neutral-400">
                    Set your monthly budget, cost per offer, and profit margin on the left, then
                    click <span className="font-semibold text-white">Calculate Best Profit</span>{" "}
                    to compare strategies and view your target customer list.
                  </p>
                </div>
              )}
            </div>
          ) : (
            <>
              <div className="rounded-2xl border border-white/15 bg-[#0d0d0d] px-5 py-4 text-sm text-neutral-300">
                At{" "}
                <span className="font-mono font-semibold text-white">
                  ${sim.parameters.monthly_budget}
                </span>{" "}
                budget,{" "}
                <span className="font-semibold text-[#10E59A]">Our Smart AI</span> produces{" "}
                <span className={`font-mono font-semibold ${deltaColorClass(up.net_profit)}`}>
                  {formatCurrencyDelta(up.net_profit)}
                </span>{" "}
                net profit — beating Old-Style AI by{" "}
                <span className="font-mono font-semibold text-white">
                  {formatCurrencyDelta(profitEdgeVsOld)}
                </span>
                .
              </div>

              <div
                className={`grid grid-cols-1 gap-4 sm:grid-cols-3 transition-opacity ${
                  loading ? "opacity-50" : "opacity-100"
                }`}
              >
                {[
                  {
                    label: "OUR SMART AI (UPLIFT)",
                    badge: "Recommended",
                    data: up,
                    active: true,
                    note: `Generated ${formatCurrencyDelta(up.incremental_spend)} extra sales on $${up.campaign_cost.toFixed(2)} spent.`,
                  },
                  {
                    label: "OLD-STYLE AI (PROPENSITY)",
                    badge: null,
                    data: pr,
                    active: false,
                    note: `Targeted likely buyers anyway; ${formatCurrencyDelta(pr.incremental_spend)} extra sales on $${pr.campaign_cost.toFixed(2)} spent.`,
                  },
                  {
                    label: "NO AI (SEND TO ALL)",
                    badge: null,
                    data: all,
                    active: false,
                    note: `Messaged all ${all.n_targeted.toLocaleString()} users for $${all.campaign_cost.toFixed(2)} total cost.`,
                  },
                ].map(({ label, badge, data, active, note }) => (
                  <div
                    key={label}
                    className={`rounded-2xl border p-5 flex flex-col justify-between ${
                      active ? "border-white/25 bg-[#121212]" : "border-white/10 bg-[#0d0d0d]"
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-medium text-neutral-400">{label}</span>
                        {badge && (
                          <span className="rounded-full bg-[#10E59A]/15 px-2 py-0.5 text-[10px] font-medium text-[#10E59A]">
                            {badge}
                          </span>
                        )}
                      </div>
                      <div
                        className={`mt-2 text-2xl font-semibold tracking-tight ${deltaColorClass(
                          data.net_profit
                        )}`}
                      >
                        {formatCurrencyDelta(data.net_profit)}
                      </div>
                      <div className="mt-1 text-[11px] text-neutral-500">
                        {data.net_profit >= 0 ? "Net Profit" : "Net Loss"} · Return{" "}
                        {formatPercentDelta(data.roi_pct, 2, true)}
                      </div>
                    </div>

                    <div className="mt-4 space-y-2 border-t border-white/10 pt-3 text-xs">
                      <div className="flex justify-between text-neutral-400">
                        <span>People Reached</span>
                        <span className="font-mono text-white">
                          {data.n_targeted.toLocaleString()}
                        </span>
                      </div>
                      <div className="flex justify-between text-neutral-400">
                        <span>Extra Sales</span>
                        <span className="font-mono text-neutral-200">
                          {formatCurrencyDelta(data.incremental_spend)}
                        </span>
                      </div>
                      <p className="pt-1 text-[11px] leading-relaxed text-neutral-500">{note}</p>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}

          {sim && (
            <div className="rounded-2xl border border-white/10 bg-[#0d0d0d] p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-medium text-white">
                    Who Should Receive the Offer (Top 25)
                  </h3>
                  <p className="text-xs text-neutral-500">
                    Ranked from highest profit to lowest. Click Export CSV to download all selected
                    customers.
                  </p>
                </div>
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
          )}

          {savedList.length > 0 && (
            <div className="rounded-2xl border border-white/10 bg-[#0d0d0d] p-5">
              <h3 className="mb-3 text-sm font-medium text-white">Saved Budget Plans</h3>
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
