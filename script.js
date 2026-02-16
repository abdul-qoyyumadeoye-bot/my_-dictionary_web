const inputBox = document.getElementById("inputBox");
const outputBox = document.getElementById("outputBox");
const btn = document.getElementById("translateBtn");

// ---------- Dictionary loading (Option A: dictionary.json + fetch) ----------
let RAW_DICT = {};
let dict = new Map(); // normKey -> { keyOriginal, value }
let keys = [];        // normalized keys array

function norm(s) {
  return s.trim().toLowerCase().replace(/\s+/g, " ");
}

function initDictionary() {
  dict.clear();
  for (const [k, v] of Object.entries(RAW_DICT)) {
    dict.set(norm(k), { keyOriginal: k, value: String(v ?? "") });
  }
  keys = [...dict.keys()];
}

async function loadDictionary() {
  try {
    const res = await fetch("dictionary.json", { cache: "no-store" });
    if (!res.ok) throw new Error(`HTTP ${res.status} loading dictionary.json`);

    RAW_DICT = await res.json();
    initDictionary();

    outputBox.placeholder = "Results will appear here...";
    btn.disabled = false;

    console.log("Dictionary loaded:", Object.keys(RAW_DICT).length);
  } catch (err) {
    console.error(err);
    outputBox.value = "Failed to load dictionary.json.\n\nMake sure:\n- You ran python build_dictionary.py\n- dictionary.json is in the same folder as index.html\n- You are using Live Server (http://127.0.0.1:5500/)";
    btn.disabled = true;
  }
}

// ---------- Fuzzy matching ----------
function distance(a, b) {
  const dp = Array(b.length + 1).fill(null).map(() => Array(a.length + 1).fill(0));
  for (let i = 0; i <= b.length; i++) dp[i][0] = i;
  for (let j = 0; j <= a.length; j++) dp[0][j] = j;

  for (let i = 1; i <= b.length; i++) {
    for (let j = 1; j <= a.length; j++) {
      dp[i][j] = (b[i - 1] === a[j - 1])
        ? dp[i - 1][j - 1]
        : 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]);
    }
  }
  return dp[b.length][a.length];
}

function closestMatch(queryNorm) {
  if (keys.length === 0) return "";

  // 1) Prefer substring matches first (good for single-word queries)
  let bestContains = "";
  for (const k of keys) {
    if (k.includes(queryNorm) || queryNorm.includes(k)) {
      if (!bestContains || k.length < bestContains.length) bestContains = k;
    }
  }
  if (bestContains) return bestContains;

  // 2) Levenshtein fallback
  let bestKey = "";
  let bestDist = Infinity;

  for (const k of keys) {
    const d = distance(queryNorm, k);
    if (d < bestDist) {
      bestDist = d;
      bestKey = k;
    }
  }

  // Looser threshold so it actually suggests something useful
  const limit = Math.max(3, Math.floor(queryNorm.length * 0.6));
  return bestDist <= limit ? bestKey : "";
}

// ---------- Output typing animation ----------
async function typeIntoOutput(text) {
  outputBox.value = "";
  const speed = 5;
  for (let i = 0; i < text.length; i++) {
    outputBox.value += text[i];
    await new Promise(r => setTimeout(r, speed));
  }
}

// ---------- Click handler ----------
btn.addEventListener("click", async () => {
  btn.classList.remove("pulse");
  void btn.offsetWidth;
  btn.classList.add("pulse");

  const lines = inputBox.value
    .split(/\n+/)
    .map(s => s.trim())
    .filter(Boolean);

  if (lines.length === 0) return;

  const results = [];

  for (const line of lines) {
    const q = norm(line);

    // exact match (case-insensitive)
    if (dict.has(q)) {
      const hit = dict.get(q);
      results.push(`${hit.keyOriginal}:\n${hit.value}`);
      continue;
    }

    // closest match
    const bestKey = closestMatch(q);
    if (bestKey) {
      const hit = dict.get(bestKey);
      results.push(`Not found: "${line}"\nClosest match: ${hit.keyOriginal}\n${hit.value}`);
    } else {
      results.push(`Not found: "${line}"\nNo close match available.`);
    }
  }

  await typeIntoOutput(results.join("\n\n-------------------------\n\n"));
});

// Start loading dictionary when page loads
loadDictionary();
