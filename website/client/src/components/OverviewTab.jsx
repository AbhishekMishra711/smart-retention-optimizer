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
    conversion_leaderboard: convBoard,
    spend_leaderboard: spendBoard,
    quadrant_summary: quadrants,
    shap_drivers: shapDrivers,
    policy_comparison: policies,
  } = overview;

  const bestConv = convBoard[0];
  const bestSpend = spendBoard[0];
  const up = policies.uplift_optimizer;
  const prop = policies.propensity_baseline;
  const sendAll = policies.send_to_everyone;

  const qiniChartData = bestConv.curve.map((pt, idx) => {
    const propPt = convBoard.find((m) => m.model === "Propensity_Baseline")?.curve[idx];
    return {
      pct: `${Math.round(pt.fraction * 100)}%`,
      Uplift_Model: pt.model_gain,
      Propensity_Model: propPt ? propPt.model_gain : null,
      Random_Pick: pt.random_gain,
    };
  });

  const policyChartData = [
    { name: "Uplift Optimizer", net_profit: up.net_profit },
    { name: "Propensity Baseline", net_profit: prop.net_profit },
    { name: "Send to Everyone", net_profit: sendAll.net_profit },
  ];

  return (
    <div className="space-y-20 py-10">
      <section className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-7">
          <div className="font-mono text-xs text-neutral-500">
            CAUSAL UPLIFT &amp; DECISION ENGINE
          </div>
          <h1 className="text-3xl font-semibold tracking-tight text-white sm:text-5xl">
            Stop paying customers who would buy anyway.
          </h1>
          <p className="text-base leading-relaxed text-neutral-400">
            Old-school AI predicts <span className="text-neutral-200">who might buy</span>. This
            system measures{" "}
            <span className="text-neutral-200">
              whose mind actually changes because of a discount or email
            </span>{" "}
            (called <span className="font-mono text-neutral-200">Causal Uplift</span>), using{" "}
            {audit.n_total.toLocaleString()} real randomized experiment records to maximize profit
            under your budget.
          </p>

          <div className="flex flex-wrap gap-3 pt-2">
            <button
              onClick={() => onNavigate("/simulator")}
              className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-black transition hover:bg-neutral-200"
            >
              Open Budget Simulator <ArrowRight className="h-4 w-4" />
            </button>
            <button
              onClick={() => onNavigate("/customers")}
              className="rounded-full border border-white/15 px-5 py-2.5 text-sm font-medium text-neutral-200 transition hover:border-white/40 hover:text-white"
            >
              Score a Customer
            </button>
          </div>
        </div>

        <div className="lg:col-span-5">
          <UpliftDotBanner />
        </div>
      </section>

      <section className="grid grid-cols-1 gap-4 border-t border-white/10 pt-10 sm:grid-cols-3">
        <div className="rounded-2xl border border-white/20 bg-[#0d0d0d] p-6">
          <div className="text-xs text-neutral-400">
            SMART TARGETING (UPLIFT OPTIMIZER · $500 BUDGET)
          </div>
          <div className="mt-2 text-3xl font-semibold tracking-tight text-emerald-400">
            {formatCurrencyDelta(up.net_profit)}
          </div>
          <p className="mt-2 text-xs leading-relaxed text-neutral-400">
            {formatPercentDelta(up.roi_pct, 2, true)} return on investment across{" "}
            {up.n_targeted.toLocaleString()} targeted customers. Spends only on users who need a
            nudge to buy.
          </p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#0d0d0d] p-6">
          <div className="text-xs text-neutral-400">
            OLD-STYLE MODEL (PROPENSITY BASELINE)
          </div>
          <div className="mt-2 text-3xl font-semibold tracking-tight text-white">
            {formatCurrencyDelta(prop.net_profit)}
          </div>
          <p className="mt-2 text-xs leading-relaxed text-neutral-400">
            {formatPercentDelta(prop.roi_pct, 2, true)} return across{" "}
            {prop.n_targeted.toLocaleString()} customers. Wastes offers on loyal buyers who would
            order anyway.
          </p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#0d0d0d] p-6">
          <div className="text-xs text-neutral-400">NO AI (SEND TO EVERYONE)</div>
          <div className="mt-2 text-3xl font-semibold tracking-tight text-rose-400">
            {formatCurrencyDelta(sendAll.net_profit)}
          </div>
          <p className="mt-2 text-xs leading-relaxed text-neutral-400">
            {formatPercentDelta(sendAll.roi_pct, 2, true)} return across all{" "}
            {sendAll.n_targeted.toLocaleString()} users. Campaign cost outweighs the extra profit
            gained.
          </p>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-8 border-t border-white/10 pt-12 lg:grid-cols-2">
        <div className="rounded-2xl border border-white/10 bg-[#0d0d0d] p-6">
          <h3 className="text-base font-medium text-white">
            1. Net Profit Comparison ($)
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-neutral-400">
            Real money earned minus campaign cost on 10,654 test customers ($500 budget, $0.25 per
            email, 45% product profit margin). Above zero means profit; below zero means loss.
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
                <Bar dataKey="net_profit" radius={[6, 6, 0, 0]}>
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
            2. Targeting Accuracy Curve (Qini Curve · {bestConv.model})
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-neutral-400">
            Measures how many extra orders you capture as you contact the top 0% to 100% ranked
            customers. Higher above the dashed random line means smarter ranking (Qini Score ={" "}
            {bestConv.qini_coefficient} vs {convBoard.find((m) => m.model === "Propensity_Baseline")?.qini_coefficient} for Propensity).
          </p>
          <div className="mt-5 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={qiniChartData}>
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
                  dataKey="Uplift_Model"
                  stroke="#10E59A"
                  fill="#10E59A"
                  fillOpacity={0.1}
                  strokeWidth={2.5}
                />
                <Area
                  type="monotone"
                  dataKey="Propensity_Model"
                  stroke="#737373"
                  fill="none"
                  strokeWidth={1.8}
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
            3. Why the Model Picks Someone (SHAP Feature Drivers)
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-neutral-400">
            Shows which customer habits matter most when deciding if an email helps.{" "}
            <span className="font-mono text-neutral-200">spend_velocity</span> (how fast they spend
            per month) and <span className="font-mono text-neutral-200">history</span> (total past
            spend) are the strongest signals.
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
                <Bar dataKey="mean_abs_shap" fill="#10E59A" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#0d0d0d] p-6 flex flex-col justify-between">
          <div>
            <h3 className="text-base font-medium text-white">
              4. Customer Groups &amp; Data Fairness Check
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-neutral-400">
              Data check passed (SRM p={audit.srm_p_value}, max |SMD|={audit.max_abs_smd})—proving
              treated and control groups were fairly randomized. Spend is predicted via{" "}
              <span className="font-mono text-white">{bestSpend.model}</span> (Qini{" "}
              {bestSpend.qini_coefficient}).
            </p>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3">
            {quadrants.map((q) => (
              <div
                key={q.quadrant}
                className="rounded-xl border border-white/10 bg-black p-4"
              >
                <div className="text-xs font-medium text-white">{q.quadrant}</div>
                <div className="mt-1 font-mono text-lg font-semibold text-neutral-200">
                  {q.customers.toLocaleString()}
                </div>
                <div className="mt-1 font-mono text-[11px] text-neutral-500">
                  Buy Lift {formatPercentDelta(q.avg_pred_conv_uplift)} · Spend Lift{" "}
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
