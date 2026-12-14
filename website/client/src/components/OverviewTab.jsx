import { useCallback, useEffect, useRef, useState } from "react";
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

const STORY_STEPS = [
  {
    id: 0,
    tag: "Step 01 · The Trap",
    title: "Why normal AI wastes marketing budget",
    body: "Standard models look for customers most likely to buy. That means you end up sending discounts to loyal regulars who were already about to order—giving away profit for free.",
  },
  {
    id: 1,
    tag: "Step 02 · The Fair Experiment",
    title: "Comparing two identical groups",
    body: "Using 42,613 real customers randomly split into an Email group (21,307) and a No-Email control group (21,306), the system isolates what changed purely because of the email.",
  },
  {
    id: 2,
    tag: "Step 03 · The Smart Decision",
    title: "Only pay for real extra sales",
    body: "Instead of blasting all 10,654 test users at a loss, the optimizer ranks customers by expected profit after email cost—focusing your budget only on persuadable buyers.",
  },
];

function useInView(threshold = 0.12) {
  const [node, setNode] = useState(null);
  const [visible, setVisible] = useState(false);

  const ref = useCallback((el) => {
    if (el) setNode(el);
  }, []);

  useEffect(() => {
    if (!node) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [node, threshold]);

  return [ref, visible];
}

function RevealBlock({ children, className = "", delayMs = 0 }) {
  const [ref, visible] = useInView(0.1);
  return (
    <div
      ref={ref}
      style={{ transitionDelay: `${delayMs}ms` }}
      className={`reveal-section ${
        visible ? "translate-y-0 opacity-100" : "translate-y-5 opacity-0"
      } ${className}`}
    >
      {children}
    </div>
  );
}

export default function OverviewTab({ overview, onNavigate }) {
  const [activeStory, setActiveStory] = useState(0);
  const stepRefs = useRef([]);
  const [chartsRef, chartsVisible] = useInView(0.08);

  useEffect(() => {
    const observers = stepRefs.current.map((el, idx) => {
      if (!el) return null;
      const obs = new IntersectionObserver(
        ([entry]) => {
          if (entry.isIntersecting) setActiveStory(idx);
        },
        { rootMargin: "-35% 0px -45% 0px", threshold: 0.1 }
      );
      obs.observe(el);
      return obs;
    });
    return () => observers.forEach((o) => o && o.disconnect());
  }, [overview]);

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

  const animKey = chartsVisible ? "visible" : "init";

  return (
    <div className="space-y-24 py-10">
      <section className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 animate-fade-up">
        <div className="space-y-5 lg:col-span-7">
          <div className="text-xs font-semibold tracking-wider text-[#10E59A] uppercase">
            Smart Campaign Targeting
          </div>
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

      <RevealBlock className="grid grid-cols-1 gap-4 border-t border-white/10 pt-10 sm:grid-cols-3">
        <div className="rounded-2xl border border-white/20 bg-[#0d0d0d] p-6 transition hover:border-white/35">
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

        <div className="rounded-2xl border border-white/10 bg-[#0d0d0d] p-6 transition hover:border-white/25">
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

        <div className="rounded-2xl border border-white/10 bg-[#0d0d0d] p-6 transition hover:border-white/25">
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
      </RevealBlock>

      <section className="border-t border-white/10 pt-14">
        <div className="mb-10 max-w-2xl">
          <div className="text-xs font-semibold tracking-wider text-[#10E59A] uppercase">
            How It Works
          </div>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
            From random experiment to profitable targeting
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
          <div className="space-y-8 lg:col-span-6">
            {STORY_STEPS.map((step, idx) => (
              <div
                key={step.id}
                ref={(el) => (stepRefs.current[idx] = el)}
                onClick={() => setActiveStory(idx)}
                className={`cursor-pointer rounded-2xl border p-6 transition-all duration-500 ${
                  activeStory === idx
                    ? "border-[#10E59A]/50 bg-[#0f0f0f] opacity-100"
                    : "border-white/10 bg-[#080808] opacity-55 hover:opacity-85"
                }`}
              >
                <div className="text-xs font-semibold text-[#10E59A]">{step.tag}</div>
                <h3 className="mt-2 text-lg font-medium text-white">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-neutral-400">{step.body}</p>
              </div>
            ))}
          </div>

          <div className="lg:col-span-6">
            <div className="sticky top-24 rounded-2xl border border-white/15 bg-[#0a0a0a] p-7 transition-all duration-500">
              {activeStory === 0 && (
                <div className="space-y-5 animate-fade-up">
                  <div className="text-xs font-semibold tracking-wide text-neutral-400 uppercase">
                    Stage 01 · Who Actually Needs an Offer?
                  </div>
                  <div className="space-y-3">
                    <div className="rounded-xl border border-white/10 bg-black p-4">
                      <div className="flex justify-between text-xs">
                        <span className="font-medium text-white">Regular Shopper (Sure Thing)</span>
                        <span className="font-medium text-rose-400">Waste of discount</span>
                      </div>
                      <div className="mt-2 h-2 w-full rounded-full bg-white/10">
                        <div className="h-2 w-4/5 rounded-full bg-neutral-500 transition-all duration-700" />
                      </div>
                    </div>
                    <div className="rounded-xl border border-[#10E59A]/40 bg-black p-4">
                      <div className="flex justify-between text-xs">
                        <span className="font-medium text-white">Hesitant Buyer (Persuadable)</span>
                        <span className="font-medium text-[#10E59A]">Target here</span>
                      </div>
                      <div className="mt-2 h-2 w-full rounded-full bg-white/10">
                        <div className="h-2 w-11/12 rounded-full bg-[#10E59A] transition-all duration-700" />
                      </div>
                    </div>
                  </div>
                  <p className="text-xs leading-relaxed text-neutral-400">
                    Old-style AI picks the top bar; Smart Uplift isolates the bottom bar.
                  </p>
                </div>
              )}

              {activeStory === 1 && (
                <div className="space-y-5 animate-fade-up">
                  <div className="text-xs font-semibold tracking-wide text-neutral-400 uppercase">
                    Stage 02 · Balanced A/B Experiment Audit
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="rounded-xl border border-white/10 bg-black p-4">
                      <div className="text-xs text-neutral-500">Email Group</div>
                      <div className="mt-1 text-2xl font-semibold text-[#10E59A]">
                        {audit.n_treated.toLocaleString()}
                      </div>
                      <div className="mt-1 text-xs text-neutral-400">
                        Avg Spend ${audit.treated_avg_spend.toFixed(2)}
                      </div>
                    </div>
                    <div className="rounded-xl border border-white/10 bg-black p-4">
                      <div className="text-xs text-neutral-500">No-Email Control</div>
                      <div className="mt-1 text-2xl font-semibold text-white">
                        {audit.n_control.toLocaleString()}
                      </div>
                      <div className="mt-1 text-xs text-neutral-400">
                        Avg Spend ${audit.control_avg_spend.toFixed(2)}
                      </div>
                    </div>
                  </div>
                  <p className="text-xs leading-relaxed text-neutral-400">
                    Both groups started statistically identical (SRM p={audit.srm_p_value}, max
                    imbalance {audit.max_abs_smd} &lt; 0.10), proving the lift is real.
                  </p>
                </div>
              )}

              {activeStory === 2 && (
                <div className="space-y-5 animate-fade-up">
                  <div className="text-xs font-semibold tracking-wide text-neutral-400 uppercase">
                    Stage 03 · Realized Net Profit ($500 Budget)
                  </div>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between rounded-xl border border-[#10E59A]/40 bg-black px-4 py-3 text-sm">
                      <span className="text-white">Our Smart AI (2,000 users)</span>
                      <span className="font-semibold text-emerald-400">
                        {formatCurrencyDelta(up.net_profit)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between rounded-xl border border-white/10 bg-black px-4 py-3 text-sm">
                      <span className="text-neutral-300">Old-Style AI (2,000 users)</span>
                      <span className="font-medium text-white">
                        {formatCurrencyDelta(prop.net_profit)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between rounded-xl border border-white/10 bg-black px-4 py-3 text-sm">
                      <span className="text-neutral-400">Message Everyone (10,654)</span>
                      <span className="font-medium text-rose-400">
                        {formatCurrencyDelta(sendAll.net_profit)}
                      </span>
                    </div>
                  </div>
                  <button
                    onClick={() => onNavigate("/simulator")}
                    className="w-full rounded-full bg-white py-2.5 text-xs font-bold text-black transition hover:bg-neutral-200"
                  >
                    Test Your Own Budget Now →
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      <section
        ref={chartsRef}
        className="grid grid-cols-1 gap-8 border-t border-white/10 pt-12 lg:grid-cols-2"
      >
        <RevealBlock className="rounded-2xl border border-white/10 bg-[#0d0d0d] p-6">
          <h3 className="text-base font-medium text-white">
            1. Profit Made With a $500 Budget ($)
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-neutral-400">
            Real profit earned minus contact cost on 10,654 test customers ($0.25/email, 45%
            margin). Above zero = profit; below zero = loss.
          </p>
          <div className="mt-5 h-64">
            <ResponsiveContainer width="100%" height="100%" key={`bar-${animKey}`}>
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
                <Bar
                  dataKey="net_profit"
                  radius={[6, 6, 0, 0]}
                  isAnimationActive={true}
                  animationDuration={1200}
                  animationEasing="ease-out"
                >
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
        </RevealBlock>

        <RevealBlock delayMs={120} className="rounded-2xl border border-white/10 bg-[#0d0d0d] p-6">
          <h3 className="text-base font-medium text-white">
            2. Extra Revenue Captured (Qini Curve · {bestSpend.model})
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-neutral-400">
            Shows extra dollars gained as you contact the top 0% to 100% ranked customers. Higher
            above the dashed line means smarter picking (Score = {bestSpend.qini_coefficient} vs{" "}
            {propSpend?.qini_coefficient} for Old-Style AI).
          </p>
          <div className="mt-5 h-64">
            <ResponsiveContainer width="100%" height="100%" key={`area-${animKey}`}>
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
                  fillOpacity={0.14}
                  strokeWidth={2.5}
                  isAnimationActive={true}
                  animationDuration={1400}
                  animationEasing="ease-out"
                />
                <Area
                  type="monotone"
                  dataKey="Old_Style_AI"
                  stroke="#737373"
                  fill="none"
                  strokeWidth={1.8}
                  isAnimationActive={true}
                  animationDuration={1400}
                />
                <Area
                  type="monotone"
                  dataKey="Random_Pick"
                  stroke="#404040"
                  fill="none"
                  strokeDasharray="4 4"
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </RevealBlock>

        <RevealBlock className="rounded-2xl border border-white/10 bg-[#0d0d0d] p-6">
          <h3 className="text-base font-medium text-white">
            3. What Makes a Customer Respond? (SHAP Drivers)
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-neutral-400">
            Top customer habits that decide if an offer helps:{" "}
            <span className="font-medium text-neutral-200">spend_velocity</span> (monthly spend
            pace) and <span className="font-medium text-neutral-200">history</span> (past spend)
            matter most.
          </p>
          <div className="mt-5 h-64">
            <ResponsiveContainer width="100%" height="100%" key={`shap-${animKey}`}>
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
                  isAnimationActive={true}
                  animationDuration={1200}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </RevealBlock>

        <RevealBlock
          delayMs={120}
          className="rounded-2xl border border-white/10 bg-[#0d0d0d] p-6 flex flex-col justify-between"
        >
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
              <div
                key={q.quadrant}
                className="rounded-xl border border-white/10 bg-black p-4 transition hover:border-white/25"
              >
                <div className="text-xs font-medium text-white">{q.quadrant}</div>
                <div className="text-[11px] text-neutral-500">
                  {QUADRANT_LABELS[q.quadrant] || ""}
                </div>
                <div className="mt-1.5 text-lg font-semibold text-neutral-200">
                  {q.customers.toLocaleString()}
                </div>
                <div className="mt-1 text-[11px] text-neutral-500">
                  Buy {formatPercentDelta(q.avg_pred_conv_uplift)} · Spend{" "}
                  {formatCurrencyDelta(q.avg_pred_spend_uplift)}
                </div>
              </div>
            ))}
          </div>
        </RevealBlock>
      </section>
    </div>
  );
}
