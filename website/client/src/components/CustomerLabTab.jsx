import { useEffect, useState } from "react";
import { ChevronDown, ChevronUp, Info, Loader2 } from "lucide-react";
import { api } from "../api";
import { deltaColorClass, formatCurrencyDelta, formatPercentDelta } from "../format";

const QUADRANTS = ["All", "Persuadables", "Sleeping Dogs", "Sure Things", "Lost Causes"];

const OUTCOME_GUIDE = [
  {
    name: "Persuadables",
    action: "Send Offer",
    positive: true,
    short: "Unlikely to buy on their own, but buy more when given an offer.",
    sample: { recency: "9", history: "450", channel: "Multichannel", zipCode: "Urban", mens: true, womens: true, newbie: false },
  },
  {
    name: "Sure Things",
    action: "Skip Offer",
    positive: false,
    short: "Likely to buy anyway without any discount—skip to save margin.",
    sample: { recency: "2", history: "220", channel: "Web", zipCode: "Suburban", mens: true, womens: false, newbie: false },
  },
  {
    name: "Lost Causes",
    action: "Skip Offer",
    positive: false,
    short: "Unlikely to buy even after receiving an offer—save your budget.",
    sample: { recency: "11", history: "45", channel: "Phone", zipCode: "Rural", mens: false, womens: true, newbie: true },
  },
  {
    name: "Sleeping Dogs",
    action: "Skip Offer",
    positive: false,
    short: "Sending a promo reduces their likelihood to buy—do not disturb.",
    sample: { recency: "3", history: "560", channel: "Multichannel", zipCode: "Urban", mens: true, womens: false, newbie: false },
  },
];

const FEATURE_LABELS = {
  history: "Past Total Spend",
  log_history: "Spend Scale",
  spend_velocity: "Monthly Spend Pace",
  recency: "Months Since Last Order",
  dual_category: "Shops Men's & Women's",
  mens: "Men's Category Buyer",
  womens: "Women's Category Buyer",
  newbie: "New Customer",
  history_tier: "Spend Tier",
  lapsed_high_value: "Lapsed High-Value Buyer",
  channel_web: "Web Channel",
  channel_phone: "Phone Channel",
  channel_multichannel: "Multichannel Buyer",
  zip_urban: "Urban Area",
  zip_suburban: "Suburban Area",
  zip_rural: "Rural Area",
};

function inferHistorySegment(history) {
  if (history < 100) return "1) $0 - $100";
  if (history < 200) return "2) $100 - $200";
  if (history < 350) return "3) $200 - $350";
  if (history < 500) return "4) $350 - $500";
  if (history < 750) return "5) $500 - $750";
  if (history < 1000) return "6) $750 - $1,000";
  return "7) $1,000 +";
}

function QuadrantInfoBadge({ quadrant }) {
  const info = OUTCOME_GUIDE.find((q) => q.name === quadrant);
  if (!info) return null;
  return (
    <span className="group relative inline-flex items-center">
      <button
        type="button"
        aria-label={`About ${quadrant}`}
        className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-white/20 text-neutral-400 transition hover:border-white/50 hover:text-white focus:outline-none"
      >
        <Info className="h-3 w-3" />
      </button>
      <span className="pointer-events-none absolute bottom-full left-1/2 z-30 mb-2 w-64 -translate-x-1/2 rounded-xl border border-white/15 bg-[#121212] px-3 py-2 text-xs font-normal leading-relaxed text-neutral-200 opacity-0 shadow-xl transition duration-150 group-hover:opacity-100 group-focus-within:opacity-100">
        {info.short}
      </span>
    </span>
  );
}

