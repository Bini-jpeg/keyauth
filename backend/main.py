"""KeyDNA backend — FastAPI"""
import os, sys
from pathlib import Path
from fastapi import FastAPI, HTTPException, Query
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List
import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
from feature_extractor import FeatureExtractor
from model import KeystrokeModel
from phrase_generator import get_phrase, get_auth_phrase
import database as db

app = FastAPI(title="KeyDNA")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])
db.init_db()
os.makedirs("data/models", exist_ok=True)
extractor = FeatureExtractor()
MIN_SAMPLES = 8


class KeyEvent(BaseModel):
    key: str; type: str; timestamp: float

class SamplePayload(BaseModel):
    username: str; phrase_index: int; events: List[KeyEvent]

class TrainPayload(BaseModel):
    username: str

class AuthPayload(BaseModel):
    username: str; events: List[KeyEvent]


@app.get("/api/phrase")
def api_enroll_phrase(n: int = 0):
    return get_phrase(n)

@app.get("/api/auth-phrase")
def api_auth_phrase():
    return get_auth_phrase()

@app.get("/api/user/{username}")
def api_user(username: str):
    user = db.get_or_create_user(username)
    trained = bool(user.get("model_path") and Path(user["model_path"]).exists())
    return {"username": username, "n_samples": user["n_samples"],
            "model_trained": trained, "min_samples": MIN_SAMPLES}

@app.post("/api/enroll/sample")
def api_sample(payload: SamplePayload):
    user = db.get_or_create_user(payload.username)
    events = [e.dict() for e in payload.events]
    if len(events) < 8:
        raise HTTPException(400, "Too few key events.")
    features = extractor.extract(events)
    db.save_sample(user["id"], payload.phrase_index, events, features)
    n = db.get_sample_count(user["id"])
    return {"n_samples": n, "min_samples": MIN_SAMPLES, "ready_to_train": n >= MIN_SAMPLES,
            "features": dict(zip(extractor.feature_names(), [round(float(v),2) for v in features]))}

@app.post("/api/enroll/train")
def api_train(payload: TrainPayload):
    user = db.get_or_create_user(payload.username)
    samples = db.get_user_samples(user["id"])
    if len(samples) < MIN_SAMPLES:
        raise HTTPException(400, f"Need {MIN_SAMPLES} samples, have {len(samples)}.")
    rows = []
    for s in samples:
        if s["features"]:
            rows.append(s["features"])
        else:
            rows.append(extractor.extract(s["events"]).tolist())
    X = np.array(rows)
    model = KeystrokeModel()
    model.train(X)
    path = f"data/models/{payload.username}.pkl"
    model.save(path)
    db.update_user_model(user["id"], path)
    return {"success": True, "n_samples": len(rows),
            "avg_train_score": round(float(np.mean(model.train_scores)), 3)}

@app.post("/api/authenticate")
def api_auth(payload: AuthPayload, sensitivity: float = Query(default=2.5, ge=1.0, le=5.0)):
    user = db.get_or_create_user(payload.username)
    model_path = user.get("model_path")
    if not model_path or not Path(model_path).exists():
        raise HTTPException(400, "User not enrolled.")
    events = [e.dict() for e in payload.events]
    features = extractor.extract(events)
    model = KeystrokeModel.load(model_path)
    result = model.predict(features, sensitivity=sensitivity)
    db.save_auth_attempt(user["id"], result, sensitivity)
    return result

@app.get("/api/history/{username}")
def api_history(username: str):
    user = db.get_or_create_user(username)
    return {"history": db.get_auth_history(user["id"])}

@app.delete("/api/user/{username}/reset")
def api_reset(username: str):
    db.reset_user(username)
    p = Path(f"data/models/{username}.pkl")
    if p.exists(): p.unlink()
    return {"ok": True}

# Serve frontend
frontend = Path(__file__).parent.parent / "frontend"
if frontend.exists():
    app.mount("/", StaticFiles(directory=str(frontend), html=True), name="static")

if __name__ == "__main__":
    import uvicorn
    print("\n  KeyDNA — http://localhost:8000\n")
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
