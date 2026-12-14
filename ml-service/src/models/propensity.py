import numpy as np
import pandas as pd
from sklearn.ensemble import HistGradientBoostingClassifier, HistGradientBoostingRegressor


class PropensityBaseline:
    def __init__(self, model_params: dict, outcome_type: str = "binary"):
        self.model_params = dict(model_params)
        self.outcome_type = outcome_type
        self.model = None

    def fit(self, X: pd.DataFrame, y: np.ndarray) -> "PropensityBaseline":
        if self.outcome_type == "binary":
            self.model = HistGradientBoostingClassifier(**self.model_params)
        else:
            self.model = HistGradientBoostingRegressor(**self.model_params)
        self.model.fit(X, y)
        return self

    def predict(self, X: pd.DataFrame) -> np.ndarray:
        if self.outcome_type == "binary":
            return self.model.predict_proba(X)[:, 1]
        return self.model.predict(X)
