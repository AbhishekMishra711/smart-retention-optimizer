import numpy as np
import pandas as pd
from scipy import stats


def _standardized_mean_diff(treated: np.ndarray, control: np.ndarray) -> float:
    mean_t, mean_c = np.mean(treated), np.mean(control)
    var_t, var_c = np.var(treated, ddof=1), np.var(control, ddof=1)
    pooled_std = np.sqrt((var_t + var_c) / 2.0)
    if pooled_std == 0:
        return 0.0
    return float((mean_t - mean_c) / pooled_std)


def run_experiment_audit(
    df: pd.DataFrame,
    treatment_col: str = "treatment",
    target_col: str = "conversion",
    spend_col: str = "spend",
    expected_ratio: float = 0.5,
) -> dict:
    n_total = len(df)
    n_treated = int((df[treatment_col] == 1).sum())
    n_control = int((df[treatment_col] == 0).sum())

    expected_counts = [n_total * expected_ratio, n_total * (1.0 - expected_ratio)]
    _, srm_p_value = stats.chisquare([n_treated, n_control], f_exp=expected_counts)

    covariate_cols = ["recency", "history", "mens", "womens", "newbie"]
    cat_df = pd.get_dummies(df[["zip_code", "channel"]], drop_first=False, dtype=float)
    audit_df = pd.concat([df[covariate_cols].astype(float), cat_df], axis=1)

    t_mask = df[treatment_col].values == 1
    c_mask = ~t_mask

    balance = []
    for col in audit_df.columns:
        vals = audit_df[col].values
        smd = _standardized_mean_diff(vals[t_mask], vals[c_mask])
        _, p_val = stats.ttest_ind(vals[t_mask], vals[c_mask], equal_var=False)
        balance.append(
            {
                "feature": col,
                "treated_mean": round(float(np.mean(vals[t_mask])), 4),
                "control_mean": round(float(np.mean(vals[c_mask])), 4),
                "abs_smd": round(abs(smd), 4),
                "p_value": round(float(p_val), 4),
                "balanced": bool(abs(smd) < 0.1),
            }
        )

    conv_t = float(df.loc[t_mask, target_col].mean())
    conv_c = float(df.loc[c_mask, target_col].mean())
    spend_t = float(df.loc[t_mask, spend_col].mean())
    spend_c = float(df.loc[c_mask, spend_col].mean())

    return {
        "n_total": n_total,
        "n_treated": n_treated,
        "n_control": n_control,
        "treatment_share": round(n_treated / n_total, 4),
        "srm_p_value": round(float(srm_p_value), 4),
        "srm_passed": bool(srm_p_value >= 0.01),
        "all_covariates_balanced": all(item["balanced"] for item in balance),
        "max_abs_smd": round(max(item["abs_smd"] for item in balance), 4),
        "ate_conversion": round(conv_t - conv_c, 6),
        "ate_spend": round(spend_t - spend_c, 4),
        "treated_conversion_rate": round(conv_t, 6),
        "control_conversion_rate": round(conv_c, 6),
        "treated_avg_spend": round(spend_t, 4),
        "control_avg_spend": round(spend_c, 4),
        "covariate_balance": balance,
    }
