import json
from pathlib import Path
import joblib
import numpy as np
import pandas as pd
import yaml

from src.audit import run_experiment_audit
from src.data_loader import load_experiment_data
from src.evaluation import assign_quadrants, evaluate_models
from src.explain import compute_global_uplift_shap
from src.features import build_features, split_experiment_data
from src.models.propensity import PropensityBaseline
from src.models.uplift import DRLearner, HurdleSpendUplift, RLearner, TLearner, XLearner
from src.optimizer import optimize_campaign_allocation


def run(config_path: str | Path = "configs/config.yaml") -> dict:
    base_dir = Path(config_path).resolve().parent.parent
    with open(config_path, "r", encoding="utf-8") as f:
        cfg = yaml.safe_load(f)

    raw_path = base_dir / cfg["data"]["raw_path"]
    processed_dir = base_dir / cfg["data"]["processed_dir"]
    artifacts_dir = base_dir / cfg["artifacts_dir"]
    processed_dir.mkdir(parents=True, exist_ok=True)
    artifacts_dir.mkdir(parents=True, exist_ok=True)

    df = load_experiment_data(
        raw_path=raw_path,
        treatment_campaign=cfg["data"]["treatment_campaign"],
        control_campaign=cfg["data"]["control_campaign"],
        url=cfg["data"]["url"],
    )

    audit_report = run_experiment_audit(df)

    train_df, test_df = split_experiment_data(
        df,
        test_size=cfg["data"]["test_size"],
        random_state=cfg["data"]["random_state"],
    )
    train_df.to_csv(processed_dir / "train.csv", index=False)
    test_df.to_csv(processed_dir / "test.csv", index=False)

    X_train = build_features(train_df)
    X_test = build_features(test_df)

    t_train = train_df["treatment"].values
    t_test = test_df["treatment"].values
    y_conv_train = train_df[cfg["data"]["target_col"]].values
    y_conv_test = test_df[cfg["data"]["target_col"]].values
    y_spend_train = train_df[cfg["data"]["spend_col"]].values
    y_spend_test = test_df[cfg["data"]["spend_col"]].values

    model_params = cfg["model"].get("gbdt_params") or cfg["model"]["lgbm_params"]
    n_folds = cfg["model"]["n_folds"]

    propensity_conv = PropensityBaseline(model_params, outcome_type="binary").fit(
        X_train, y_conv_train
    )
    conv_t = TLearner(model_params, outcome_type="binary").fit(X_train, t_train, y_conv_train)
    conv_x = XLearner(model_params, outcome_type="binary").fit(X_train, t_train, y_conv_train)
    conv_r = RLearner(model_params, outcome_type="binary", n_folds=n_folds).fit(
        X_train, t_train, y_conv_train
    )
    conv_dr = DRLearner(model_params, outcome_type="binary", n_folds=n_folds).fit(
        X_train, t_train, y_conv_train
    )

    conv_scores = {
        "Propensity_Baseline": propensity_conv.predict(X_test),
        "T_Learner": conv_t.predict_uplift(X_test),
        "X_Learner": conv_x.predict_uplift(X_test),
        "R_Learner": conv_r.predict_uplift(X_test),
        "DR_Learner": conv_dr.predict_uplift(X_test),
    }
    conv_leaderboard = evaluate_models(y_conv_test, t_test, conv_scores)

    conv_models = {
        "T_Learner": conv_t,
        "X_Learner": conv_x,
        "R_Learner": conv_r,
        "DR_Learner": conv_dr,
    }
    best_conv_name = next(
        row["model"] for row in conv_leaderboard if row["model"] in conv_models
    )
    best_conv_model = conv_models[best_conv_name]

    spend_hurdle = HurdleSpendUplift(model_params, best_conv_model).fit(
        X_train, y_conv_train, y_spend_train
    )
    spend_x = XLearner(model_params, outcome_type="continuous").fit(
        X_train, t_train, y_spend_train
    )
    spend_dr = DRLearner(model_params, outcome_type="continuous", n_folds=n_folds).fit(
        X_train, t_train, y_spend_train
    )
    spend_t = TLearner(model_params, outcome_type="continuous").fit(
        X_train, t_train, y_spend_train
    )

    spend_scores = {
        "Spend_Propensity": propensity_conv.predict(X_test),
        "Spend_Hurdle_Uplift": spend_hurdle.predict_uplift(X_test),
        "Spend_X_Learner": spend_x.predict_uplift(X_test),
        "Spend_T_Learner": spend_t.predict_uplift(X_test),
        "Spend_DR_Learner": spend_dr.predict_uplift(X_test),
    }
    spend_leaderboard = evaluate_models(y_spend_test, t_test, spend_scores)

    spend_models = {
        "Spend_Hurdle_Uplift": spend_hurdle,
        "Spend_X_Learner": spend_x,
        "Spend_T_Learner": spend_t,
        "Spend_DR_Learner": spend_dr,
    }
    best_spend_name = next(
        row["model"] for row in spend_leaderboard if row["model"] in spend_models
    )
    best_spend_model = spend_models[best_spend_name]

    mu0_conv_test, _ = conv_dr.predict_potential_outcomes(X_test)
    baseline_conv_median = float(np.median(mu0_conv_test))
    best_conv_uplift = conv_scores[best_conv_name]
    best_spend_uplift = spend_scores[best_spend_name]

    quadrants = assign_quadrants(
        mu0=mu0_conv_test,
        tau=best_conv_uplift,
        tau_threshold=0.002,
        baseline_high=baseline_conv_median,
    )

    scored_test = test_df.copy()
    scored_test["pred_propensity"] = conv_scores["Propensity_Baseline"]
    scored_test["pred_conv_uplift"] = best_conv_uplift
    scored_test["pred_spend_uplift"] = best_spend_uplift
    scored_test["baseline_conv_prob"] = mu0_conv_test
    scored_test["quadrant"] = quadrants

    biz = cfg["business"]
    opt_result = optimize_campaign_allocation(
        scored_test,
        monthly_budget=biz["monthly_budget"],
        offer_cost=biz["offer_cost"],
        gross_margin=biz["gross_margin"],
        exclude_sleeping_dogs=biz["exclude_sleeping_dogs"],
    )

    allocated_df = opt_result["allocated_df"]
    allocated_df.to_csv(artifacts_dir / "scored_customers.csv", index=False)

    targets_df = allocated_df[allocated_df["selected_for_campaign"]].sort_values(
        "expected_net_profit", ascending=False
    )
    suppression_df = allocated_df[~allocated_df["selected_for_campaign"]]
    targets_df.to_csv(artifacts_dir / "campaign_target_list.csv", index=False)
    suppression_df.to_csv(artifacts_dir / "suppression_list.csv", index=False)

    quadrant_summary = (
        allocated_df.groupby("quadrant", as_index=False)
        .agg(
            customers=("customer_id", "count"),
            avg_history=("history", "mean"),
            avg_recency=("recency", "mean"),
            avg_pred_conv_uplift=("pred_conv_uplift", "mean"),
            avg_pred_spend_uplift=("pred_spend_uplift", "mean"),
        )
        .round(4)
        .to_dict(orient="records")
    )

    shap_drivers = compute_global_uplift_shap(conv_dr.effect_model, X_test)

    model_bundle = {
        "propensity_conv": propensity_conv,
        "conv_t": conv_t,
        "conv_x": conv_x,
        "conv_r": conv_r,
        "conv_dr": conv_dr,
        "spend_t": spend_t,
        "spend_x": spend_x,
        "spend_dr": spend_dr,
        "spend_hurdle": spend_hurdle,
        "best_conv_name": best_conv_name,
        "best_conv_model": best_conv_model,
        "best_spend_name": best_spend_name,
        "best_spend_model": best_spend_model,
        "baseline_conv_median": baseline_conv_median,
        "feature_names": list(X_train.columns),
    }
    joblib.dump(model_bundle, artifacts_dir / "models.joblib")

    report = {
        "experiment_audit": audit_report,
        "best_conversion_model": best_conv_name,
        "best_spend_model": best_spend_name,
        "conversion_leaderboard": conv_leaderboard,
        "spend_leaderboard": spend_leaderboard,
        "quadrant_summary": quadrant_summary,
        "shap_drivers": shap_drivers,
        "optimization_parameters": opt_result["parameters"],
        "policy_comparison": opt_result["policies"],
    }
    with open(artifacts_dir / "report.json", "w", encoding="utf-8") as f:
        json.dump(report, f, indent=2)

    return report


if __name__ == "__main__":
    base = Path(__file__).resolve().parent
    summary = run(base / "configs" / "config.yaml")
    print(f"Best conversion uplift model: {summary['best_conversion_model']}")
    print(f"Best spend uplift model: {summary['best_spend_model']}")
    print("Conversion Leaderboard (Qini):")
    for row in summary["conversion_leaderboard"]:
        print(
            f"  {row['model']:20s} | Qini={row['qini_coefficient']:8.4f} | "
            f"Uplift@20%={row['uplift_at_20pct']:+.4f}"
        )
    print("Spend Leaderboard (Qini):")
    for row in summary["spend_leaderboard"]:
        print(
            f"  {row['model']:20s} | Qini={row['qini_coefficient']:8.4f} | "
            f"Uplift@20%={row['uplift_at_20pct']:+.4f}"
        )
    print("Policy ROI Comparison:")
    for policy, metrics in summary["policy_comparison"].items():
        print(
            f"  {policy:20s} | Targeted={metrics['n_targeted']:5d} | "
            f"Cost=${metrics['campaign_cost']:9.2f} | "
            f"NetProfit=${metrics['net_profit']:9.2f} | ROI={metrics['roi_pct']:+.2f}%"
        )
