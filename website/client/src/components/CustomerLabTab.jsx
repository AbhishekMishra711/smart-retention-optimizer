import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { api } from "../api";
import { deltaColorClass, formatCurrencyDelta, formatPercentDelta } from "../format";

const QUADRANTS = ["All", "Persuadables", "Sleeping Dogs", "Sure Things", "Lost Causes"];

const OUTCOME_GUIDE = [
  {
    name: "Persuadables",
    action: "SEND_OFFER",
    desc: "Unlikely to buy on their own, but convert when sent an offer. Target these users.",
    positive: true,
  },
  {
    name: "Sure Things",
    action: "SUPPRESS",
    desc: "Will buy anyway without a discount. Suppress to protect margin.",
    positive: false,
  },
  {
    name: "Lost Causes",
    action: "SUPPRESS",
    desc: "Unlikely to convert even with an offer. Save contact budget.",
    positive: false,
  },
  {
    name: "Sleeping Dogs",
    action: "SUPPRESS",
    desc: "Outreach reduces purchase likelihood (negative uplift). Exclude completely.",
    positive: false,
  },
];

function inferHistorySegment(history) {
  if (history < 100) return "1) $0 - $100";
  if (history < 200) return "2) $100 - $200";
  if (history < 350) return "3) $200 - $350";
  if (history < 500) return "4) $350 - $500";
  if (history < 750) return "5) $500 - $750";
  if (history < 1000) return "6) $750 - $1,000";
  return "7) $1,000 +";
}

