import io
import os
import re
import sys
from pathlib import Path

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field

BASE_DIR = Path(__file__).resolve().parent.parent
if str(BASE_DIR) not in sys.path:
    sys.path.insert(0, str(BASE_DIR))

from src.service import RetentionOptimizerService

app = FastAPI(title="Retention Uplift ML Engine", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

artifacts_env = os.getenv("ARTIFACTS_DIR", "artifacts")
artifacts_path = Path(artifacts_env)
if not artifacts_path.is_absolute():
    artifacts_path = BASE_DIR / artifacts_path

def _load_or_train_service() -> RetentionOptimizerService:
    if (artifacts_path / "models.joblib").exists():
        try:
            return RetentionOptimizerService(artifacts_path)
        except Exception:
            pass
    from run_pipeline import run as run_training_pipeline

    run_training_pipeline(BASE_DIR / "configs" / "config.yaml")
    return RetentionOptimizerService(artifacts_path)

service = _load_or_train_service()


class SimulateRequest(BaseModel):
    monthly_budget: float = Field(default=500.0, gt=0)
    offer_cost: float = Field(default=0.25, gt=0)
    gross_margin: float = Field(default=0.45, gt=0, le=1.0)
    exclude_sleeping_dogs: bool = True
    limit: int = Field(default=50, ge=1, le=500)


class CustomerPayload(BaseModel):
    recency: float = Field(default=6, ge=0, le=60)
    history: float = Field(default=240.0, ge=0)
    history_segment: str = "3) $200 - $350"
    mens: int = Field(default=1, ge=0, le=1)
    womens: int = Field(default=0, ge=0, le=1)
    zip_code: str = "Urban"
    newbie: int = Field(default=0, ge=0, le=1)
    channel: str = "Web"


class ChatRequest(BaseModel):
    message: str = Field(min_length=1)


def _infer_history_segment(history: float) -> str:
    if history < 100:
        return "1) $0 - $100"
    if history < 200:
        return "2) $100 - $200"
    if history < 350:
        return "3) $200 - $350"
    if history < 500:
        return "4) $350 - $500"
    if history < 750:
        return "5) $500 - $750"
    if history < 1000:
        return "6) $750 - $1,000"
    return "7) $1,000 +"


def _run_grounded_copilot(message: str) -> dict:
    text = message.lower().strip()
    overview = service.get_overview()

    cust_match = re.search(r"(?:customer|id|#)\s*(\d+)", text)
    if cust_match and ("inspect" in text or "why" in text or "explain" in text or "customer" in text):
        cid = int(cust_match.group(1))
        try:
            res = service.inspect_customer(cid)
            c = res["customer"]
            top = res["shap_explanation"]["top_drivers"][:3]
            drivers_txt = ", ".join(
                f"{d['feature']} ({d['shap_impact']:+.4f})" for d in top
            )
            reply = (
                f"Customer #{cid} belongs to **{res['customer']['quadrant']}**. "
                f"Recommended action: **{res['recommended_action']}**.\n\n"
                f"- Recency: {c['recency']} months | Past Spend: ${c['history']:.2f} | Channel: {c['channel']}\n"
                f"- Conversion Uplift: {c['pred_conv_uplift']:+.4f} | Spend Uplift: ${c['pred_spend_uplift']:+.2f}\n"
                f"- Top SHAP drivers: {drivers_txt}"
            )
            return {
                "reply": reply,
                "tool_used": "inspect_customer",
                "structured_data": res,
            }
        except KeyError:
            return {
                "reply": f"Customer #{cid} was not found in the scored test cohort (valid IDs come from the held-out test set).",
                "tool_used": "inspect_customer",
                "structured_data": None,
            }

    if any(k in text for k in ["score", "predict", "new customer", "recency"]):
        rec_m = re.search(r"recency\s*[:=]?\s*(\d+(?:\.\d+)?)", text)
        hist_m = re.search(r"(?:history|spend)\s*[:=]?\s*\$?(\d+(?:\.\d+)?)", text)
        if rec_m or hist_m:
            recency = float(rec_m.group(1)) if rec_m else 6.0
            history = float(hist_m.group(1)) if hist_m else 250.0
            zip_code = "Rural" if "rural" in text else ("Suburban" if "suburb" in text else "Urban")
            channel = (
                "Multichannel"
                if "multi" in text
                else ("Phone" if "phone" in text else "Web")
            )
            payload = {
                "recency": recency,
                "history": history,
                "history_segment": _infer_history_segment(history),
                "mens": 0 if "women" in text and "men" not in text else 1,
                "womens": 1 if "women" in text else 0,
                "zip_code": zip_code,
                "newbie": 1 if "newbie" in text or "new " in text else 0,
                "channel": channel,
            }
            pred = service.score_customer_payload(payload)
            top = pred["shap_explanation"]["top_drivers"][:3]
            drivers_txt = ", ".join(
                f"{d['feature']} ({d['shap_impact']:+.4f})" for d in top
            )
            reply = (
                f"Live scoring complete for profile (Recency={recency}m, History=${history:.0f}, {zip_code}, {channel}):\n\n"
                f"- Quadrant: **{pred['quadrant']}** -> Action: **{pred['recommended_action']}**\n"
                f"- Predicted Conversion Uplift: **{pred['pred_conv_uplift']:+.4f}**\n"
                f"- Predicted Spend Uplift: **${pred['pred_spend_uplift']:+.2f}**\n"
                f"- Top SHAP Drivers: {drivers_txt}"
            )
            return {
                "reply": reply,
                "tool_used": "score_customer_payload",
                "structured_data": pred,
            }

    if any(k in text for k in ["budget", "simulate", "roi", "profit", "cost", "margin", "$"]):
        b_match = re.search(r"budget\s*(?:is|of|=|:)?\s*\$?(\d+(?:\.\d+)?)", text)
        c_match = re.search(r"(?:offer|cost)\s*(?:is|of|=|:)?\s*\$?(\d+(?:\.\d+)?)", text)
        m_match = re.search(r"margin\s*(?:is|of|=|:)?\s*(\d+(?:\.\d+)?)\s*%?", text)

        budget = float(b_match.group(1)) if b_match else overview["optimization_parameters"]["monthly_budget"]
        cost = float(c_match.group(1)) if c_match else overview["optimization_parameters"]["offer_cost"]
        raw_margin = float(m_match.group(1)) if m_match else overview["optimization_parameters"]["gross_margin"]
        margin = raw_margin / 100.0 if raw_margin > 1.0 else raw_margin

        sim = service.simulate_budget(budget, cost, margin, exclude_sleeping_dogs=True, limit=5)
        up = sim["policies"]["uplift_optimizer"]
        pr = sim["policies"]["propensity_baseline"]
        reply = (
            f"Simulated campaign with **${budget:.2f} budget**, **${cost:.2f}/contact**, and **{margin*100:.0f}% gross margin**:\n\n"
            f"- **Uplift Optimizer:** Target **{up['n_targeted']}** customers -> Net Profit **${up['net_profit']:+.2f}** (**{up['roi_pct']:+.2f}% ROI**)\n"
            f"- **Propensity Baseline:** Target **{pr['n_targeted']}** customers -> Net Profit **${pr['net_profit']:+.2f}** (**{pr['roi_pct']:+.2f}% ROI**)\n"
            f"- Net gain over Propensity targeting: **${up['net_profit'] - pr['net_profit']:+.2f}**"
        )
        return {
            "reply": reply,
            "tool_used": "simulate_budget",
            "structured_data": sim,
        }

    if any(k in text for k in ["driver", "shap", "feature", "why", "persuad"]):
        top_drivers = overview["shap_drivers"][:5]
        lines = "\n".join(
            f"- `{d['feature']}` (|SHAP|={d['mean_abs_shap']:.5f}, direction={d['mean_signed_shap']:+.5f})"
            for d in top_drivers
        )
        reply = (
            "Top drivers explaining why customers respond to retention campaigns:\n\n"
            f"{lines}\n\n"
            "High past spend (`history`) with moderate-to-high recency signals lapsed high-value users who convert when nudged, whereas high `spend_velocity` users often buy organically."
        )
        return {
            "reply": reply,
            "tool_used": "shap_drivers",
            "structured_data": top_drivers,
        }

    best_conv = overview["conversion_leaderboard"][0]
    best_spend = overview["spend_leaderboard"][0]
    up = overview["policy_comparison"]["uplift_optimizer"]
    all_p = overview["policy_comparison"]["send_to_everyone"]
    audit = overview["experiment_audit"]
    reply = (
        f"**Retention Engine Summary ({audit['n_total']:,} RCT customers, SRM p={audit['srm_p_value']}):**\n\n"
        f"- Best Conversion Model: **{best_conv['model']}** (Qini={best_conv['qini_coefficient']}, Uplift@20%={best_conv['uplift_at_20pct']:+.4f})\n"
        f"- Best Spend Model: **{best_spend['model']}** (Qini={best_spend['qini_coefficient']})\n"
        f"- At default budget ($500), Uplift Optimizer generates **${up['net_profit']:+.2f} net profit ({up['roi_pct']:+.2f}% ROI)** vs **${all_p['net_profit']:+.2f}** sending to everyone.\n\n"
        "Try asking:\n"
        "- *\"Simulate budget $800 with offer cost $0.30 and margin 50%\"*\n"
        "- *\"Inspect customer 42\"*\n"
        "- *\"Score customer recency 9 history 420 urban web\"*\n"
        "- *\"What are the top SHAP drivers?\"*"
    )
    return {
        "reply": reply,
        "tool_used": "get_overview",
        "structured_data": overview["policy_comparison"],
    }


@app.get("/")
def root():
    return {
        "status": "ok",
        "service": "Retention Uplift ML Engine",
        "health": "/health",
        "docs": "/docs",
    }


@app.get("/health")
def health():
    return {"status": "ok", "models_loaded": True}


@app.get("/api/overview")
def get_overview():
    return service.get_overview()


@app.post("/api/simulate")
def simulate_budget(req: SimulateRequest):
    return service.simulate_budget(
        monthly_budget=req.monthly_budget,
        offer_cost=req.offer_cost,
        gross_margin=req.gross_margin,
        exclude_sleeping_dogs=req.exclude_sleeping_dogs,
        limit=req.limit,
    )


@app.get("/api/customers")
def list_customers(
    quadrant: str = Query(default="All"),
    selected_only: bool = Query(default=False),
    limit: int = Query(default=50, ge=1, le=200),
):
    return {"customers": service.list_customers(quadrant=quadrant, selected_only=selected_only, limit=limit)}


@app.get("/api/customers/{customer_id}")
def inspect_customer(customer_id: int):
    try:
        return service.inspect_customer(customer_id)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@app.post("/api/predict")
def predict_customer(payload: CustomerPayload):
    return service.score_customer_payload(payload.model_dump())


@app.post("/api/export-targets")
def export_targets(req: SimulateRequest):
    from src.optimizer import optimize_campaign_allocation

    sim = optimize_campaign_allocation(
        service.scored_df,
        monthly_budget=req.monthly_budget,
        offer_cost=req.offer_cost,
        gross_margin=req.gross_margin,
        exclude_sleeping_dogs=req.exclude_sleeping_dogs,
    )
    allocated = sim["allocated_df"]
    targets = allocated[allocated["selected_for_campaign"]].sort_values(
        "expected_net_profit", ascending=False
    )
    buf = io.StringIO()
    targets.to_csv(buf, index=False)
    buf.seek(0)
    return StreamingResponse(
        iter([buf.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=campaign_target_list.csv"},
    )


@app.post("/api/chat")
def chat_copilot(req: ChatRequest):
    result = _run_grounded_copilot(req.message)
    api_key = os.getenv("OPENAI_API_KEY")
    if api_key and result.get("structured_data") is not None:
        try:
            import requests

            llm_resp = requests.post(
                "https://api.openai.com/v1/chat/completions",
                headers={"Authorization": f"Bearer {api_key}"},
                json={
                    "model": "gpt-4o-mini",
                    "messages": [
                        {
                            "role": "system",
                            "content": "You are a concise Data Science Retention Copilot. Explain the exact ML output clearly without inventing numbers.",
                        },
                        {
                            "role": "user",
                            "content": f"User question: {req.message}\n\nVerified ML output summary:\n{result['reply']}",
                        },
                    ],
                    "temperature": 0.2,
                },
                timeout=15,
            )
            if llm_resp.ok:
                result["reply"] = llm_resp.json()["choices"][0]["message"]["content"]
        except Exception:
            pass
    return result
