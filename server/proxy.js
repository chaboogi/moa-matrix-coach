// 모아 AI 프록시 예시 (Node.js 18+)
// 실행: ANTHROPIC_API_KEY=sk-... node server/proxy.js
// 그다음 ai.js 의 endpoint 를 "http://localhost:8787/api/moa" 로, enabled 를 true 로 바꿉니다.
// 배포할 때는 ALLOW_ORIGIN 을 페이지 주소로 좁혀 주세요.
import http from "node:http";

const PORT = process.env.PORT || 8787;
const MODEL = process.env.MODEL || "claude-sonnet-5-5";
const ALLOW_ORIGIN = process.env.ALLOW_ORIGIN || "*";

http.createServer(async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", ALLOW_ORIGIN);
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") return res.end();
  if (req.method !== "POST" || req.url !== "/api/moa") { res.statusCode = 404; return res.end(); }

  let body = "";
  for await (const chunk of req) body += chunk;
  try {
    const { messages = [], images = [] } = JSON.parse(body);
    // 이미지가 있으면 마지막 user 메시지에 붙입니다.
    const msgs = messages.map(m => ({ role: m.role, content: m.content }));
    if (images.length) {
      const last = msgs.findLast(m => m.role === "user");
      last.content = [
        ...images.map(data => ({ type: "image", source: { type: "base64", media_type: "image/png", data } })),
        { type: "text", text: last.content },
      ];
    }
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "x-api-key": process.env.ANTHROPIC_API_KEY,
        "anthropic-version": "2023-06-01",
        "content-type": "application/json",
      },
      body: JSON.stringify({ model: MODEL, max_tokens: 1024, messages: msgs }),
    });
    const data = await r.json();
    if (!r.ok) { res.statusCode = r.status; return res.end(JSON.stringify(data)); }
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({ text: data.content.map(c => c.text || "").join("") }));
  } catch (e) {
    res.statusCode = 500;
    res.end(JSON.stringify({ error: String(e) }));
  }
}).listen(PORT, () => console.log(`모아 AI 프록시: http://localhost:${PORT}/api/moa`));