export default function CustomerLabTab() {
  const [quadrant, setQuadrant] = useState("All");
  const [customers, setCustomers] = useState([]);
  const [listLoading, setListLoading] = useState(false);

  const [selected, setSelected] = useState(null);
  const [inspectLoading, setInspectLoading] = useState(false);

  const [recencyInput, setRecencyInput] = useState("8");
  const [historyInput, setHistoryInput] = useState("320");
  const [channel, setChannel] = useState("Multichannel");
  const [zipCode, setZipCode] = useState("Urban");
  const [mens, setMens] = useState(true);
  const [womens, setWomens] = useState(false);
  const [newbie, setNewbie] = useState(false);

  const [customPred, setCustomPred] = useState(null);
  const [scoring, setScoring] = useState(false);
  const [scoreError, setScoreError] = useState(null);
  const [scoredAt, setScoredAt] = useState(null);

  useEffect(() => {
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
  }, [quadrant]);

  const handleInspect = async (id) => {
    setInspectLoading(true);
    try {
      const res = await api.inspectCustomer(id);
      setSelected(res);
    } finally {
      setInspectLoading(false);
    }
  };

  const handlePredict = async (e) => {
    e.preventDefault();
    const recencyVal = Number(recencyInput);
    const historyVal = Number(historyInput);
    if (!Number.isFinite(recencyVal) || recencyVal < 0 || recencyVal > 60) {
      setScoreError("Enter a valid Recency between 0 and 60 months.");
      return;
    }
    if (!Number.isFinite(historyVal) || historyVal < 0) {
      setScoreError("Enter a valid Past Spend ($0 or higher).");
      return;
    }

    setScoring(true);
    setScoreError(null);
    try {
      const res = await api.predictCustomer({
        recency: recencyVal,
        history: historyVal,
        history_segment: inferHistorySegment(historyVal),
        mens: mens ? 1 : 0,
        womens: womens ? 1 : 0,
        zip_code: zipCode,
        newbie: newbie ? 1 : 0,
        channel,
      });
      setCustomPred(res);
      setScoredAt(new Date().toLocaleTimeString());
    } catch (err) {
      setScoreError(err.message);
    } finally {
      setScoring(false);
    }
  };

  return (
    <div className="space-y-8 py-6">
      <div className="border-b border-white/10 pb-6">
        <div className="font-mono text-xs text-neutral-500">CHECK CUSTOMER</div>
        <h2 className="mt-1 text-2xl font-semibold tracking-tight text-white">
          Should You Send This Customer an Offer?
        </h2>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-neutral-400">
          Click any real customer below or enter your own customer details to see whether an offer
          will actually make them buy more—or waste money.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="lg:col-span-7 space-y-6">
          <div className="rounded-2xl border border-white/10 bg-[#0d0d0d] p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-medium text-white">Scored Customers</h3>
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

            <div className="max-h-96 overflow-auto">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 border-b border-white/10 bg-[#0d0d0d] text-neutral-500">
                  <tr>
                    <th className="py-2 pr-3 font-medium">ID</th>
                    <th className="py-2 pr-3 font-medium">Group (Quadrant)</th>
                    <th className="py-2 pr-3 font-medium">Last Order</th>
                    <th className="py-2 pr-3 font-medium">Past Spend</th>
                    <th className="py-2 pr-3 font-medium">Buy Chance Lift</th>
                    <th className="py-2 font-medium">Extra Spend</th>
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
                        <td className="py-2.5 pr-3 font-mono text-white">#{c.customer_id}</td>
                        <td className="py-2.5 pr-3 text-neutral-300">{c.quadrant}</td>
                        <td className="py-2.5 pr-3 text-neutral-400">{c.recency}m</td>
                        <td className="py-2.5 pr-3 text-neutral-300">${c.history.toFixed(0)}</td>
                        <td className={`py-2.5 pr-3 font-mono ${deltaColorClass(c.pred_conv_uplift)}`}>
                          {formatPercentDelta(c.pred_conv_uplift)}
                        </td>
                        <td className={`py-2.5 font-mono ${deltaColorClass(c.pred_spend_uplift)}`}>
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
            <div className="rounded-2xl border border-white/10 bg-[#0d0d0d] p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="text-sm font-medium text-white">
                      Customer #{selected.customer.customer_id} · {selected.customer.quadrant}
                    </h4>
                    {inspectLoading && (
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-neutral-400" />
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-neutral-400">
                    Recency {selected.customer.recency}m · History $
                    {selected.customer.history.toFixed(2)} · {selected.customer.channel} ·{" "}
                    {selected.customer.zip_code}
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

              <div className="mt-4 space-y-2">
                <div className="font-mono text-[11px] text-neutral-500">
                  WHY THIS DECISION (SHAP DRIVERS)
                </div>
                {selected.shap_explanation.top_drivers.map((d) => (
                  <div
                    key={d.feature}
                    className="flex items-center justify-between rounded-xl border border-white/5 bg-black px-3.5 py-2 text-xs"
                  >
                    <span className="font-mono text-neutral-300">
                      {d.feature} = {d.value}
                    </span>
                    <span className={`font-mono font-medium ${deltaColorClass(d.shap_impact)}`}>
                      {d.shap_impact >= 0 ? "+" : ""}
                      {d.shap_impact.toFixed(5)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 space-y-6">
          <div className="rounded-2xl border border-white/10 bg-[#0d0d0d] p-6">
            <div className="mb-5">
              <h3 className="text-base font-medium text-white">Live Customer Scorer</h3>
              <p className="mt-1 text-xs text-neutral-400">
                Enter attributes to classify a customer into one of the 4 causal outcomes.
              </p>
            </div>

            <form onSubmit={handlePredict} className="space-y-4 text-sm">
              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1.5">
                  <span className="text-xs text-neutral-400">Recency (Months)</span>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={recencyInput}
                    onChange={(e) => setRecencyInput(e.target.value)}
                    placeholder="e.g. 6"
                    className="w-full rounded-xl border border-white/15 bg-black px-3.5 py-2.5 font-mono text-sm text-white placeholder:text-neutral-600 focus:border-white/40 focus:outline-none"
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
                    className="w-full rounded-xl border border-white/15 bg-black px-3.5 py-2.5 font-mono text-sm text-white placeholder:text-neutral-600 focus:border-white/40 focus:outline-none"
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1.5">
                  <span className="text-xs text-neutral-400">Channel</span>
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
                  <span className="text-xs text-neutral-400">Area</span>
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

            {customPred && (
              <div
                className={`mt-6 space-y-4 rounded-2xl border border-white/15 bg-black p-5 transition-opacity ${
                  scoring ? "opacity-50" : "opacity-100"
                }`}
              >
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-sm font-semibold text-white">{customPred.quadrant}</div>
                    {scoredAt && (
                      <div className="font-mono text-[11px] text-neutral-500">
                        Scored at {scoredAt}
                      </div>
                    )}
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold ${
                      customPred.recommended_action === "SEND_OFFER"
                        ? "bg-emerald-500/15 text-emerald-400"
                        : "bg-rose-500/15 text-rose-400"
                    }`}
                  >
                    {customPred.recommended_action === "SEND_OFFER" ? "Send Offer" : "Skip Offer"}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="rounded-xl border border-white/10 bg-[#0d0d0d] p-3">
                    <div className="text-neutral-500">Extra Buy Chance (Conv Uplift)</div>
                    <div
                      className={`mt-1 font-mono text-base font-semibold ${deltaColorClass(
                        customPred.pred_conv_uplift
                      )}`}
                    >
                      {formatPercentDelta(customPred.pred_conv_uplift)}
                    </div>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-[#0d0d0d] p-3">
                    <div className="text-neutral-500">Extra Revenue (Spend Uplift)</div>
                    <div
                      className={`mt-1 font-mono text-base font-semibold ${deltaColorClass(
                        customPred.pred_spend_uplift
                      )}`}
                    >
                      {formatCurrencyDelta(customPred.pred_spend_uplift)}
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5 border-t border-white/10 pt-3">
                  <div className="font-mono text-[11px] text-neutral-500">
                    WHY THIS DECISION (SHAP DRIVERS)
                  </div>
                  {customPred.shap_explanation.top_drivers.slice(0, 3).map((d) => (
                    <div key={d.feature} className="flex justify-between font-mono text-xs">
                      <span className="text-neutral-300">{d.feature}</span>
                      <span className={deltaColorClass(d.shap_impact)}>
                        {d.shap_impact >= 0 ? "+" : ""}
                        {d.shap_impact.toFixed(4)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#0d0d0d] p-5 space-y-3">
            <div className="font-mono text-xs text-neutral-500">POSSIBLE OUTCOMES</div>
            <div className="space-y-2.5">
              {OUTCOME_GUIDE.map((item) => (
                <div key={item.name} className="rounded-xl border border-white/5 bg-black p-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-white">{item.name}</span>
                    <span
                      className={`font-mono text-[11px] ${
                        item.positive ? "text-emerald-400" : "text-rose-400"
                      }`}
                    >
                      {item.action}
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-neutral-400">{item.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
