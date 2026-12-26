import http from "node:http";

const base = process.env.SIGNSAFE_TEST_URL || "http://127.0.0.1:3000";
const sinkPort = Number(process.env.SIGNSAFE_SINK_PORT || 3999);

async function request(path, options = {}) {
  const response = await fetch(`${base}${path}`, options);
  const text = await response.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = { raw: text };
  }
  return { response, json };
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

const sinkHits = [];
const sink = http.createServer((req, res) => {
  sinkHits.push(`${req.method} ${req.url}`);
  res.writeHead(500, { "Content-Type": "application/json" });
  res.end(JSON.stringify({ error: "sink should not be called" }));
});
await new Promise((resolve) => sink.listen(sinkPort, "127.0.0.1", resolve));

try {
  const oversized = "x".repeat(70_000);
  const audioOversize = await request("/api/audio", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text: oversized, language: "en-IN", persona: "calm-chief" }),
  });
  assert(
    audioOversize.response.status === 413,
    `audio oversized expected 413, got ${audioOversize.response.status}`,
  );

  const qaOversize = await request("/api/qa", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      question: "Which signature boxes can I skip?",
      analysis: { summary: "x".repeat(300_000) },
      language: "en-IN",
    }),
  });
  assert(
    qaOversize.response.status === 413,
    `qa oversized expected 413, got ${qaOversize.response.status}`,
  );

  const analyze = await request("/api/analyze", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-signsafe-passcode": "definitely-not-the-passcode",
    },
    body: JSON.stringify({ sample_id: "salary-kit", language: "en-IN" }),
  });
  assert(analyze.response.ok, `analyze failed: ${analyze.response.status}`);
  assert(
    analyze.json.mode === "demo",
    `unauthenticated analyze should stay in demo, got ${analyze.json.mode}`,
  );

  const audio = await request("/api/audio", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      sample_id: "salary-kit",
      language: "hi-IN",
      persona: "calm-chief",
      text: "Do not sign every box.",
    }),
  });
  assert(audio.response.ok, `audio failed: ${audio.response.status}`);
  assert(audio.json.mode === "demo", `unauthenticated audio should stay in demo, got ${audio.json.mode}`);
  assert(audio.json.fallback === "speechSynthesis", "demo audio should use browser speech");

  const qa = await request("/api/qa", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      document_id: analyze.json.document_id,
      question: "Which signature boxes can I skip?",
      language: "en-IN",
      analysis: analyze.json.analysis,
      excerpt: analyze.json.excerpt,
      sample_id: "salary-kit",
    }),
  });
  assert(qa.response.ok, `qa failed: ${qa.response.status}`);
  assert(qa.json.mode === "demo", `unauthenticated qa should stay in demo, got ${qa.json.mode}`);

  assert(
    sinkHits.length === 0,
    `unauthenticated requests must not call Sarvam, saw ${sinkHits.join(", ")}`,
  );

  let saw429 = false;
  for (let i = 0; i < 30; i += 1) {
    const burst = await request("/api/analyze", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-forwarded-for": "203.0.113.50",
      },
      body: JSON.stringify({ sample_id: "health-renewal", language: "en-IN" }),
    });
    if (burst.response.status === 429) {
      saw429 = true;
      assert(burst.response.headers.get("retry-after"), "429 responses must include Retry-After");
      break;
    }
  }
  assert(saw429, "expected a 429 after the per-IP demo burst");

  console.log("security checks passed");
} finally {
  sink.close();
}
