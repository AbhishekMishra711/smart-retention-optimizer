import numpy as np
import pandas as pd


def _realized_policy_metrics(
    df: pd.DataFrame,
    selected_mask: np.ndarray,
    offer_cost: float,
    gross_margin: float,
    treatment_col: str = "treatment",
    target_col: str = "conversion",
    spend_col: str = "spend",
) -> dict:
    sub = df.loc[selected_mask]
    n_selected = int(len(sub))
    if n_selected == 0:
        return {
            "n_targeted": 0,
            "campaign_cost": 0.0,
            "incremental_conversions": 0.0,
            "incremental_spend": 0.0,
            "net_profit": 0.0,
            "roi_pct": 0.0,
        }

    t_sub = sub[sub[treatment_col] == 1]
    c_sub = sub[sub[treatment_col] == 0]

    if len(t_sub) == 0 or len(c_sub) == 0:
        inc_conv_rate = 0.0
        inc_spend_per_user = 0.0
    else:
        inc_conv_rate = float(t_sub[target_col].mean() - c_sub[target_col].mean())
        inc_spend_per_user = float(t_sub[spend_col].mean() - c_sub[spend_col].mean())

    campaign_cost = n_selected * offer_cost
    incremental_conversions = n_selected * inc_conv_rate
    incremental_spend = n_selected * inc_spend_per_user
    net_profit = (incremental_spend * gross_margin) - campaign_cost
    roi_pct = (net_profit / campaign_cost * 100.0) if campaign_cost > 0 else 0.0

    return {
        "n_targeted": n_selected,
        "campaign_cost": round(campaign_cost, 2),
        "incremental_conversions": round(incremental_conversions, 2),
        "incremental_spend": round(incremental_spend, 2),
        "net_profit": round(net_profit, 2),
        "roi_pct": round(roi_pct, 2),
    }


def optimize_campaign_allocation(
    scored_df: pd.DataFrame,
    monthly_budget: float,
    offer_cost: float,
    gross_margin: float,
    exclude_sleeping_dogs: bool = True,
    min_expected_profit: float = 0.0,
) -> dict:
    df = scored_df.copy()
    df["expected_gross_gain"] = df["pred_spend_uplift"] * gross_margin
    df["expected_net_profit"] = df["expected_gross_gain"] - offer_cost

    max_targets_by_budget = int(monthly_budget // offer_cost) if offer_cost > 0 else len(df)

    eligible_mask = df["expected_net_profit"] > min_expected_profit
    if exclude_sleeping_dogs:
        eligible_mask &= (df["pred_conv_uplift"] >= 0.0) & (df["pred_spend_uplift"] >= 0.0)

    eligible_idx = df.loc[eligible_mask].sort_values(
        "expected_net_profit", ascending=False
    ).index[:max_targets_by_budget]

    uplift_mask = df.index.isin(eligible_idx)
    df["selected_for_campaign"] = uplift_mask

    n_budget_slots = max(1, min(max_targets_by_budget, len(df)))
    propensity_idx = df.sort_values("pred_propensity", ascending=False).index[:n_budget_slots]
    propensity_mask = df.index.isin(propensity_idx)
    all_mask = np.ones(len(df), dtype=bool)

    uplift_metrics = _realized_policy_metrics(df, uplift_mask, offer_cost, gross_margin)
    propensity_metrics = _realized_policy_metrics(df, propensity_mask, offer_cost, gross_margin)
    send_all_metrics = _realized_policy_metrics(df, all_mask, offer_cost, gross_margin)

    uplift_metrics["expected_net_profit_model"] = round(
        float(df.loc[uplift_mask, "expected_net_profit"].sum()), 2
    )

    return {
        "parameters": {
            "monthly_budget": monthly_budget,
            "offer_cost": offer_cost,
            "gross_margin": gross_margin,
            "exclude_sleeping_dogs": exclude_sleeping_dogs,
            "max_targets_by_budget": max_targets_by_budget,
        },
        "policies": {
            "uplift_optimizer": uplift_metrics,
            "propensity_baseline": propensity_metrics,
            "send_to_everyone": send_all_metrics,
        },
        "allocated_df": df,
    }
