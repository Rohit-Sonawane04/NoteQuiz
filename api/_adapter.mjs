/**
 * Adapts a Netlify-style handler(event) to a Vercel Serverless Function(req, res).
 */
async function readRawBody(req) {
  if (typeof req.body === "string") return req.body;
  if (req.body && typeof req.body === "object") return JSON.stringify(req.body);
  const chunks = [];
  for await (const chunk of req) {
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString("utf8");
}

export function toVercelHandler(netlifyHandler) {
  return async function vercelHandler(req, res) {
    const body = await readRawBody(req);
    const result = await netlifyHandler({
      httpMethod: req.method || "GET",
      headers: req.headers || {},
      body
    });

    const headers = result.headers || { "Content-Type": "application/json" };
    for (const [key, value] of Object.entries(headers)) {
      res.setHeader(key, value);
    }
    res.status(result.statusCode || 200).send(result.body || "");
  };
}
