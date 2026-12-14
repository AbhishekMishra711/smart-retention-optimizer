import numpy as np
import pandas as pd

from src.audit import run_experiment_audit
from src.evaluation import assign_quadrants, compute_qini_curve, uplift_at_k
from src.features import build_features
from src.models.uplift import DRLearner, HurdleSpendUplift, RLearner, TLearner, XLearner
from src.optimizer import optimize_campaign_allocation


def _synthetic_rct(n: int = 800, seed: int = 42):
    rng = np.random.default_rng(seed)
    df = pd.DataFrame(
        {
            "customer_id": np.arange(n),
            "recency": rng.integers(1, 13, size=n),
            "history_segment": rng.choice(
                ["1) $0 - $100", "2) $100 - $200", "3) $200 - $350"], size=n
            ),
            "history": rng.uniform(20, 400, size=n),
            "mens": rng.integers(0, 2, size=n),
            "womens": rng.integers(0, 2, size=n),
            "zip_code": rng.choice(["Urban", "Suburban", "Rural"], size=n),
            "newbie": rng.integers(0, 2, size=n),
            "channel": rng.choice(["Web", "Phone", "Multichannel"], size=n),
            "treatment": rng.integers(0, 2, size=n),
        }
    )
    true_tau = np.where(df["recency"] >= 6, 0.25, -0.05)
    base_prob = 0.15 + 0.0005 * df["history"]
    prob = np.clip(base_prob + df["treatment"] * true_tau, 0.01, 0.99)
    df["conversion"] = rng.binomial(1, prob)
    df["spend"] = df["conversion"] * rng.uniform(50, 150, size=n)
    return df, true_tau


def test_feature_builder_and_audit():
    df, _ = _synthetic_rct(400)
    X = build_features(df)
    assert len(X) == 400
    assert "spend_velocity" in X.columns
    assert not X.isna().any().any()

    audit = run_experiment_audit(df)
    assert audit["n_total"] == 400
    assert audit["max_abs_smd"] < 0.25


def test_qini_rewards_good_ordering():
    df, true_tau = _synthetic_rct(1000)
    y = df["conversion"].values
    t = df["treatment"].values

    good_qini = compute_qini_curve(y, t, true_tau)["qini_coefficient"]
    bad_qini = compute_qini_curve(y, t, -true_tau)["qini_coefficient"]
    assert good_qini > bad_qini
    assert uplift_at_k(y, t, true_tau, 0.3) > uplift_at_k(y, t, -true_tau, 0.3)


def test_uplift_learners_fit_and_predict():
    df, _ = _synthetic_rct(500)
    X = build_features(df)
    t = df["treatment"].values
    y = df["conversion"].values
    params = {"n_estimators": 20, "max_depth": 3, "random_state": 42, "verbosity": -1}

    for learner in [
        TLearner(params, "binary"),
        XLearner(params, "binary"),
        RLearner(params, "binary", n_folds=3),
        DRLearner(params, "binary", n_folds=3),
    ]:
        learner.fit(X, t, y)
        preds = learner.predict_uplift(X)
        assert preds.shape == (len(X),)
        assert np.isfinite(preds).all()


def test_budget_optimizer_enforces_cap_and_excludes_sleeping_dogs():
    df, _ = _synthetic_rct(100)
    df["pred_propensity"] = np.linspace(0.01, 0.5, 100)
    df["pred_conv_uplift"] = np.concatenate([np.full(20, -0.05), np.full(80, 0.08)])
    df["pred_spend_uplift"] = np.concatenate([np.full(20, -5.0), np.linspace(10.0, 40.0, 80)])

    res = optimize_campaign_allocation(
        df,
        monthly_budget=100.0,
        offer_cost=5.0,
        gross_margin=0.5,
        exclude_sleeping_dogs=True,
    )
    allocated = res["allocated_df"]
    selected = allocated[allocated["selected_for_campaign"]]

    assert len(selected) <= 20
    assert (selected["pred_conv_uplift"] >= 0).all()
    assert (selected["pred_spend_uplift"] >= 0).all()


def test_quadrant_assignment():
    mu0 = np.array([0.05, 0.01, 0.04, 0.02])
    tau = np.array([0.02, -0.01, 0.0, 0.0])
    quads = assign_quadrants(mu0, tau, tau_threshold=0.001, baseline_high=0.03)
    assert list(quads) == ["Persuadables", "Sleeping Dogs", "Sure Things", "Lost Causes"]


def test_hurdle_spend_uplift():
    df, _ = _synthetic_rct(400)
    X = build_features(df)
    t = df["treatment"].values
    y_conv = df["conversion"].values
    y_spend = df["spend"].values
    params = {"n_estimators": 20, "max_depth": 3, "random_state": 42, "verbosity": -1}

    conv_model = XLearner(params, "binary").fit(X, t, y_conv)
    spend_model = HurdleSpendUplift(params, conv_model).fit(X, y_conv, y_spend)
    preds = spend_model.predict_uplift(X)
    assert preds.shape == (len(X),)
    assert np.isfinite(preds).all()
