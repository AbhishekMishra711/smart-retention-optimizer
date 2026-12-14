import numpy as np
import pandas as pd
import shap


def compute_global_uplift_shap(
    effect_model,
    X: pd.DataFrame,
    max_samples: int = 2000,
    random_state: int = 42,
) -> list[dict]:
    if len(X) > max_samples:
        X_sample = X.sample(n=max_samples, random_state=random_state)
    else:
        X_sample = X

    explainer = shap.TreeExplainer(effect_model)
    shap_values = explainer.shap_values(X_sample)
    mean_abs = np.abs(shap_values).mean(axis=0)
    mean_signed = shap_values.mean(axis=0)

    drivers = []
    for col, abs_val, signed_val in zip(X_sample.columns, mean_abs, mean_signed):
        drivers.append(
            {
                "feature": col,
                "mean_abs_shap": round(float(abs_val), 6),
                "mean_signed_shap": round(float(signed_val), 6),
            }
        )
    return sorted(drivers, key=lambda d: d["mean_abs_shap"], reverse=True)


def explain_single_customer(effect_model, X_row: pd.DataFrame, top_k: int = 5) -> dict:
    explainer = shap.TreeExplainer(effect_model)
    sv = explainer.shap_values(X_row)[0]
    base_value = float(np.atleast_1d(explainer.expected_value)[0])
    contributions = sorted(
        zip(X_row.columns, X_row.iloc[0].values, sv),
        key=lambda item: abs(item[2]),
        reverse=True,
    )[:top_k]

    return {
        "base_uplift": round(base_value, 6),
        "predicted_uplift": round(base_value + float(np.sum(sv)), 6),
        "top_drivers": [
            {
                "feature": feat,
                "value": float(val),
                "shap_impact": round(float(impact), 6),
            }
            for feat, val, impact in contributions
        ],
    }
