import numpy as np
import pandas as pd


def compute_qini_curve(
    y: np.ndarray,
    t: np.ndarray,
    scores: np.ndarray,
    n_bins: int = 20,
) -> dict:
    order = np.argsort(-scores, kind="mergesort")
    y_sorted = y[order]
    t_sorted = t[order]

    n = len(y)
    cum_t = np.cumsum(t_sorted)
    cum_c = np.cumsum(1 - t_sorted)
    cum_yt = np.cumsum(y_sorted * t_sorted)
    cum_yc = np.cumsum(y_sorted * (1 - t_sorted))

    with np.errstate(divide="ignore", invalid="ignore"):
        ratio = np.where(cum_c > 0, cum_t / cum_c, 0.0)
        qini_vals = np.where(cum_c > 0, cum_yt - cum_yc * ratio, 0.0)

    total_t = int(cum_t[-1])
    total_c = int(cum_c[-1])
    total_uplift = float(qini_vals[-1]) if n > 0 else 0.0

    indices = np.unique(np.linspace(0, n - 1, n_bins + 1, dtype=int))
    fractions = (indices + 1) / n
    model_curve = qini_vals[indices]
    random_curve = fractions * total_uplift

    x_full = np.concatenate(([0.0], (np.arange(n) + 1) / n))
    y_full = np.concatenate(([0.0], qini_vals))
    random_full = x_full * total_uplift
    qini_coef = float(np.trapezoid(y_full - random_full, x_full))

    curve_points = [{"fraction": 0.0, "model_gain": 0.0, "random_gain": 0.0}]
    for frac, mg, rg in zip(fractions, model_curve, random_curve):
        curve_points.append(
            {
                "fraction": round(float(frac), 4),
                "model_gain": round(float(mg), 4),
                "random_gain": round(float(rg), 4),
            }
        )

    return {
        "qini_coefficient": round(qini_coef, 4),
        "total_incremental_gain": round(total_uplift, 4),
        "n_treated": total_t,
        "n_control": total_c,
        "curve": curve_points,
    }


def uplift_at_k(y: np.ndarray, t: np.ndarray, scores: np.ndarray, k: float = 0.2) -> float:
    n_top = max(1, int(len(y) * k))
    top_idx = np.argsort(-scores, kind="mergesort")[:n_top]
    y_top, t_top = y[top_idx], t[top_idx]
    t_mask = t_top == 1
    c_mask = t_top == 0
    if not np.any(t_mask) or not np.any(c_mask):
        return 0.0
    return float(np.mean(y_top[t_mask]) - np.mean(y_top[c_mask]))


def evaluate_models(
    y: np.ndarray,
    t: np.ndarray,
    model_scores: dict[str, np.ndarray],
) -> list[dict]:
    results = []
    for name, scores in model_scores.items():
        qini = compute_qini_curve(y, t, scores)
        results.append(
            {
                "model": name,
                "qini_coefficient": qini["qini_coefficient"],
                "uplift_at_10pct": round(uplift_at_k(y, t, scores, 0.10), 6),
                "uplift_at_20pct": round(uplift_at_k(y, t, scores, 0.20), 6),
                "uplift_at_30pct": round(uplift_at_k(y, t, scores, 0.30), 6),
                "curve": qini["curve"],
            }
        )
    return sorted(results, key=lambda r: r["qini_coefficient"], reverse=True)


def assign_quadrants(
    mu0: np.ndarray,
    tau: np.ndarray,
    tau_threshold: float = 0.001,
    baseline_high: float | None = None,
) -> np.ndarray:
    if baseline_high is None:
        baseline_high = float(np.median(mu0))

    quadrants = np.empty(len(tau), dtype=object)
    sleeping = tau < -tau_threshold
    persuadable = tau > tau_threshold
    neutral = ~(sleeping | persuadable)
    sure_things = neutral & (mu0 >= baseline_high)
    lost_causes = neutral & (mu0 < baseline_high)

    quadrants[sleeping] = "Sleeping Dogs"
    quadrants[persuadable] = "Persuadables"
    quadrants[sure_things] = "Sure Things"
    quadrants[lost_causes] = "Lost Causes"
    return quadrants
