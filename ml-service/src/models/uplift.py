import numpy as np
import pandas as pd
from sklearn.base import clone
from sklearn.ensemble import HistGradientBoostingClassifier, HistGradientBoostingRegressor
from sklearn.model_selection import StratifiedKFold


def _make_outcome_estimator(model_params: dict, outcome_type: str):
    if outcome_type == "binary":
        return HistGradientBoostingClassifier(**model_params)
    return HistGradientBoostingRegressor(**model_params)


def _predict_outcome(model, X: pd.DataFrame, outcome_type: str) -> np.ndarray:
    if outcome_type == "binary":
        return model.predict_proba(X)[:, 1]
    return model.predict(X)


class TLearner:
    def __init__(self, model_params: dict, outcome_type: str = "binary"):
        self.model_params = dict(model_params)
        self.outcome_type = outcome_type
        self.model_t = None
        self.model_c = None

    def fit(self, X: pd.DataFrame, t: np.ndarray, y: np.ndarray) -> "TLearner":
        t_idx = np.flatnonzero(t == 1)
        c_idx = np.flatnonzero(t == 0)
        self.model_t = _make_outcome_estimator(self.model_params, self.outcome_type)
        self.model_c = _make_outcome_estimator(self.model_params, self.outcome_type)
        self.model_t.fit(X.iloc[t_idx], y[t_idx])
        self.model_c.fit(X.iloc[c_idx], y[c_idx])
        return self

    def predict_uplift(self, X: pd.DataFrame) -> np.ndarray:
        mu1 = _predict_outcome(self.model_t, X, self.outcome_type)
        mu0 = _predict_outcome(self.model_c, X, self.outcome_type)
        return mu1 - mu0

    def predict_potential_outcomes(self, X: pd.DataFrame) -> tuple[np.ndarray, np.ndarray]:
        mu1 = _predict_outcome(self.model_t, X, self.outcome_type)
        mu0 = _predict_outcome(self.model_c, X, self.outcome_type)
        return mu0, mu1


class XLearner:
    def __init__(self, model_params: dict, outcome_type: str = "binary"):
        self.model_params = dict(model_params)
        self.outcome_type = outcome_type
        self.mu0_model = None
        self.mu1_model = None
        self.tau0_model = None
        self.tau1_model = None
        self.propensity_model = None

    def fit(self, X: pd.DataFrame, t: np.ndarray, y: np.ndarray) -> "XLearner":
        t_idx = np.flatnonzero(t == 1)
        c_idx = np.flatnonzero(t == 0)
        self.mu0_model = _make_outcome_estimator(self.model_params, self.outcome_type)
        self.mu1_model = _make_outcome_estimator(self.model_params, self.outcome_type)
        self.mu0_model.fit(X.iloc[c_idx], y[c_idx])
        self.mu1_model.fit(X.iloc[t_idx], y[t_idx])

        d1 = y[t_idx] - _predict_outcome(self.mu0_model, X.iloc[t_idx], self.outcome_type)
        d0 = _predict_outcome(self.mu1_model, X.iloc[c_idx], self.outcome_type) - y[c_idx]

        self.tau1_model = HistGradientBoostingRegressor(**self.model_params)
        self.tau0_model = HistGradientBoostingRegressor(**self.model_params)
        self.tau1_model.fit(X.iloc[t_idx], d1)
        self.tau0_model.fit(X.iloc[c_idx], d0)

        self.propensity_model = HistGradientBoostingClassifier(**self.model_params)
        self.propensity_model.fit(X, t)
        return self

    def predict_uplift(self, X: pd.DataFrame) -> np.ndarray:
        e_hat = np.clip(self.propensity_model.predict_proba(X)[:, 1], 0.05, 0.95)
        tau1 = self.tau1_model.predict(X)
        tau0 = self.tau0_model.predict(X)
        return e_hat * tau0 + (1.0 - e_hat) * tau1


class RLearner:
    def __init__(self, model_params: dict, outcome_type: str = "binary", n_folds: int = 5):
        self.model_params = dict(model_params)
        self.outcome_type = outcome_type
        self.n_folds = n_folds
        self.effect_model = None

    def fit(self, X: pd.DataFrame, t: np.ndarray, y: np.ndarray) -> "RLearner":
        skf = StratifiedKFold(n_splits=self.n_folds, shuffle=True, random_state=42)
        m_hat = np.zeros(len(X), dtype=float)
        e_hat = np.zeros(len(X), dtype=float)

        for train_idx, val_idx in skf.split(X, t):
            m_model = _make_outcome_estimator(self.model_params, self.outcome_type)
            e_model = HistGradientBoostingClassifier(**self.model_params)
            m_model.fit(X.iloc[train_idx], y[train_idx])
            e_model.fit(X.iloc[train_idx], t[train_idx])
            m_hat[val_idx] = _predict_outcome(m_model, X.iloc[val_idx], self.outcome_type)
            e_hat[val_idx] = np.clip(e_model.predict_proba(X.iloc[val_idx])[:, 1], 0.05, 0.95)

        t_res = t - e_hat
        y_res = y - m_hat
        valid_idx = np.flatnonzero(np.abs(t_res) > 1e-4)
        pseudo_y = y_res[valid_idx] / t_res[valid_idx]
        weights = t_res[valid_idx] ** 2

        self.effect_model = HistGradientBoostingRegressor(**self.model_params)
        self.effect_model.fit(X.iloc[valid_idx], pseudo_y, sample_weight=weights)
        return self

    def predict_uplift(self, X: pd.DataFrame) -> np.ndarray:
        return self.effect_model.predict(X)


