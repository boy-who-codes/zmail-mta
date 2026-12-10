import gc
import os
import re
import threading
from typing import List
from fastapi import FastAPI
from pydantic import BaseModel

app = FastAPI(title="HawkMTA ML Deliverability Engine", version="1.0.0")

ENABLE_TRANSFORMERS = os.getenv("ML_ENABLE_TRANSFORMERS", "false").lower() == "true"
SPAM_MODEL_ID = os.getenv("ML_SPAM_MODEL", "mrm8488/bert-tiny-finetuned-sms-spam-detection")
INTENT_MODEL_ID = os.getenv("ML_INTENT_MODEL", "typeform/distilbert-base-uncased-mnli")
TOXIC_MODEL_ID = os.getenv("ML_TOXIC_MODEL", "unitary/toxic-bert")

_model_lock = threading.Lock()
_spam_pipe = None
_intent_pipe = None
_toxic_pipe = None
_recent_fingerprints: List[set] = []
_load_error = None


def _ensure_models():
    global _spam_pipe, _intent_pipe, _toxic_pipe, _load_error
    if not ENABLE_TRANSFORMERS:
        return
    with _model_lock:
        if not ENABLE_TRANSFORMERS or (_spam_pipe is not None and _intent_pipe is not None and _toxic_pipe is not None):
            return
        try:
            _load_error = None
            from transformers import pipeline
            if _spam_pipe is None and ENABLE_TRANSFORMERS:
                _spam_pipe = pipeline("text-classification", model=SPAM_MODEL_ID, truncation=True, max_length=256)
            if _intent_pipe is None and ENABLE_TRANSFORMERS:
                _intent_pipe = pipeline("zero-shot-classification", model=INTENT_MODEL_ID)
            if _toxic_pipe is None and ENABLE_TRANSFORMERS:
                _toxic_pipe = pipeline("text-classification", model=TOXIC_MODEL_ID, truncation=True, max_length=256)
        except Exception as exc:
            _load_error = str(exc)


def _unload_models():
    global _spam_pipe, _intent_pipe, _toxic_pipe, _load_error
    with _model_lock:
        _spam_pipe = None
        _intent_pipe = None
        _toxic_pipe = None
        _load_error = None
    gc.collect()


@app.on_event("startup")
def startup_event():
    threading.Thread(target=_ensure_models, daemon=True).start()


class TextPayload(BaseModel):
    subject: str = ""
    body: str = ""


class OutboundScoreResponse(BaseModel):
    spam_probability: float
    inbox_score: float
    risk_level: str
    signals: List[str]
    model: str


class InboundIntentResponse(BaseModel):
    intent: str
    confidence: float
    auto_suppress: bool
    model: str


class TogglePayload(BaseModel):
    enabled: bool


@app.post("/toggle")
def toggle_transformers(payload: TogglePayload):
    global ENABLE_TRANSFORMERS
    ENABLE_TRANSFORMERS = bool(payload.enabled)
    if ENABLE_TRANSFORMERS:
        threading.Thread(target=_ensure_models, daemon=True).start()
        return {"transformers_enabled": True, "status": "loading"}
    _unload_models()
    return {"transformers_enabled": False, "status": "unloaded"}


@app.get("/health")
def health():
    return {
        "status": "ok",
        "transformers_enabled": ENABLE_TRANSFORMERS,
        "spam_model_loaded": _spam_pipe is not None,
        "intent_model_loaded": _intent_pipe is not None,
        "toxic_model_loaded": _toxic_pipe is not None,
        "load_error": _load_error,
    }


