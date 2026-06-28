"""
phrase_generator.py — 8 scientifically designed enrollment phrases.

Each phrase maximises coverage of a different class of keystroke pattern.
The system cycles through them so by sample 8 you've typed each once.
Authentication always uses phrase #0 for consistency.
"""

PHRASE_POOL = [
    {
        "text": "the other hand has entered the station",
        "targets": ["th","he","er","ha","nd","en","at","st"],
        "focus": "High-frequency digraphs (th/he/er)",
    },
    {
        "text": "six problems require both expert knowledge",
        "targets": ["pr","ob","re","qu","ui","bo","ex","kn","dg"],
        "focus": "Alternating-hand sequences",
    },
    {
        "text": "after serving under a grueling deadline",
        "targets": ["ft","er","ng","un","gr","ue","li","de"],
        "focus": "Same-finger bigrams — highest biometric variance",
    },
    {
        "text": "expect zero quirky people to explain it",
        "targets": ["ex","xp","ze","qu","ir","ky","pl","ai"],
        "focus": "Reach keys (q/x/z/p)",
    },
    {
        "text": "pressing all thirteen green switches tonight",
        "targets": ["pr","ss","ll","th","ir","ee","gr","sw","ch","gh"],
        "focus": "Double letters and consonant clusters",
    },
    {
        "text": "november wind moved above the broken valve",
        "targets": ["no","ov","ve","mb","wi","nd","mo","ab","br","lv"],
        "focus": "v/b/m/w row coverage",
    },
    {
        "text": "two hundred and fifty mission critical errors",
        "targets": ["tw","hu","nd","fi","ft","mi","ss","cr","rr","or"],
        "focus": "Rhythm under cognitive load",
    },
    {
        "text": "fixing the wrong query will just delete rows",
        "targets": ["fi","ix","wr","qu","ue","ju","de","el","ro","ws"],
        "focus": "Developer vocabulary patterns",
    },
]

AUTH_PHRASE_INDEX = 0   # always authenticate with phrase #0


def get_phrase(n: int) -> dict:
    entry = PHRASE_POOL[n % len(PHRASE_POOL)]
    return {**entry, "index": n % len(PHRASE_POOL), "pool_size": len(PHRASE_POOL)}


def get_auth_phrase() -> dict:
    """Consistent challenge phrase for authentication."""
    return get_phrase(AUTH_PHRASE_INDEX)