class DRLearner:
    def __init__(self, model_params: dict, outcome_type: str = "binary", n_folds: int = 5):
        self.model_params = dict(model_params)
        self.outcome_type = outcome_type
        self.n_folds = n_folds
        self.effect_model = None
        self.mu0_full = None
        self.mu1_full = None

    def fit(self, X: pd.DataFrame, t: np.ndarray, y: np.ndarray) -> "DRLearner":
        skf = StratifiedKFold(n_splits=self.n_folds, shuffle=True, random_state=42)
        mu0_oof = np.zeros(len(X), dtype=float)
        mu1_oof = np.zeros(len(X), dtype=float)
        e_oof = np.zeros(len(X), dtype=float)

        for train_idx, val_idx in skf.split(X, t):
            X_tr, t_tr, y_tr = X.iloc[train_idx], t[train_idx], y[train_idx]
            X_va = X.iloc[val_idx]
            t_idx_fold = np.flatnonzero(t_tr == 1)
            c_idx_fold = np.flatnonzero(t_tr == 0)

            m0 = _make_outcome_estimator(self.model_params, self.outcome_type)
            m1 = _make_outcome_estimator(self.model_params, self.outcome_type)
            e_mod = HistGradientBoostingClassifier(**self.model_params)

            m0.fit(X_tr.iloc[c_idx_fold], y_tr[c_idx_fold])
            m1.fit(X_tr.iloc[t_idx_fold], y_tr[t_idx_fold])
            e_mod.fit(X_tr, t_tr)

            mu0_oof[val_idx] = _predict_outcome(m0, X_va, self.outcome_type)
            mu1_oof[val_idx] = _predict_outcome(m1, X_va, self.outcome_type)
            e_oof[val_idx] = np.clip(e_mod.predict_proba(X_va)[:, 1], 0.05, 0.95)

        psi = (
            (mu1_oof - mu0_oof)
            + (t * (y - mu1_oof) / e_oof)
            - ((1.0 - t) * (y - mu0_oof) / (1.0 - e_oof))
        )

        self.effect_model = HistGradientBoostingRegressor(**self.model_params)
        self.effect_model.fit(X, psi)

        t_idx = np.flatnonzero(t == 1)
        c_idx = np.flatnonzero(t == 0)
        self.mu0_full = clone(_make_outcome_estimator(self.model_params, self.outcome_type))
        self.mu1_full = clone(_make_outcome_estimator(self.model_params, self.outcome_type))
        self.mu0_full.fit(X.iloc[c_idx], y[c_idx])
        self.mu1_full.fit(X.iloc[t_idx], y[t_idx])
        return self

    def predict_uplift(self, X: pd.DataFrame) -> np.ndarray:
        return self.effect_model.predict(X)

    def predict_potential_outcomes(self, X: pd.DataFrame) -> tuple[np.ndarray, np.ndarray]:
        mu0 = _predict_outcome(self.mu0_full, X, self.outcome_type)
        mu1 = _predict_outcome(self.mu1_full, X, self.outcome_type)
        return mu0, mu1


class HurdleSpendUplift:
    def __init__(self, model_params: dict, conv_uplift_model):
        self.model_params = dict(model_params)
        self.conv_uplift_model = conv_uplift_model
        self.basket_model = None
        self.global_avg_basket = 0.0

    def fit(self, X: pd.DataFrame, y_conv: np.ndarray, y_spend: np.ndarray) -> "HurdleSpendUplift":
        conv_idx = np.flatnonzero(y_conv == 1)
        self.global_avg_basket = float(np.mean(y_spend[conv_idx])) if len(conv_idx) > 0 else 0.0
        basket_params = dict(self.model_params)
        basket_params["max_depth"] = 3
        basket_params["max_iter"] = 80
        basket_params["min_samples_leaf"] = 30
        self.basket_model = HistGradientBoostingRegressor(**basket_params)
        if len(conv_idx) >= 30:
            self.basket_model.fit(X.iloc[conv_idx], y_spend[conv_idx])
        else:
            self.basket_model = None
        return self

    def predict_uplift(self, X: pd.DataFrame) -> np.ndarray:
        tau_conv = self.conv_uplift_model.predict_uplift(X)
        if self.basket_model is None:
            expected_basket = np.full(len(X), self.global_avg_basket)
        else:
            expected_basket = np.clip(self.basket_model.predict(X), 0.0, None)
        return tau_conv * expected_basket
