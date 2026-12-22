from __future__ import annotations

import io
import math
from collections import Counter
from typing import Any, Dict, List, Optional

from fastapi import FastAPI, File, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

app = FastAPI(
    title="SahooMart AI Microservice",
    version="1.0.0",
    description="Local open-source ML, NLP, Semantic Search, Trust Lens & Forecasting engine for SahooMart AI.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

STOP_WORDS = {
    "the", "and", "for", "with", "under", "into", "need", "want", "good",
    "best", "buy", "from", "that", "this", "are", "was", "were", "has", "have",
}


def tokenize(text: str) -> List[str]:
    clean = "".join(ch.lower() if ch.isalnum() else " " for ch in (text or ""))
    return [tok for tok in clean.split() if len(tok) > 1 and tok not in STOP_WORDS]


def compute_tfidf_scores(query: str, docs: List[DocumentItem]) -> List[Dict[str, Any]]:
    if not docs or not query.strip():
        return []

    q_tokens = tokenize(query)
    if not q_tokens:
        return []

    doc_tokens_list = [tokenize(d.text) for d in docs]
    n_docs = len(docs)

    # Compute document frequency for IDF weighting
    df: Counter[str] = Counter()
    for toks in doc_tokens_list:
        for tok in set(toks):
            df[tok] += 1

    def idf(term: str) -> float:
        return math.log((n_docs + 1) / (df.get(term, 0) + 1)) + 1.0

    q_tf = Counter(q_tokens)
    q_vec = {t: (c / len(q_tokens)) * idf(t) for t, c in q_tf.items()}
    q_norm = math.sqrt(sum(v * v for v in q_vec.values())) or 1.0

    results = []
    q_lower = query.lower().strip()
    for doc, d_tokens in zip(docs, doc_tokens_list):
        if not d_tokens:
            continue
        d_tf = Counter(d_tokens)
        d_vec = {t: (c / len(d_tokens)) * idf(t) for t, c in d_tf.items()}
        d_norm = math.sqrt(sum(v * v for v in d_vec.values())) or 1.0

        dot = sum(val * d_vec.get(term, 0.0) for term, val in q_vec.items())
        score = dot / (q_norm * d_norm)
        if q_lower in doc.text.lower():
            score = min(0.99, score + 0.35)
        if score > 0.03:
            results.append({"id": doc.id, "score": round(score, 4)})

    results.sort(key=lambda x: x["score"], reverse=True)
    return results


# -------- Schemas --------
class DocumentItem(BaseModel):
    id: str
    text: str


class SemanticSearchRequest(BaseModel):
    query: str
    documents: List[DocumentItem]
    limit: int = Field(default=12, ge=1, le=50)


class ReviewItem(BaseModel):
    rating: float
    title: str
    comment: str
    verifiedPurchase: bool = False


class TrustLensRequest(BaseModel):
    reviews: List[ReviewItem]


class ListingRequest(BaseModel):
    keywords: str
    category: Optional[str] = "electronics"
    brand: Optional[str] = "ArtisanCraft"
    language: Optional[str] = "en"


class ForecastRequest(BaseModel):
    history: List[float]
    horizon_days: int = Field(default=30, ge=1, le=90)


# -------- Routes --------
@app.get("/health")
def health():
    return {
        "status": "ok",
        "service": "sahoomart-ai-service",
        "engine": "fastapi-ml-tfidf-nlp",
        "python_compatible": "3.10+",
    }


@app.post("/search/semantic")
def semantic_search(payload: SemanticSearchRequest):
    ranked = compute_tfidf_scores(payload.query, payload.documents)[: payload.limit]
    return {
        "engine": "fastapi-tfidf-idf",
        "query": payload.query,
        "results": ranked,
    }


ASPECT_LEXICON = {
    "Quality": {
        "pos": ["solid", "premium", "sturdy", "durable", "excellent", "build", "soft", "comfortable", "great", "amazing"],
        "neg": ["cheap", "flimsy", "broken", "damaged", "poor", "bad", "thin", "scratch", "defect"],
    },
    "Value": {
        "pos": ["worth", "value", "affordable", "budget", "deal", "fair", "price", "money"],
        "neg": ["overpriced", "expensive", "costly", "not worth"],
    },
    "Delivery": {
        "pos": ["fast", "quick", "early", "packed", "safe", "intact", "on time", "prompt"],
        "neg": ["late", "delay", "slow", "torn", "missing", "damaged box"],
    },
    "Performance": {
        "pos": ["battery", "sound", "bass", "smooth", "bright", "sharp", "comfortable", "fit", "cooling", "powerful"],
        "neg": ["lag", "slow charging", "heating", "drain", "noise", "tight", "loose", "flicker"],
    },
}


@app.post("/reviews/trust-lens")
def trust_lens(payload: TrustLensRequest):
    reviews = payload.reviews
    if not reviews:
        return {
            "trustScore": 70,
            "verifiedCount": 0,
            "avgRating": 0.0,
            "summary": "No customer reviews yet.",
            "positiveThemes": [],
            "negativeThemes": [],
            "aspectScores": [{"aspect": k, "score": 70, "mentions": 0} for k in ASPECT_LEXICON],
            "moderationAlerts": [],
        }

    verified_count = sum(1 for r in reviews if r.verifiedPurchase)
    avg_rating = sum(r.rating for r in reviews) / len(reviews)
    pos_themes: List[str] = []
    neg_themes: List[str] = []
    aspect_scores = []

    for aspect, lex in ASPECT_LEXICON.items():
        pos_hits = 0.0
        neg_hits = 0.0
        for r in reviews:
            txt = f"{r.title} {r.comment}".lower()
            weight = 1.3 if r.verifiedPurchase else 1.0
            for w in lex["pos"]:
                if w in txt:
                    pos_hits += weight
                    label = f'{aspect}: praised for "{w}"'
                    if label not in pos_themes and len(pos_themes) < 6:
                        pos_themes.append(label)
            for w in lex["neg"]:
                if w in txt:
                    neg_hits += weight
                    label = f'{aspect}: reports of "{w}"'
                    if label not in neg_themes and len(neg_themes) < 5:
                        neg_themes.append(label)
        total = pos_hits + neg_hits
        score = int(round((avg_rating / 5.0) * 100)) if total == 0 else int(round((pos_hits / total) * 100))
        aspect_scores.append({"aspect": aspect, "score": max(25, min(99, score)), "mentions": int(round(total))})

    comment_counts = Counter(r.comment.strip().lower() for r in reviews)
    alerts = [
        f"Duplicate text detected ({cnt}x) — flagged for moderator check."
        for _, cnt in comment_counts.items()
        if cnt > 1
    ]

    verified_ratio = verified_count / len(reviews)
    trust_score = int(round(min(99, avg_rating * 14 + verified_ratio * 24 - len(alerts) * 4)))
    summary = (
        f"NLP analyzed {len(reviews)} reviews ({verified_count} verified, avg {avg_rating:.1f}★). "
        + (f"Highlights: {', '.join(pos_themes[:2])}. " if pos_themes else "")
        + (f"Watch-outs: {', '.join(neg_themes[:2])}." if neg_themes else "No recurring complaints detected.")
    )

    return {
        "trustScore": trust_score,
        "verifiedCount": verified_count,
        "verifiedRatio": int(round(verified_ratio * 100)),
        "avgRating": round(avg_rating, 2),
        "summary": summary,
        "positiveThemes": pos_themes,
        "negativeThemes": neg_themes,
        "aspectScores": aspect_scores,
        "moderationAlerts": alerts,
    }


@app.post("/seller/generate-listing")
def generate_listing(payload: ListingRequest):
    brand = (payload.brand or "ArtisanCraft").strip()
    kw = payload.keywords.strip()
    title_base = " ".join(w.capitalize() for w in kw.split())
    prefix = ""
    if payload.language == "hi":
        prefix = "[हिंदी ड्राफ्ट] "
    elif payload.language == "od":
        prefix = "[ଓଡ଼ିଆ ଡ्राଫ୍ଟ] "

    return {
        "disclaimer": "Generated draft — review and verify product specifications before publishing.",
        "title": f"{prefix}{brand} {title_base}"[:120],
        "alternativeTitles": [
            f"{brand} Pro {title_base} — Everyday Essential",
            f"{title_base} by {brand} | Verified Quality",
        ],
        "shortDescription": f"Discover {brand} {kw} — built for reliability, comfort, and value.",
        "description": (
            f"Upgrade your everyday experience with the **{brand} {title_base}**. "
            f"Thoughtfully curated for the {payload.category} category with strict quality inspection prior to dispatch."
        ),
        "highlights": [
            f"Genuine {brand} quality assurance",
            f"Optimized for {payload.category} durability and utility",
            "Eligible for 7-day easy returns & replacement",
            "Protective low-waste packaging",
        ],
        "seoKeywords": list(dict.fromkeys(tokenize(kw) + [brand.lower(), (payload.category or "").lower()]))[:8],
        "suggestedCategory": payload.category or "electronics",
    }


@app.post("/forecast/demand")
def forecast_demand(payload: ForecastRequest):
    history = payload.history or [2, 3, 4, 3, 5]
    avg = sum(history) / len(history)
    alpha = 0.4
    level = history[0]
    errors = []
    for val in history[1:]:
        errors.append(abs(val - level))
        level = alpha * val + (1 - alpha) * level
    mae = round(sum(errors) / len(errors), 2) if errors else 0.0
    forecast_total = int(round(max(level, avg) * (payload.horizon_days / 7.0) * 1.1))
    return {
        "engine": "exponential-smoothing-baseline",
        "forecastUnits": forecast_total,
        "horizonDays": payload.horizon_days,
        "mae": mae,
        "confidence": "high" if len(history) >= 8 else "baseline",
    }


@app.post("/visual/analyze")
async def analyze_visual(file: UploadFile = File(...)):
    content = await file.read()
    size_kb = round(len(content) / 1024, 1)
    dominant_hint = "neutral"
    try:
        from PIL import Image
        img = Image.open(io.BytesIO(content)).convert("RGB").resize((16, 16))
        pixels = list(img.getdata())
        r_avg = sum(p[0] for p in pixels) / len(pixels)
        g_avg = sum(p[1] for p in pixels) / len(pixels)
        b_avg = sum(p[2] for p in pixels) / len(pixels)
        if r_avg > g_avg and r_avg > b_avg:
            dominant_hint = "warm-red-terracotta"
        elif g_avg > r_avg and g_avg > b_avg:
            dominant_hint = "green-botanical"
        elif b_avg > r_avg and b_avg > g_avg:
            dominant_hint = "blue-cool-tech"
    except Exception:
        pass
    return {
        "filename": file.filename,
        "sizeKb": size_kb,
        "dominantColorCluster": dominant_hint,
        "note": "CLIP-ready visual embedding adapter; currently returning dominant color cluster.",
    }
