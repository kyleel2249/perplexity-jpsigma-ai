const cors = (env) => ({
  "Access-Control-Allow-Origin": env.ALLOWED_ORIGIN || "*",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
  "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
});
const json = (env, data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json", ...cors(env) } });

async function oaiCompat(url, key, model, messages, system) {
  const msgs = system ? [{ role: "system", content: system }, ...messages] : messages;
  const r = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
    body: JSON.stringify({ model, messages: msgs }),
  });
  const d = await r.json();
  if (!r.ok) throw new Error(d.error?.message || JSON.stringify(d));
  return { text: d.choices[0].message.content, citations: d.citations };
}
const PROVIDERS = {
  claude: async (env, messages, system) => {
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-api-key": env.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({ model: env.CLAUDE_MODEL, max_tokens: 2048, system, messages }),
    });
    const d = await r.json();
    if (!r.ok) throw new Error(d.error?.message || JSON.stringify(d));
    return { text: d.content.map((c) => c.text || "").join("") };
  },
  chatgpt: (env, m, s) => oaiCompat("https://api.openai.com/v1/chat/completions", env.OPENAI_API_KEY, env.OPENAI_MODEL, m, s),
  grok: (env, m, s) => oaiCompat("https://api.x.ai/v1/chat/completions", env.XAI_API_KEY, env.GROK_MODEL, m, s),
  perplexity: (env, m, s) => oaiCompat("https://api.perplexity.ai/chat/completions", env.PERPLEXITY_API_KEY, env.PERPLEXITY_MODEL, m, s),
  gemini: async (env, messages, system) => {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${env.GEMINI_MODEL}:generateContent`;
    const r = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY },
      body: JSON.stringify({
        systemInstruction: system ? { parts: [{ text: system }] } : undefined,
        contents: messages.map((m) => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content }] })),
      }),
    });
    const d = await r.json();
    if (!r.ok) throw new Error(d.error?.message || JSON.stringify(d));
    return { text: d.candidates?.[0]?.content?.parts?.map((p) => p.text).join("") || "" };
  },
};
async function ask(env, provider, messages, system) {
  const fn = PROVIDERS[provider];
  if (!fn) throw new Error("Unknown provider " + provider);
  const t = Date.now();
  try { return { provider, ...(await fn(env, messages, system)), ms: Date.now() - t }; }
  catch (e) { return { provider, error: e.message, ms: Date.now() - t }; }
}
export default {
  async fetch(req, env) {
    if (req.method === "OPTIONS") return new Response(null, { headers: cors(env) });
    if (env.APP_TOKEN && req.headers.get("Authorization") !== `Bearer ${env.APP_TOKEN}`)
      return json(env, { error: "Unauthorized" }, 401);
    const { pathname } = new URL(req.url);
    if (pathname === "/api/providers") return json(env, Object.keys(PROVIDERS));
    if (req.method !== "POST") return json(env, { error: "POST only" }, 405);
    const body = await req.json();
    const { messages = [], system, providers = [] } = body;
    if (pathname === "/api/chat") return json(env, await ask(env, body.provider, messages, system));
    if (pathname === "/api/multi") {
      const results = await Promise.all(providers.map((p) => ask(env, p, messages, system)));
      let synthesis = null;
      if (body.synthesizer) {
        const q = messages[messages.length - 1]?.content || "";
        const merged = results.map((r) => `### ${r.provider}\n${r.text || "ERROR: " + r.error}`).join("\n\n");
        synthesis = await ask(env, body.synthesizer, [{ role: "user", content: `Question:\n${q}\n\nAnswers from several AI agents:\n${merged}\n\nCompare them, resolve conflicts, and give one best final answer.` }], system);
      }
      return json(env, { results, synthesis });
    }
    return json(env, { error: "Not found" }, 404);
  },
};