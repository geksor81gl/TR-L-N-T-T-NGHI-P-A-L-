import type { IncomingMessage, ServerResponse } from "node:http";

type NodeRes = ServerResponse & {
  status?: (code: number) => NodeRes;
  json?: (data: unknown) => void;
};

export default function handler(_req: IncomingMessage, res: NodeRes) {
  const payload = { ok: true, hasApiKey: Boolean(process.env.GEMINI_API_KEY) };
  if (typeof res.status === "function" && typeof res.json === "function") {
    res.status(200).json(payload);
    return;
  }
  res.statusCode = 200;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(payload));
}
