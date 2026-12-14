import numpy as np
import pandas as pd
from lightgbm import LGBMClassifier, LGBMRegressor


class PropensityBaseline:
    def __init__(self, lgbm_params: dict, outcome_type: str = "binary"):
        self.lgbm_params = dict(lgbm_params)
        self.outcome_type = outcome_type
        self.model = None

    def fit(self, X: pd.DataFrame, y: np.ndarray) -> "PropensityBaseline":
        if self.outcome_type == "binary":
            self.model = LGBMClassifier(**self.lgbm_params)
        else:
            self.model = LGBMRegressor(**self.lgbm_params)
        self.model.fit(X, y)
        return self

    def predict(self, X: pd.DataFrame) -> np.ndarray:
        if self.outcome_type == "binary":
            return self.model.predict_proba(X)[:, 1]
        return self.model.predict(X)
