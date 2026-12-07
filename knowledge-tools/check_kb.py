"""Check knowledge files: front matter keys, section word counts (80-300), file words (300-1200), TODOs."""
import re, sys, pathlib
KEYS = ["title", "doc_type", "category", "tags", "resources", "last_verified"]
RUNBOOK = ["Symptoms", "How to confirm", "Common causes", "Resolution", "Prevention", "How InfraMind helps"]
def words(t): return len(re.findall(r"\S+", t))
rows = []
for p in sorted(pathlib.Path(sys.argv[1]).rglob("*.md")):
    s = p.read_text()
    m = re.match(r"---\n(.*?)\n---\n(.*)", s, re.S)
    probs = []
    if not m: probs.append("no front matter"); fm, body = "", s
    else: fm, body = m.groups()
    keys = [l.split(":")[0] for l in fm.splitlines() if l.strip()]
    if keys != KEYS: probs.append(f"keys {keys}")
    secs = re.split(r"\n## ", "\n" + body)[1:]
    names = [x.split("\n", 1)[0].strip() for x in secs]
    if "doc_type: runbook" in fm and names != RUNBOOK: probs.append(f"sections {names}")
    for x in secs:
        n = words(x.split("\n", 1)[1] if "\n" in x else "")
        if not 80 <= n <= 300: probs.append(f"'{x.split(chr(10))[0]}'={n}w")
    total = words(body)
    if not 300 <= total <= 1200: probs.append(f"total={total}")
    todos = len(re.findall(r"TODO: confirm with team", s))
    rows.append((str(p), re.search(r"doc_type: (\w+)", fm).group(1) if fm else "?", total, todos, "; ".join(probs) or "ok"))
for r in rows: print(" | ".join(map(str, r)))
