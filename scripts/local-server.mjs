/**
 * Lightweight zero-dependency local full-stack dev server for NoteQuiz.
 * Serves public/ and proxies /.netlify/functions/* directly to the real
 * Netlify Function handlers, loading environment variables from .env.
 *
 * Usage: npm start
 */

import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "..");
const PUBLIC_DIR = path.join(ROOT_DIR, "public");
const ENV_PATH = path.join(ROOT_DIR, ".env");

// Load .env into process.env (without overwriting already-set env vars)
function loadEnvFile() {
  if (!fs.existsSync(ENV_PATH)) {
    console.warn("[warn] .env file not found. Copy .env.example to .env to enable live Gemini AI.");
    return;
  }
  const lines = fs.readFileSync(ENV_PATH, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    let val = trimmed.slice(eqIdx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

loadEnvFile();

const { handler: generateQuizHandler } = await import("../netlify/functions/generate-quiz.mjs");
const { handler: verifyKeyHandler } = await import("../netlify/functions/verify-key.mjs");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2"
};

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on("data", (chunk) => chunks.push(chunk));
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

async function handleFunction(handler, req, res) {
  const body = await readBody(req);
  const event = {
    httpMethod: req.method || "GET",
    headers: req.headers,
    body
  };
  const result = await handler(event);
  res.writeHead(result.statusCode || 200, result.headers || { "Content-Type": "application/json" });
  res.end(result.body || "");
}

const PORT = Number(process.env.PORT) || 8888;
const HOST = "127.0.0.1";

const server = http.createServer(async (req, res) => {
  try {
    const urlPath = (req.url || "/").split("?")[0];

    if (urlPath === "/.netlify/functions/generate-quiz") {
      await handleFunction(generateQuizHandler, req, res);
      return;
    }
    if (urlPath === "/.netlify/functions/verify-key") {
      await handleFunction(verifyKeyHandler, req, res);
      return;
    }

    let filePath = path.join(PUBLIC_DIR, urlPath === "/" ? "index.html" : urlPath);
    if (!filePath.startsWith(PUBLIC_DIR) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      filePath = path.join(PUBLIC_DIR, "index.html");
    }

    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, { "Content-Type": MIME_TYPES[ext] || "application/octet-stream" });
    fs.createReadStream(filePath).pipe(res);
  } catch (err) {
    console.error("[local-server] Error:", err);
    res.writeHead(500, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: "Internal local server error." }));
  }
});

server.listen(PORT, HOST, () => {
  console.log(`\nNoteQuiz full-stack dev server running at http://${HOST}:${PORT}`);
  console.log(`  GEMINI_API_KEY : ${process.env.GEMINI_API_KEY ? "SET" : "MISSING"}`);
  console.log(`  GEMINI_MODEL   : ${process.env.GEMINI_MODEL || "gemini-3.5-flash-lite (default)"}`);
  console.log(`  PRO_KEY_SALT   : ${process.env.PRO_KEY_SALT && !process.env.PRO_KEY_SALT.includes("replace_with") ? "SET" : "NOT SET / PLACEHOLDER"}`);
  console.log(`  TURNSTILE      : ${process.env.ALLOW_LOCAL_DEV_BYPASS_TURNSTILE === "true" ? "LOCAL BYPASS ENABLED" : "ENFORCED"}\n`);
});
