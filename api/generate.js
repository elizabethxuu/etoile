// Server-side Anthropic proxy. API keys are used for one request and are never persisted or logged.
export default async function handler(req, res) {
  if (req.method === "GET") {
    return res.status(200).json({ serverConfigured: !!process.env.ANTHROPIC_API_KEY });
  }
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed." });

  const body = req.body || {};
  const apiKey = process.env.ANTHROPIC_API_KEY || body.apiKey;
  if (!apiKey) return res.status(401).json({ error: "Add your Claude API key in Studio, or configure ANTHROPIC_API_KEY in Vercel." });

  const payload = {
    model: String(body.model || "claude-sonnet-4-5"),
    max_tokens: Math.min(Math.max(Number(body.max_tokens) || 8000, 1), 12000),
    stream: true,
    system: String(body.system || ""),
    messages: Array.isArray(body.messages) ? body.messages : [],
  };
  if (!payload.messages.length) return res.status(400).json({ error: "A user message is required." });

  let upstream;
  try {
    upstream = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(180000),
    });
  } catch (error) {
    return res.status(502).json({ error: error.name === "TimeoutError" ? "Anthropic took too long to respond. Please try again." : "Could not reach Anthropic. Check your connection and try again." });
  }

  if (!upstream.ok) {
    let message = `Anthropic request failed (${upstream.status}).`;
    try { const data = await upstream.json(); message = data.error?.message || message; } catch {}
    return res.status(upstream.status).json({ error: message });
  }
  if (!upstream.body) return res.status(502).json({ error: "Anthropic returned an empty response stream." });

  res.statusCode = 200;
  res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  const reader = upstream.body.getReader();
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (res.destroyed) { await reader.cancel(); break; }
      res.write(Buffer.from(value));
    }
    if (!res.destroyed) res.end();
  } catch {
    if (!res.destroyed) res.end();
  }
}