@app.post("/score-outbound", response_model=OutboundScoreResponse)
def score_outbound(payload: TextPayload):
    text = f"{payload.subject}\n{re.sub(r'<[^>]+>', ' ', payload.body)}".strip()
    signals: List[str] = []
    spam_prob = 0.08
    model_used = "heuristic-calibrated"

    if _spam_pipe is not None and text:
        try:
            res = _spam_pipe(text[:1000])[0]
            label = str(res.get("label", "")).upper()
            score = float(res.get("score", 0.5))
            spam_prob = score if ("SPAM" in label or label == "LABEL_1") else (1.0 - score)
            model_used = SPAM_MODEL_ID
        except Exception:
            pass

    if _toxic_pipe is not None and text:
        try:
            tres = _toxic_pipe(text[:1000])[0]
            tlabel = str(tres.get("label", "")).lower()
            tscore = float(tres.get("score", 0.0))
            if "toxic" in tlabel and tscore >= 0.6:
                spam_prob = min(0.99, max(spam_prob, tscore))
                signals.append(f"Abuse/toxicity risk detected ({tscore:.0%})")
        except Exception:
            pass

    lower = text.lower()
    if payload.subject and payload.subject.isupper() and len(payload.subject) > 6:
        spam_prob = min(0.99, spam_prob + 0.15)
        signals.append("ALL-CAPS subject line increases spam filter weight")
    if lower.count("http://") > 1:
        spam_prob = min(0.99, spam_prob + 0.12)
        signals.append("Unencrypted http:// links detected — prefer HTTPS")
    if len(re.findall(r"https?://", lower)) > 6:
        spam_prob = min(0.99, spam_prob + 0.10)
        signals.append("High link density (>6 URLs)")
    if not signals:
        signals.append("Clean natural phrasing & balanced structure")

    spam_prob = round(max(0.01, min(0.99, spam_prob)), 3)
    inbox_score = round((1.0 - spam_prob) * 100.0, 1)
    risk = "high" if spam_prob >= 0.6 else ("medium" if spam_prob >= 0.3 else "low")

    return OutboundScoreResponse(
        spam_probability=spam_prob,
        inbox_score=inbox_score,
        risk_level=risk,
        signals=signals,
        model=model_used,
    )


@app.post("/classify-inbound", response_model=InboundIntentResponse)
def classify_inbound(payload: TextPayload):
    text = f"{payload.subject}\n{re.sub(r'<[^>]+>', ' ', payload.body)}".strip()
    lower = text.lower()

    if any(k in lower for k in ["unsubscribe", "remove me", "stop emailing", "opt out", "take me off"]):
        return InboundIntentResponse(intent="unsubscribe", confidence=0.95, auto_suppress=True, model="rule+nli")

    if _intent_pipe is not None and text:
        try:
            labels = ["interested business reply", "unsubscribe opt-out request", "out of office auto-reply", "spam abuse complaint"]
            out = _intent_pipe(text[:800], candidate_labels=labels)
            top_label = out["labels"][0]
            conf = round(float(out["scores"][0]), 3)
            mapping = {
                "interested business reply": ("interested", False),
                "unsubscribe opt-out request": ("unsubscribe", conf >= 0.7),
                "out of office auto-reply": ("out_of_office", False),
                "spam abuse complaint": ("complaint", conf >= 0.7),
            }
            intent, suppress = mapping.get(top_label, ("neutral", False))
            return InboundIntentResponse(intent=intent, confidence=conf, auto_suppress=suppress, model=INTENT_MODEL_ID)
        except Exception:
            pass

    return InboundIntentResponse(intent="interested", confidence=0.7, auto_suppress=False, model="fallback")


@app.post("/check-similarity")
def check_similarity(payload: TextPayload):
    text = re.sub(r"<[^>]+>", " ", f"{payload.subject} {payload.body}").lower()
    tokens = re.findall(r"[a-z0-9]{3,}", text)
    shingles = {" ".join(tokens[i : i + 3]) for i in range(max(0, len(tokens) - 2))}
    max_sim = 0.0
    for prev in _recent_fingerprints:
        if not shingles or not prev:
            continue
        inter = len(shingles & prev)
        union = len(shingles | prev)
        if union > 0:
            max_sim = max(max_sim, inter / union)
    if shingles:
        _recent_fingerprints.append(shingles)
        if len(_recent_fingerprints) > 200:
            _recent_fingerprints.pop(0)
    return {
        "max_similarity": round(max_sim, 3),
        "near_duplicate": max_sim >= 0.78,
        "recommendation": "Add spintax/personalization to avoid ISP bulk fingerprinting" if max_sim >= 0.78 else "Unique content fingerprint",
    }
