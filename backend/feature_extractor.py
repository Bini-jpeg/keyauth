"""
feature_extractor.py
--------------------
Extracts 6 highly stable, phrase-agnostic features from keystroke events.

Why only 6? With 8-15 training samples you need FEWER features, not more.
High-dimensional models (20 features, 8 samples) massively overfit.

The 6 chosen features are all relative/ratio-based where possible,
making them stable regardless of which specific phrase was typed.

Features:
  [0] mean_dwell_ms    - avg time each key is held
  [1] cv_dwell         - coefficient of variation of dwell (std/mean) — shape, not scale
  [2] mean_flight_ms   - avg time between consecutive key releases/presses
  [3] cv_flight        - CV of flight times — rhythm consistency
  [4] flight_dwell_r   - flight/dwell ratio — personal pacing signature
  [5] wpm              - typing speed (words per minute)
"""

import numpy as np
from typing import List, Dict

N_FEATURES = 6


class FeatureExtractor:
    N_FEATURES = N_FEATURES

    def extract(self, events: List[Dict]) -> np.ndarray:
        if len(events) < 8:
            return np.zeros(N_FEATURES)

        down: Dict[str, float] = {}
        dwell_list: List[float] = []
        flight_list: List[float] = []
        last_up = None
        chars = 0
        backspaces = 0

        for e in events:
            key, ts, etype = e["key"], float(e["timestamp"]), e["type"]
            if etype == "down":
                down[key] = ts
                if key == "Backspace":
                    backspaces += 1
                else:
                    chars += 1
                if last_up is not None:
                    flight_list.append(max(0.0, ts - last_up))
            elif etype == "up" and key in down:
                dwell_list.append(max(0.0, ts - down[key]))
                last_up = ts

        if len(dwell_list) < 3:
            return np.zeros(N_FEATURES)

        dwells  = np.array(dwell_list,  dtype=np.float64)
        flights = np.array(flight_list, dtype=np.float64) if flight_list else np.array([0.0])

        mean_d = float(np.mean(dwells))
        mean_f = float(np.mean(flights))
        cv_d   = float(np.std(dwells)  / max(mean_d, 1e-9))
        cv_f   = float(np.std(flights) / max(mean_f, 1e-9))
        fd_r   = mean_f / max(mean_d, 1e-9)

        total_ms = events[-1]["timestamp"] - events[0]["timestamp"]
        wpm = (chars / 5.0) / (total_ms / 60_000.0) if total_ms > 0 else 0.0

        return np.array([mean_d, cv_d, mean_f, cv_f, fd_r, wpm], dtype=np.float64)

    def feature_names(self):
        return ["mean_dwell_ms", "cv_dwell", "mean_flight_ms", "cv_flight", "flight_dwell_ratio", "wpm"]
