const http = require("http");
const fs = require("fs");
const path = require("path");
const os = require("os");

function loadEnvFile() {
  const envPath = path.join(ROOT, ".env");
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, "utf8");
  content.split(/\r?\n/).forEach((line) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) return;
    const eq = trimmed.indexOf("=");
    if (eq <= 0) return;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    if (key && !process.env[key]) process.env[key] = value;
  });
}

const PORT = Number(process.env.PORT || 8787);
const ROOT = process.env.XIAKE_ROOT ? path.resolve(process.env.XIAKE_ROOT) : __dirname;
loadEnvFile();
const OPENAI_API_KEY = process.env.OPENAI_API_KEY || "";
const OPENAI_BASE_URL = (process.env.OPENAI_BASE_URL || "https://api.deepseek.com/v1").replace(/\/+$/, "");
const OPENAI_MODEL = process.env.OPENAI_MODEL || "deepseek-chat";

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp"
};

function sendJson(res, status, payload) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type"
  });
  res.end(JSON.stringify(payload));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
      if (body.length > 2 * 1024 * 1024) {
        reject(new Error("Request body too large"));
        req.destroy();
      }
    });
    req.on("end", () => resolve(body));
    req.on("error", reject);
  });
}

function parseRecommendations(text) {
  const cleaned = String(text || "").replace(/```json|```/gi, "").trim();
  const match = cleaned.match(/\[[\s\S]*\]/);
  const parsed = JSON.parse(match ? match[0] : cleaned);
  return Array.isArray(parsed) ? parsed : [parsed];
}

function parseAIOutput(data) {
  const text = data.output_text ||
    (data.output || [])
      .filter((item) => item.type === "message")
      .flatMap((item) => item.content || [])
      .filter((content) => content.type === "output_text")
      .map((content) => content.text)
      .join("");
  return parseRecommendations(text);
}

function parseChatOutput(data) {
  const text = data.choices?.[0]?.message?.content || "";
  return parseRecommendations(text);
}

async function proxyAI(body) {
  if (!OPENAI_API_KEY) {
    const error = new Error("服务器未配置 OPENAI_API_KEY");
    error.status = 500;
    throw error;
  }

  const model = body.model || OPENAI_MODEL;
  const userPrompt = body.userPrompt || "请推荐 3 条适合当前季节和偏好的路线。";
  const instructions = body.instructions || "你是霞客徒步路线助手。";
  const parsed = body.parsed || {};
  const routes = Array.isArray(body.routes) ? body.routes : [];
  const input = `${userPrompt}\n\n当前用户筛选条件：${JSON.stringify(parsed)}\n\n路线库：\n${JSON.stringify(routes)}`;
  const useDeepSeek = /deepseek/i.test(OPENAI_BASE_URL) || /deepseek/i.test(model);
  const endpoint = useDeepSeek ? `${OPENAI_BASE_URL}/chat/completions` : `${OPENAI_BASE_URL}/responses`;
  const payload = useDeepSeek
    ? {
        model,
        messages: [
          { role: "system", content: instructions },
          { role: "user", content: input }
        ]
      }
    : { model, instructions, input };

  const upstream = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${OPENAI_API_KEY}`
    },
    body: JSON.stringify(payload)
  });

  if (!upstream.ok) {
    const text = await upstream.text();
    const error = new Error(`OpenAI API ${upstream.status}: ${text.slice(0, 300)}`);
    error.status = 502;
    throw error;
  }

  const data = await upstream.json();
  return useDeepSeek ? parseChatOutput(data) : parseAIOutput(data);
}

async function handleAPI(req, res, pathname) {
  if (pathname === "/api/ai/health" && req.method === "GET") {
    sendJson(res, 200, { ok: true, keyConfigured: Boolean(OPENAI_API_KEY) });
    return;
  }

  if (pathname === "/api/ai" && req.method === "POST") {
    try {
      const body = JSON.parse(await readBody(req) || "{}");
      const recommendations = await proxyAI(body);
      sendJson(res, 200, { recommendations });
    } catch (error) {
      sendJson(res, error.status || 500, { error: error.message });
    }
    return;
  }

  sendJson(res, 404, { error: "Not found" });
}

function serveStatic(req, res, pathname) {
  const requestPath = decodeURIComponent(pathname === "/" ? "/index.html" : pathname);
  const filePath = path.normalize(path.join(ROOT, requestPath));
  if (!filePath.startsWith(ROOT)) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }

  fs.readFile(filePath, (error, content) => {
    if (error) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Not found");
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
    res.end(content);
  });
}

const server = http.createServer((req, res) => {
  if (req.method === "OPTIONS") {
    res.writeHead(204, {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type"
    });
    res.end();
    return;
  }

  const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);
  if (url.pathname.startsWith("/api/ai")) {
    handleAPI(req, res, url.pathname);
    return;
  }
  serveStatic(req, res, url.pathname);
});

function getLanIPs() {
  const result = [];
  const interfaces = os.networkInterfaces();
  Object.values(interfaces).forEach((addresses) => {
    (addresses || []).forEach((item) => {
      if (item.family === "IPv4" && !item.internal) result.push(item.address);
    });
  });
  return result;
}

server.listen(PORT, "0.0.0.0", () => {
  console.log(`霞客 AI 徒步路线助手已启动：http://localhost:${PORT}`);
  console.log(`OpenAI Key 状态：${OPENAI_API_KEY ? "已配置" : "未配置，请设置 OPENAI_API_KEY"}`);
  const lanIPs = getLanIPs();
  if (lanIPs.length) {
    lanIPs.forEach((ip) => console.log(`同一 WiFi 下手机访问：http://${ip}:${PORT}`));
  }
});
