"""
model.py — Keystroke authentication model.

Uses per-feature Median Absolute Deviation (MAD) z-score.

Why NOT One-Class SVM:
  OC-SVM with nu=0.1 and 8 training samples memorises the training data.
  Every new sample (even the legitimate user) falls outside the boundary.
  Tested empirically: 0/20 acceptance rate for the enrolled user.

Why MAD z-score works:
  - Robust to outlier samples (uses median, not mean)
  - Works correctly with as few as 5 samples
  - Interpretable: you can see exactly which feature caused rejection
  - No hyperparameter tuning needed except the sensitivity threshold

Decision rule:
  score = mean(|z_i|) across all features, where z_i = (x_i - median_i) / (1.4826 * MAD_i)
  accept if score < sensitivity_threshold  (default 2.5 sigma)

The 1.4826 factor makes MAD consistent with std for Gaussian distributions.
"""

import pickle
import numpy as np
from typing import List


FEATURE_NAMES = ["mean_dwell_ms", "cv_dwell", "mean_flight_ms", "cv_flight", "flight_dwell_ratio", "wpm"]


class KeystrokeModel:
    def __init__(self):
        self.trained    = False
        self.medians    = None   # per-feature median across training samples
        self.mads       = None   # per-feature MAD
        self.n_samples  = 0
        self.train_scores: List[float] = []

    # ── Training ──────────────────────────────────────────────────────────
    def train(self, X: np.ndarray):
        """X: (n_samples, n_features)"""
        self.n_samples = len(X)
        self.medians = np.median(X, axis=0)
        self.mads    = np.median(np.abs(X - self.medians), axis=0)
        # Floor MAD at 10% of median to avoid division by zero on very stable features
        self.mads = np.maximum(self.mads, np.abs(self.medians) * 0.10 + 1e-9)
        self.trained = True
        # Store training scores for calibration display
        self.train_scores = [float(self._raw_score(x)) for x in X]

    # ── Prediction ────────────────────────────────────────────────────────
    def _raw_score(self, x: np.ndarray) -> float:
        """Lower = more similar to enrolled user."""
        z = np.abs((x - self.medians) / (1.4826 * self.mads))
        return float(np.mean(z))

    def _per_feature_z(self, x: np.ndarray) -> List[float]:
        z = np.abs((x - self.medians) / (1.4826 * self.mads))
        return [round(float(v), 2) for v in z]

    def predict(self, x: np.ndarray, sensitivity: float = 2.5) -> dict:
        """
        sensitivity: acceptance threshold in sigma units.
          Lower  (e.g. 1.5) = strict,  higher FAR, lower FRR
          Higher (e.g. 3.5) = lenient, lower FAR,  higher FRR
          Default 2.5 works well for most users.
        """
        if not self.trained:
            raise ValueError("Model is not trained.")

        raw   = self._raw_score(x)
        per_f = self._per_feature_z(x)

        # Confidence: 100 = perfect match, 0 = extreme outlier
        # Map score 0→sensitivity to 100→50, score sensitivity→2*sensitivity to 50→0
        conf = float(np.clip(100 - (raw / max(sensitivity, 0.1)) * 50, 0, 100))

        accepted = raw < sensitivity

        return {
            "accepted":       accepted,
            "confidence":     round(conf, 1),
            "score":          round(raw, 3),
            "threshold":      round(sensitivity, 2),
            "per_feature_z":  dict(zip(FEATURE_NAMES, per_f)),
            "train_score_avg": round(float(np.mean(self.train_scores)), 3) if self.train_scores else 0.0,
        }

    # ── Persistence ───────────────────────────────────────────────────────
    def save(self, path: str):
        with open(path, "wb") as f:
            pickle.dump(self, f)

    @classmethod
    def load(cls, path: str) -> "KeystrokeModel":
        with open(path, "rb") as f:
            return pickle.load(f)
