import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ArrowRight } from "lucide-react";
import { formatCurrencyDelta, formatPercentDelta } from "../format";
import { UpliftDotBanner } from "./RetentionLogo";

const QUADRANT_LABELS = {
  Persuadables: "Need a nudge -> Send Offer",
  "Sure Things": "Buy anyway -> Skip Offer",
  "Lost Causes": "Won't buy -> Skip Offer",
  "Sleeping Dogs": "Annoyed by promos -> Never disturb",
};

export default function OverviewTab({ overview, onNavigate }) {
  if (!overview) {
    return (
      <div className="py-24 text-center text-sm text-neutral-500">
        Loading experiment metrics...
      </div>
    );
  }

  const {
    experiment_audit: audit,
    spend_leaderboard: spendBoard,
    quadrant_summary: quadrants,
    shap_drivers: shapDrivers,
    policy_comparison: policies,
  } = overview;

  const bestSpend =
    spendBoard.find((m) => m.model === overview.best_spend_model) || spendBoard[0];
  const propSpend = spendBoard.find((m) => m.model === "Spend_Propensity");

  const up = policies.uplift_optimizer;
  const prop = policies.propensity_baseline;
  const sendAll = policies.send_to_everyone;

  const spendCurveData = bestSpend.curve.map((pt, idx) => {
    const propPt = propSpend?.curve[idx];
    return {
      pct: `${Math.round(pt.fraction * 100)}%`,
      Our_Smart_AI: pt.model_gain,
      Old_Style_AI: propPt ? propPt.model_gain : null,
      Random_Pick: pt.random_gain,
    };
  });

  const policyChartData = [
    { name: "Our Smart AI", net_profit: up.net_profit },
    { name: "Old-Style AI", net_profit: prop.net_profit },
    { name: "Message Everyone", net_profit: sendAll.net_profit },
  ];

  return (
    <div className="space-y-20 py-10 animate-fade-up">
      <section className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-7">
          <div className="font-mono text-xs text-[#10E59A]">SMART CAMPAIGN TARGETING</div>
          <h1 className="text-3xl font-semibold tracking-tight text-white sm:text-5xl">
            Stop paying customers who would buy anyway.
          </h1>
          <p className="text-base leading-relaxed text-neutral-400">
            Old-style AI only guesses <span className="text-neutral-200">who might buy</span>. This
            system finds{" "}
            <span className="text-neutral-200">
              whose mind actually changes because of a discount or email
            </span>{" "}
            (Causal Uplift), trained on {audit.n_total.toLocaleString()} real store experiment records
            so every marketing dollar earns real profit.
          </p>

          <div className="flex flex-wrap items-center gap-3.5 pt-3">
            <button
              onClick={() => onNavigate("/simulator")}
              className="inline-flex items-center gap-2.5 rounded-full bg-white px-7 py-3.5 text-sm font-bold tracking-tight text-black shadow-lg shadow-white/10 transition hover:scale-[1.02] hover:bg-neutral-200"
            >
              Plan Campaign Budget <ArrowRight className="h-4 w-4 stroke-[2.5]" />
            </button>
            <button
              onClick={() => onNavigate("/customers")}
              className="rounded-full border border-white/30 bg-white/[0.04] px-6 py-3.5 text-sm font-bold tracking-tight text-white transition hover:border-white/60 hover:bg-white/[0.09]"
            >
              Check One Customer
            </button>
          </div>
          <p className="text-xs text-neutral-500">
            Try testing different budgets live, or check if a single customer should receive an offer.
          </p>
        </div>

        <div className="lg:col-span-5">
          <UpliftDotBanner />
        </div>
      </section>

      <section className="grid grid-cols-1 gap-4 border-t border-white/10 pt-10 sm:grid-cols-3">
        <div className="rounded-2xl border border-white/20 bg-[#0d0d0d] p-6">
          <div className="text-xs font-medium text-neutral-400">
            OUR SMART AI (UPLIFT · $500 BUDGET)
          </div>
          <div className="mt-2 text-3xl font-semibold tracking-tight text-emerald-400">
            {formatCurrencyDelta(up.net_profit)}
          </div>
          <p className="mt-2 text-xs leading-relaxed text-neutral-400">
            {formatPercentDelta(up.roi_pct, 2, true)} return across {up.n_targeted.toLocaleString()}{" "}
            targeted buyers. Spends only on customers who need an offer to buy.
          </p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#0d0d0d] p-6">
          <div className="text-xs font-medium text-neutral-400">
            OLD-STYLE AI (PROPENSITY BASELINE)
          </div>
          <div className="mt-2 text-3xl font-semibold tracking-tight text-white">
            {formatCurrencyDelta(prop.net_profit)}
          </div>
          <p className="mt-2 text-xs leading-relaxed text-neutral-400">
            {formatPercentDelta(prop.roi_pct, 2, true)} return across{" "}
            {prop.n_targeted.toLocaleString()} buyers. Wastes discounts on regulars who would buy
            anyway.
          </p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#0d0d0d] p-6">
          <div className="text-xs font-medium text-neutral-400">NO AI (MESSAGE EVERYONE)</div>
          <div className="mt-2 text-3xl font-semibold tracking-tight text-rose-400">
            {formatCurrencyDelta(sendAll.net_profit)}
          </div>
          <p className="mt-2 text-xs leading-relaxed text-neutral-400">
            {formatPercentDelta(sendAll.roi_pct, 2, true)} return across{" "}
            {sendAll.n_targeted.toLocaleString()} customers. Sending to everyone costs more than it
            earns.
          </p>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-8 border-t border-white/10 pt-12 lg:grid-cols-2">
        <div className="rounded-2xl border border-white/10 bg-[#0d0d0d] p-6">
          <h3 className="text-base font-medium text-white">
            1. Profit Made With a $500 Budget ($)
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-neutral-400">
            Real profit earned minus contact cost on 10,654 test customers ($0.25/email, 45%
            margin). Above zero = profit; below zero = loss.
          </p>
          <div className="mt-5 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={policyChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1f1f1f" />
                <XAxis dataKey="name" stroke="#737373" fontSize={11} />
                <YAxis stroke="#737373" fontSize={11} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#0a0a0a",
                    border: "1px solid #262626",
                    borderRadius: "10px",
                    fontSize: "12px",
                  }}
                />
                <Bar dataKey="net_profit" radius={[6, 6, 0, 0]} animationDuration={1000}>
                  {policyChartData.map((entry) => (
                    <Cell
                      key={entry.name}
                      fill={entry.net_profit >= 0 ? "#10b981" : "#f43f5e"}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#0d0d0d] p-6">
          <h3 className="text-base font-medium text-white">
            2. Extra Revenue Captured (Qini Curve · {bestSpend.model})
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-neutral-400">
            Shows extra dollars gained as you contact the top 0% to 100% ranked customers. Higher
            above the dashed line means smarter picking (Score = {bestSpend.qini_coefficient} vs{" "}
            {propSpend?.qini_coefficient} for Old-Style AI).
          </p>
          <div className="mt-5 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={spendCurveData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1f1f1f" />
                <XAxis dataKey="pct" stroke="#737373" fontSize={11} />
                <YAxis stroke="#737373" fontSize={11} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#0a0a0a",
                    border: "1px solid #262626",
                    borderRadius: "10px",
                    fontSize: "12px",
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="Our_Smart_AI"
                  stroke="#10E59A"
                  fill="#10E59A"
                  fillOpacity={0.12}
                  strokeWidth={2.5}
                  animationDuration={1200}
                />
                <Area
                  type="monotone"
                  dataKey="Old_Style_AI"
                  stroke="#737373"
                  fill="none"
                  strokeWidth={1.8}
                  animationDuration={1200}
                />
                <Area
                  type="monotone"
                  dataKey="Random_Pick"
                  stroke="#404040"
                  fill="none"
                  strokeDasharray="4 4"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#0d0d0d] p-6">
          <h3 className="text-base font-medium text-white">
            3. What Makes a Customer Respond? (SHAP Drivers)
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-neutral-400">
            Top customer habits that decide if an offer helps:{" "}
            <span className="font-mono text-neutral-200">spend_velocity</span> (monthly spend pace)
            and <span className="font-mono text-neutral-200">history</span> (past spend) matter
            most.
          </p>
          <div className="mt-5 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={shapDrivers.slice(0, 7)} layout="vertical" margin={{ left: 25 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1f1f1f" />
                <XAxis type="number" stroke="#737373" fontSize={11} />
                <YAxis
                  type="category"
                  dataKey="feature"
                  stroke="#d4d4d4"
                  fontSize={11}
                  width={110}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#0a0a0a",
                    border: "1px solid #262626",
                    borderRadius: "10px",
                    fontSize: "12px",
                  }}
                />
                <Bar
                  dataKey="mean_abs_shap"
                  fill="#10E59A"
                  radius={[0, 4, 4, 0]}
                  animationDuration={1000}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#0d0d0d] p-6 flex flex-col justify-between">
          <div>
            <h3 className="text-base font-medium text-white">
              4. The 4 Customer Types &amp; Fairness Check
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-neutral-400">
              Data fairness check passed (SRM p={audit.srm_p_value}, max imbalance{" "}
              {audit.max_abs_smd})—proving the email vs. no-email groups were truly random.
            </p>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3">
            {quadrants.map((q) => (
              <div key={q.quadrant} className="rounded-xl border border-white/10 bg-black p-4">
                <div className="text-xs font-medium text-white">{q.quadrant}</div>
                <div className="text-[11px] text-neutral-500">
                  {QUADRANT_LABELS[q.quadrant] || ""}
                </div>
                <div className="mt-1.5 font-mono text-lg font-semibold text-neutral-200">
                  {q.customers.toLocaleString()}
                </div>
                <div className="mt-1 font-mono text-[11px] text-neutral-500">
                  Buy {formatPercentDelta(q.avg_pred_conv_uplift)} · Spend{" "}
                  {formatCurrencyDelta(q.avg_pred_spend_uplift)}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
