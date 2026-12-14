import json
from pathlib import Path
import joblib
import pandas as pd

from src.explain import explain_single_customer
from src.features import build_features
from src.optimizer import optimize_campaign_allocation


class RetentionOptimizerService:
    def __init__(self, artifacts_dir: str | Path = "artifacts"):
        self.artifacts_dir = Path(artifacts_dir)
        self.bundle = joblib.load(self.artifacts_dir / "models.joblib")
        self.scored_df = pd.read_csv(self.artifacts_dir / "scored_customers.csv")
        with open(self.artifacts_dir / "report.json", "r", encoding="utf-8") as f:
            self.report = json.load(f)

    def get_overview(self) -> dict:
        return self.report

    def list_customers(
        self,
        quadrant: str | None = None,
        selected_only: bool = False,
        limit: int = 50,
    ) -> list[dict]:
        df = self.scored_df
        if quadrant and quadrant != "All":
            df = df[df["quadrant"] == quadrant]
        if selected_only:
            df = df[df["selected_for_campaign"]]
        cols = [
            "customer_id",
            "recency",
            "history",
            "channel",
            "zip_code",
            "newbie",
            "mens",
            "womens",
            "quadrant",
            "pred_conv_uplift",
            "pred_spend_uplift",
            "expected_net_profit",
            "selected_for_campaign",
        ]
        return (
            df.sort_values("expected_net_profit", ascending=False)[cols]
            .head(limit)
            .to_dict(orient="records")
        )

    def simulate_budget(
        self,
        monthly_budget: float,
        offer_cost: float,
        gross_margin: float,
        exclude_sleeping_dogs: bool = True,
        limit: int = 50,
    ) -> dict:
        sim = optimize_campaign_allocation(
            self.scored_df,
            monthly_budget=monthly_budget,
            offer_cost=offer_cost,
            gross_margin=gross_margin,
            exclude_sleeping_dogs=exclude_sleeping_dogs,
        )
        allocated = sim["allocated_df"]
        targets = allocated[allocated["selected_for_campaign"]].sort_values(
            "expected_net_profit", ascending=False
        )
        cols = [
            "customer_id",
            "recency",
            "history",
            "channel",
            "zip_code",
            "quadrant",
            "pred_conv_uplift",
            "pred_spend_uplift",
            "expected_net_profit",
        ]
        return {
            "parameters": sim["parameters"],
            "policies": sim["policies"],
            "top_targets": targets[cols].head(limit).to_dict(orient="records"),
        }

    def inspect_customer(self, customer_id: int) -> dict:
        row = self.scored_df[self.scored_df["customer_id"] == customer_id]
        if row.empty:
            raise KeyError(f"Customer {customer_id} not found")

        rec = row.iloc[0].to_dict()
        X_row = build_features(row)
        explanation = explain_single_customer(self.bundle["conv_dr"].effect_model, X_row)

        action = (
            "SEND_OFFER"
            if rec["quadrant"] == "Persuadables" and rec["pred_spend_uplift"] > 0
            else "SUPPRESS"
        )
        return {
            "customer": rec,
            "recommended_action": action,
            "shap_explanation": explanation,
        }

    def score_customer_payload(self, payload: dict) -> dict:
        raw_row = pd.DataFrame([payload])
        X_row = build_features(raw_row)

        conv_uplift = float(self.bundle["best_conv_model"].predict_uplift(X_row)[0])
        spend_uplift = float(self.bundle["best_spend_model"].predict_uplift(X_row)[0])
        mu0_conv, _ = self.bundle["conv_dr"].predict_potential_outcomes(X_row)
        propensity = float(self.bundle["propensity_conv"].predict(X_row)[0])

        if conv_uplift < -0.002:
            quadrant = "Sleeping Dogs"
        elif conv_uplift > 0.002:
            quadrant = "Persuadables"
        elif float(mu0_conv[0]) >= self.bundle["baseline_conv_median"]:
            quadrant = "Sure Things"
        else:
            quadrant = "Lost Causes"

        explanation = explain_single_customer(self.bundle["conv_dr"].effect_model, X_row)
        return {
            "pred_conv_uplift": round(conv_uplift, 6),
            "pred_spend_uplift": round(spend_uplift, 4),
            "pred_propensity": round(propensity, 6),
            "baseline_conv_prob": round(float(mu0_conv[0]), 6),
            "quadrant": quadrant,
            "recommended_action": "SEND_OFFER" if quadrant == "Persuadables" else "SUPPRESS",
            "shap_explanation": explanation,
        }
