import sqlite3, json, os
from datetime import datetime

DB_PATH = "data/keystroke_auth.db"

def _conn():
    os.makedirs("data", exist_ok=True)
    return sqlite3.connect(DB_PATH)

def init_db():
    con = _conn(); cur = con.cursor()
    cur.executescript("""
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT UNIQUE NOT NULL,
            created_at TEXT NOT NULL,
            n_samples INTEGER DEFAULT 0,
            model_path TEXT
        );
        CREATE TABLE IF NOT EXISTS samples (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            phrase_index INTEGER DEFAULT 0,
            events TEXT NOT NULL,
            features TEXT,
            created_at TEXT NOT NULL,
            FOREIGN KEY(user_id) REFERENCES users(id)
        );
        CREATE TABLE IF NOT EXISTS auth_log (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            accepted INTEGER NOT NULL,
            confidence REAL NOT NULL,
            score REAL NOT NULL,
            sensitivity REAL NOT NULL,
            created_at TEXT NOT NULL,
            FOREIGN KEY(user_id) REFERENCES users(id)
        );
    """)
    con.commit(); con.close()

def get_or_create_user(username: str) -> dict:
    con = _conn(); cur = con.cursor()
    cur.execute("SELECT id,username,created_at,n_samples,model_path FROM users WHERE username=?", (username,))
    row = cur.fetchone()
    if row:
        user = dict(zip(["id","username","created_at","n_samples","model_path"], row))
    else:
        now = datetime.utcnow().isoformat()
        cur.execute("INSERT INTO users(username,created_at,n_samples) VALUES(?,?,0)", (username,now))
        con.commit()
        user = {"id":cur.lastrowid,"username":username,"created_at":now,"n_samples":0,"model_path":None}
    con.close(); return user

def save_sample(user_id: int, phrase_index: int, events: list, features=None):
    con = _conn(); cur = con.cursor()
    feat_json = json.dumps(features.tolist()) if features is not None else None
    cur.execute(
        "INSERT INTO samples(user_id,phrase_index,events,features,created_at) VALUES(?,?,?,?,?)",
        (user_id, phrase_index, json.dumps(events), feat_json, datetime.utcnow().isoformat()),
    )
    cur.execute("UPDATE users SET n_samples=n_samples+1 WHERE id=?", (user_id,))
    con.commit(); con.close()

def get_sample_count(user_id: int) -> int:
    con = _conn(); cur = con.cursor()
    cur.execute("SELECT COUNT(*) FROM samples WHERE user_id=?", (user_id,))
    n = cur.fetchone()[0]; con.close(); return n

def get_user_samples(user_id: int) -> list:
    con = _conn(); cur = con.cursor()
    cur.execute("SELECT events,features FROM samples WHERE user_id=?", (user_id,))
    rows = cur.fetchall(); con.close()
    return [{"events":json.loads(r[0]),"features":json.loads(r[1]) if r[1] else None} for r in rows]

def update_user_model(user_id: int, model_path: str):
    con = _conn(); cur = con.cursor()
    cur.execute("UPDATE users SET model_path=? WHERE id=?", (model_path, user_id))
    con.commit(); con.close()

def save_auth_attempt(user_id: int, result: dict, sensitivity: float):
    con = _conn(); cur = con.cursor()
    cur.execute(
        "INSERT INTO auth_log(user_id,accepted,confidence,score,sensitivity,created_at) VALUES(?,?,?,?,?,?)",
        (user_id,1 if result["accepted"] else 0,result["confidence"],result["score"],sensitivity,datetime.utcnow().isoformat()),
    )
    con.commit(); con.close()

def get_auth_history(user_id: int, limit: int = 60) -> list:
    con = _conn(); cur = con.cursor()
    cur.execute(
        "SELECT accepted,confidence,score,sensitivity,created_at FROM auth_log WHERE user_id=? ORDER BY created_at DESC LIMIT ?",
        (user_id,limit),
    )
    rows = cur.fetchall(); con.close()
    return [{"accepted":bool(r[0]),"confidence":r[1],"score":r[2],"sensitivity":r[3],"timestamp":r[4]} for r in rows]

def reset_user(username: str):
    con = _conn(); cur = con.cursor()
    cur.execute("SELECT id FROM users WHERE username=?", (username,))
    row = cur.fetchone()
    if row:
        uid = row[0]
        cur.execute("DELETE FROM samples WHERE user_id=?", (uid,))
        cur.execute("DELETE FROM auth_log WHERE user_id=?", (uid,))
        cur.execute("UPDATE users SET n_samples=0,model_path=NULL WHERE id=?", (uid,))
    con.commit(); con.close()
