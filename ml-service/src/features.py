import numpy as np
import pandas as pd
from sklearn.model_selection import train_test_split

HISTORY_TIER_MAP = {
    "1) $0 - $100": 1,
    "2) $100 - $200": 2,
    "3) $200 - $350": 3,
    "4) $350 - $500": 4,
    "5) $500 - $750": 5,
    "6) $750 - $1,000": 6,
    "7) $1,000 +": 7,
}


def build_features(df: pd.DataFrame) -> pd.DataFrame:
    feat = pd.DataFrame(index=df.index)
    feat["recency"] = df["recency"].astype(float)
    feat["history"] = df["history"].astype(float)
    feat["log_history"] = np.log1p(feat["history"])
    feat["spend_velocity"] = feat["history"] / np.maximum(feat["recency"], 1.0)
    feat["mens"] = df["mens"].astype(int)
    feat["womens"] = df["womens"].astype(int)
    feat["dual_category"] = ((feat["mens"] == 1) & (feat["womens"] == 1)).astype(int)
    feat["newbie"] = df["newbie"].astype(int)
    feat["history_tier"] = df["history_segment"].map(HISTORY_TIER_MAP).fillna(1).astype(int)
    feat["lapsed_high_value"] = (
        (feat["recency"] >= 6) & (feat["history"] >= df["history"].median())
    ).astype(int)

    zip_norm = df["zip_code"].replace({"Surburban": "Suburban"})
    for z in ["Rural", "Suburban", "Urban"]:
        feat[f"zip_{z.lower()}"] = (zip_norm == z).astype(int)

    for ch in ["Phone", "Web", "Multichannel"]:
        feat[f"channel_{ch.lower()}"] = (df["channel"] == ch).astype(int)

    return feat


def split_experiment_data(
    df: pd.DataFrame,
    test_size: float = 0.25,
    random_state: int = 42,
    treatment_col: str = "treatment",
    target_col: str = "conversion",
) -> tuple[pd.DataFrame, pd.DataFrame]:
    stratify_key = df[treatment_col].astype(str) + "_" + df[target_col].astype(str)
    train_df, test_df = train_test_split(
        df,
        test_size=test_size,
        random_state=random_state,
        stratify=stratify_key,
    )
    return train_df.reset_index(drop=True), test_df.reset_index(drop=True)