export default function CustomerLabTab() {
  const [recencyInput, setRecencyInput] = useState("8");
  const [historyInput, setHistoryInput] = useState("320");
  const [channel, setChannel] = useState("Multichannel");
  const [zipCode, setZipCode] = useState("Urban");
  const [mens, setMens] = useState(true);
  const [womens, setWomens] = useState(true);
  const [newbie, setNewbie] = useState(false);

  const [customPred, setCustomPred] = useState(null);
  const [scoring, setScoring] = useState(false);
  const [scoreError, setScoreError] = useState(null);
  const [scoredAt, setScoredAt] = useState(null);

  const [showBrowser, setShowBrowser] = useState(false);
  const [quadrant, setQuadrant] = useState("All");
  const [customers, setCustomers] = useState([]);
  const [listLoading, setListLoading] = useState(false);
  const [selected, setSelected] = useState(null);
  const [inspectLoading, setInspectLoading] = useState(false);

  const runScore = async (overrides) => {
    const rVal = Number(overrides?.recency ?? recencyInput);
    const hVal = Number(overrides?.history ?? historyInput);
    if (!Number.isFinite(rVal) || rVal < 0 || rVal > 60) {
      setScoreError("Enter a valid Recency between 0 and 60 months.");
      return;
    }
    if (!Number.isFinite(hVal) || hVal < 0) {
      setScoreError("Enter a valid Past Spend ($0 or higher).");
      return;
    }

    setScoring(true);
    setScoreError(null);
    try {
      const res = await api.predictCustomer({
        recency: rVal,
        history: hVal,
        history_segment: inferHistorySegment(hVal),
        mens: (overrides?.mens ?? mens) ? 1 : 0,
        womens: (overrides?.womens ?? womens) ? 1 : 0,
        zip_code: overrides?.zipCode ?? zipCode,
        newbie: (overrides?.newbie ?? newbie) ? 1 : 0,
        channel: overrides?.channel ?? channel,
      });
      setCustomPred(res);
      setScoredAt(new Date().toLocaleTimeString());
    } catch (err) {
      setScoreError(err.message);
    } finally {
      setScoring(false);
    }
  };

  const handleInspect = async (id) => {
    setInspectLoading(true);
    try {
      const res = await api.inspectCustomer(id);
      setSelected(res);
    } finally {
      setInspectLoading(false);
    }
  };

  useEffect(() => {
    if (!showBrowser) return;
    setListLoading(true);
    api
      .getCustomers(quadrant)
      .then((res) => {
        const list = res.customers || [];
        setCustomers(list);
        if (list.length > 0 && !selected) {
          handleInspect(list[0].customer_id);
        }
      })
      .finally(() => setListLoading(false));
  }, [showBrowser, quadrant]);

  const applySample = (sample) => {
    setRecencyInput(sample.recency);
    setHistoryInput(sample.history);
    setChannel(sample.channel);
    setZipCode(sample.zipCode);
    setMens(sample.mens);
    setWomens(sample.womens);
    setNewbie(sample.newbie);
    runScore(sample);
  };

  const matchedOutcome = OUTCOME_GUIDE.find((q) => q.name === customPred?.quadrant);

  return (
    <div className="space-y-10 py-6">
      <div className="border-b border-white/10 pb-6">
        <div className="text-xs font-semibold tracking-wider text-[#10E59A] uppercase">
          Check Customer
        </div>
        <h2 className="mt-1 text-2xl font-semibold tracking-tight text-white">
          Should You Send This Customer an Offer?
        </h2>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-neutral-400">
          Enter customer details on the left to instantly see which group they fall into, whether
          to send or skip the offer, and why.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="lg:col-span-6 rounded-2xl border border-white/10 bg-[#0d0d0d] p-6">
          <div className="mb-5">
            <h3 className="text-base font-medium text-white">Customer Profile</h3>
            <p className="mt-1 text-xs text-neutral-400">
              Type any customer attributes to run live prediction.
            </p>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              runScore();
            }}
            className="space-y-4 text-sm"
          >
            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1.5">
                <span className="text-xs text-neutral-400">Months Since Last Order</span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={recencyInput}
                  onChange={(e) => setRecencyInput(e.target.value)}
                  placeholder="e.g. 6"
                  className="w-full rounded-xl border border-white/15 bg-black px-3.5 py-2.5 text-sm text-white placeholder:text-neutral-600 focus:border-white/40 focus:outline-none"
                />
              </label>

              <label className="space-y-1.5">
                <span className="text-xs text-neutral-400">Past Spend ($)</span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={historyInput}
                  onChange={(e) => setHistoryInput(e.target.value)}
                  placeholder="e.g. 320"
                  className="w-full rounded-xl border border-white/15 bg-black px-3.5 py-2.5 text-sm text-white placeholder:text-neutral-600 focus:border-white/40 focus:outline-none"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1.5">
                <span className="text-xs text-neutral-400">Shopping Channel</span>
                <select
                  value={channel}
                  onChange={(e) => setChannel(e.target.value)}
                  className="w-full rounded-xl border border-white/15 bg-black px-3.5 py-2.5 text-sm text-white focus:border-white/40 focus:outline-none"
                >
                  <option>Web</option>
                  <option>Phone</option>
                  <option>Multichannel</option>
                </select>
              </label>

              <label className="space-y-1.5">
                <span className="text-xs text-neutral-400">Location Area</span>
                <select
                  value={zipCode}
                  onChange={(e) => setZipCode(e.target.value)}
                  className="w-full rounded-xl border border-white/15 bg-black px-3.5 py-2.5 text-sm text-white focus:border-white/40 focus:outline-none"
                >
                  <option>Urban</option>
                  <option>Suburban</option>
                  <option>Rural</option>
                </select>
              </label>
            </div>

            <div className="flex flex-wrap gap-4 pt-1 text-xs text-neutral-300">
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={mens}
                  onChange={(e) => setMens(e.target.checked)}
                  className="accent-white"
                />
                Bought Men&apos;s
              </label>
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={womens}
                  onChange={(e) => setWomens(e.target.checked)}
                  className="accent-white"
                />
                Bought Women&apos;s
              </label>
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={newbie}
                  onChange={(e) => setNewbie(e.target.checked)}
                  className="accent-white"
                />
                New Customer
              </label>
            </div>

            {scoreError && (
              <div className="rounded-xl border border-rose-500/30 bg-rose-950/20 px-3 py-2 text-xs text-rose-300">
                {scoreError}
              </div>
            )}

            <button
              type="submit"
              disabled={scoring}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-white py-3 text-sm font-bold text-black transition hover:bg-neutral-200 disabled:opacity-60"
            >
              {scoring && <Loader2 className="h-4 w-4 animate-spin" />}
              {scoring ? "Checking customer..." : "Check This Customer"}
            </button>
          </form>
        </div>

        <div className="lg:col-span-6 rounded-2xl border border-white/15 bg-[#0d0d0d] p-6 flex flex-col justify-between">
          {!customPred ? (
            <div className="flex h-full min-h-[280px] flex-col items-center justify-center px-6 py-12 text-center">
              {scoring ? (
                <div className="flex items-center gap-2.5 text-sm text-neutral-300">
                  <Loader2 className="h-4 w-4 animate-spin text-[#10E59A]" />
                  Checking customer profile...
                </div>
              ) : (
                <div className="max-w-sm space-y-2.5">
                  <div className="text-xs font-semibold tracking-wider text-[#10E59A] uppercase">
                    Ready to check
                  </div>
                  <h3 className="text-lg font-semibold text-white">
                    Live customer result will appear here
                  </h3>
                  <p className="text-xs leading-relaxed text-neutral-400">
                    Enter customer details on the left and click{" "}
                    <span className="font-semibold text-white">Check This Customer</span> — or
                    click any of the 4 outcome cards below to try a sample profile.
                  </p>
                </div>
              )}
            </div>
          ) : (
            <div className={`space-y-5 transition-opacity ${scoring ? "opacity-50" : "opacity-100"}`}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-xs text-neutral-500">Customer Group &amp; Decision</div>
                  <div className="mt-1 flex items-center gap-2">
                    <span className="text-xl font-semibold text-white">{customPred.quadrant}</span>
                    <QuadrantInfoBadge quadrant={customPred.quadrant} />
                  </div>
                  {matchedOutcome && (
                    <p className="mt-1 text-xs leading-relaxed text-neutral-400">
                      {matchedOutcome.short}
                    </p>
                  )}
                </div>
                <span
                  className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold ${
                    customPred.recommended_action === "SEND_OFFER"
                      ? "bg-emerald-500/15 text-emerald-400"
                      : "bg-rose-500/15 text-rose-400"
                  }`}
                >
                  {customPred.recommended_action === "SEND_OFFER" ? "Send Offer" : "Skip Offer"}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl border border-white/10 bg-black p-4">
                  <div className="text-neutral-500">Extra Buy Chance (Conv Uplift)</div>
                  <div
                    className={`mt-1 text-xl font-semibold ${deltaColorClass(
                      customPred.pred_conv_uplift
                    )}`}
                  >
                    {formatPercentDelta(customPred.pred_conv_uplift)}
                  </div>
                </div>
                <div className="rounded-xl border border-white/10 bg-black p-4">
                  <div className="text-neutral-500">Extra Revenue (Spend Uplift)</div>
                  <div
                    className={`mt-1 text-xl font-semibold ${deltaColorClass(
                      customPred.pred_spend_uplift
                    )}`}
                  >
                    {formatCurrencyDelta(customPred.pred_spend_uplift)}
                  </div>
                </div>
              </div>

              <div className="space-y-2 border-t border-white/10 pt-4">
                <div className="flex items-center justify-between text-xs text-neutral-500">
                  <span>Why the model made this decision (SHAP)</span>
                  {scoredAt && <span>Checked {scoredAt}</span>}
                </div>
                {customPred.shap_explanation.top_drivers.slice(0, 3).map((d) => (
                  <div
                    key={d.feature}
                    className="flex items-center justify-between rounded-xl border border-white/5 bg-black px-3.5 py-2 text-xs"
                  >
                    <span className="text-neutral-300">
                      {FEATURE_LABELS[d.feature] || d.feature}
                    </span>
                    <span className={`font-semibold ${deltaColorClass(d.shap_impact)}`}>
                      {d.shap_impact >= 0 ? "+" : ""}
                      {d.shap_impact.toFixed(4)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="space-y-3 border-t border-white/10 pt-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-white">All 4 Possible Outcomes</h3>
            <p className="text-xs text-neutral-500">
              Click any card below to test an example customer from that group.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {OUTCOME_GUIDE.map((item) => {
            const isCurrent = customPred?.quadrant === item.name;
            return (
              <button
                key={item.name}
                type="button"
                onClick={() => applySample(item.sample)}
                className={`rounded-2xl border p-4 text-left transition ${
                  isCurrent
                    ? "border-white/40 bg-[#141414]"
                    : "border-white/10 bg-[#0d0d0d] hover:border-white/25"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-white">{item.name}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                      item.positive
                        ? "bg-emerald-500/15 text-emerald-400"
                        : "bg-rose-500/15 text-rose-400"
                    }`}
                  >
                    {item.action}
                  </span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-neutral-400">{item.short}</p>
              </button>
            );
          })}
        </div>
      </div>

      <div className="border-t border-white/10 pt-6">
        <button
          type="button"
          onClick={() => setShowBrowser((v) => !v)}
          className="inline-flex items-center gap-2 rounded-full border border-white/15 px-4 py-2 text-xs font-medium text-neutral-300 transition hover:border-white/35 hover:text-white"
        >
          {showBrowser ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          {showBrowser ? "Hide Test Dataset Customers" : "Browse Real Test Dataset Customers"}
        </button>

        {showBrowser && (
          <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="lg:col-span-7 rounded-2xl border border-white/10 bg-[#0d0d0d] p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-medium text-white">Held-Out Test Customers</h3>
                  {listLoading && <Loader2 className="h-3.5 w-3.5 animate-spin text-neutral-400" />}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {QUADRANTS.map((q) => (
                    <button
                      key={q}
                      onClick={() => setQuadrant(q)}
                      className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                        quadrant === q
                          ? "bg-white text-black"
                          : "border border-white/10 text-neutral-400 hover:border-white/30 hover:text-white"
                      }`}
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>

              <div className="max-h-80 overflow-auto">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 border-b border-white/10 bg-[#0d0d0d] text-neutral-500">
                    <tr>
                      <th className="py-2 pr-3 font-medium">ID</th>
                      <th className="py-2 pr-3 font-medium">Group</th>
                      <th className="py-2 pr-3 font-medium">Last Order</th>
                      <th className="py-2 pr-3 font-medium">Past Spend</th>
                      <th className="py-2 pr-3 font-medium">Buy Lift</th>
                      <th className="py-2 font-medium">Spend Lift</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {customers.map((c) => {
                      const isSelected = selected?.customer?.customer_id === c.customer_id;
                      return (
                        <tr
                          key={c.customer_id}
                          onClick={() => handleInspect(c.customer_id)}
                          className={`cursor-pointer transition hover:bg-white/[0.04] ${
                            isSelected ? "bg-white/[0.07]" : ""
                          }`}
                        >
                          <td className="py-2 pr-3 text-white">#{c.customer_id}</td>
                          <td className="py-2 pr-3 text-neutral-300">{c.quadrant}</td>
                          <td className="py-2 pr-3 text-neutral-400">{c.recency}m</td>
                          <td className="py-2 pr-3 text-neutral-300">${c.history.toFixed(0)}</td>
                          <td className={`py-2 pr-3 ${deltaColorClass(c.pred_conv_uplift)}`}>
                            {formatPercentDelta(c.pred_conv_uplift)}
                          </td>
                          <td className={`py-2 ${deltaColorClass(c.pred_spend_uplift)}`}>
                            {formatCurrencyDelta(c.pred_spend_uplift)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {selected && (
              <div className="lg:col-span-5 rounded-2xl border border-white/10 bg-[#0d0d0d] p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="flex items-center gap-2 text-sm font-medium text-white">
                      <span>
                        Customer #{selected.customer.customer_id} · {selected.customer.quadrant}
                      </span>
                      {inspectLoading && <Loader2 className="h-3.5 w-3.5 animate-spin text-neutral-400" />}
                    </div>
                    <p className="mt-0.5 text-xs text-neutral-400">
                      Last order {selected.customer.recency}m ago · Past spend $
                      {selected.customer.history.toFixed(2)} · {selected.customer.channel}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold ${
                      selected.recommended_action === "SEND_OFFER"
                        ? "bg-emerald-500/15 text-emerald-400"
                        : "bg-rose-500/15 text-rose-400"
                    }`}
                  >
                    {selected.recommended_action === "SEND_OFFER" ? "Send Offer" : "Skip Offer"}
                  </span>
                </div>

                <div className="space-y-2">
                  {selected.shap_explanation.top_drivers.map((d) => (
                    <div
                      key={d.feature}
                      className="flex items-center justify-between rounded-xl border border-white/5 bg-black px-3.5 py-2 text-xs"
                    >
                      <span className="text-neutral-300">
                        {FEATURE_LABELS[d.feature] || d.feature}
                      </span>
                      <span className={`font-medium ${deltaColorClass(d.shap_impact)}`}>
                        {d.shap_impact >= 0 ? "+" : ""}
                        {d.shap_impact.toFixed(4)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
