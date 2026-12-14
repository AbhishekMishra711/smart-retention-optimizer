from pathlib import Path
import pandas as pd
import requests

REQUIRED_COLUMNS = {
    "recency",
    "history_segment",
    "history",
    "mens",
    "womens",
    "zip_code",
    "newbie",
    "channel",
    "segment",
    "visit",
    "conversion",
    "spend",
}


def download_hillstrom(url: str, raw_path: Path) -> Path:
    raw_path.parent.mkdir(parents=True, exist_ok=True)
    if raw_path.exists() and raw_path.stat().st_size > 0:
        return raw_path

    response = requests.get(url, timeout=60)
    response.raise_for_status()
    raw_path.write_bytes(response.content)
    return raw_path


def load_experiment_data(
    raw_path: Path,
    treatment_campaign: str = "Mens E-Mail",
    control_campaign: str = "No E-Mail",
    url: str | None = None,
) -> pd.DataFrame:
    if not raw_path.exists() and url:
        download_hillstrom(url, raw_path)

    df = pd.read_csv(raw_path)
    missing = REQUIRED_COLUMNS - set(df.columns)
    if missing:
        raise ValueError(f"Missing required columns: {sorted(missing)}")

    if treatment_campaign == "Any E-Mail":
        df = df.copy()
        df["treatment"] = (df["segment"] != control_campaign).astype(int)
    else:
        allowed = {treatment_campaign, control_campaign}
        df = df[df["segment"].isin(allowed)].copy()
        df["treatment"] = (df["segment"] == treatment_campaign).astype(int)

    df = df.reset_index(drop=True)
    df["customer_id"] = df.index.astype(int)
    return df
