import ast
import json
from pathlib import Path

FILES = [
  "house.py",
  "citizen.py",
  "money.py",
  "nhs.py",
  "dwp.py"
]


def extract_all_dicts_from_py(filename: str) -> list[dict]:
    """
    Extract all top-level dict literals assigned in a .py file, e.g.
        terms = { "a": "b" }
    Returns a list of dicts found.
    """
    src = Path(filename).read_text(encoding="utf-8")
    tree = ast.parse(src, filename=filename)

    found = []

    for node in tree.body:
        # name = { ... }
        if isinstance(node, ast.Assign) and isinstance(node.value, ast.Dict):
            d = ast.literal_eval(node.value)
            if isinstance(d, dict):
                found.append(d)

        # name: dict = { ... }
        if isinstance(node, ast.AnnAssign) and isinstance(node.value, ast.Dict):
            d = ast.literal_eval(node.value)
            if isinstance(d, dict):
                found.append(d)

    return found

def normalize_key(k) -> str:
    return str(k)

combined: dict[str, str] = {}
collisions: list[tuple[str, str, str]] = []

for file in FILES:
    dicts = extract_all_dicts_from_py(file)
    if not dicts:
        raise ValueError(
            f"No top-level dictionary literal found in {file}.\n"
            f"Make sure {file} contains something like:\n"
            f'  terms = {{"Example": "Definition"}}'
        )

    for d in dicts:
        for k, v in d.items():
            k = normalize_key(k)
            v = "" if v is None else str(v)

            if k in combined and combined[k] != v:
                collisions.append((k, combined[k], v))
            combined[k] = v

out_path = Path("dictionary.json")
with out_path.open("w", encoding="utf-8") as out:
    json.dump(combined, out, ensure_ascii=False, indent=2)

print(f"✅ Wrote {out_path} with {len(combined)} entries from {len(FILES)} files.")

if collisions:
    print(f"⚠️ {len(collisions)} key collisions (later files overwrote earlier ones). Showing first 10:")
    for k, old, new in collisions[:10]:
        print(f" - {k!r}\n   old: {old[:80]!r}\n   new: {new[:80]!r}\n")
