import type { IncomingMessage, ServerResponse } from "node:http";
import {
  buildInteractionSteps,
  CHAT_TIMEOUT_MS,
  FAST_MODEL,
  getGeminiClient,
  getLessonContext,
  mapApiError,
  parseRequestBody,
  SYSTEM_INSTRUCTION,
} from "./_shared.js";
import type { AttachedFileInput, ChatMessageInput } from "./_shared.js";

type NodeReq = IncomingMessage & { method?: string; body?: unknown };
type NodeRes = ServerResponse & {
  status?: (code: number) => NodeRes;
  json?: (data: unknown) => void;
  flushHeaders?: () => void;
};

function sendJson(res: NodeRes, statusCode: number, payload: unknown) {
  if (typeof res.status === "function" && typeof res.json === "function") {
    res.status(statusCode).json(payload);
    return;
  }
  res.statusCode = statusCode;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(payload));
}

export default async function handler(req: NodeReq, res: NodeRes) {
  if (req.method === "OPTIONS") {
    res.statusCode = 204;
    res.end();
    return;
  }

  if (req.method !== "POST") {
    sendJson(res, 405, { error: "Phương thức không được hỗ trợ." });
    return;
  }

  if (!process.env.GEMINI_API_KEY) {
    sendJson(res, 503, {
      error: "Máy chủ chưa được cấu hình GEMINI_API_KEY trên Vercel. Vui lòng thêm biến môi trường GEMINI_API_KEY trong Project Settings > Environment Variables rồi Redeploy.",
    });
    return;
  }

  const body = parseRequestBody(req.body);
  const messages = Array.isArray(body.messages) ? (body.messages as ChatMessageInput[]) : [];
  const file = body.file as AttachedFileInput | undefined;
  const lessonContext = getLessonContext(typeof body.lessonId === "string" ? body.lessonId : undefined);

  if (messages.length === 0 && !file) {
    sendJson(res, 400, { error: "Vui lòng nhập câu hỏi hoặc đính kèm tài liệu." });
    return;
  }

  const steps = buildInteractionSteps(messages, file);
  if (steps.length === 0) {
    sendJson(res, 400, { error: "Nội dung tin nhắn không hợp lệ." });
    return;
  }

  res.statusCode = 200;
  res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  res.flushHeaders?.();

  let clientClosed = false;
  let timedOut = false;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, CHAT_TIMEOUT_MS);

  res.on("close", () => {
    if (!res.writableEnded) {
      clientClosed = true;
      controller.abort();
    }
  });

  const safeWrite = (payload: Record<string, unknown>) => {
    if (!clientClosed && !res.writableEnded) {
      res.write(`data: ${JSON.stringify(payload)}\n\n`);
    }
  };

  try {
    const ai = getGeminiClient();
    const effectiveInstruction = lessonContext
      ? `${SYSTEM_INSTRUCTION}\n\nNGỮ CẢNH BÀI HỌC ĐANG TRA CỨU (ưu tiên bám sát nội dung bài học dưới đây khi trả lời):\n${lessonContext}`
      : SYSTEM_INSTRUCTION;

    const stream = await ai.interactions.create(
      {
        model: FAST_MODEL,
        input: steps,
        system_instruction: effectiveInstruction,
        generation_config: { thinking_level: "minimal" },
        stream: true,
        store: false,
      },
      { signal: controller.signal }
    );

    let emittedAnyText = false;
    for await (const event of stream) {
      if (clientClosed) break;
      if (event.event_type === "step.delta" && event.delta?.type === "text" && event.delta.text) {
        emittedAnyText = true;
        safeWrite({ text: event.delta.text });
      }
    }

    if (!clientClosed && !emittedAnyText) {
      safeWrite({
        error: "AI chưa trả về nội dung cho câu hỏi này. Bạn thử đặt câu hỏi rõ hơn hoặc bấm thử lại nhé.",
      });
    } else {
      safeWrite({ done: true });
    }
    if (!res.writableEnded) res.end();
  } catch (err) {
    if (clientClosed && !timedOut) {
      if (!res.writableEnded) res.end();
      return;
    }
    const mapped = timedOut
      ? {
          status: 504,
          message: "AI phản hồi quá lâu (quá 30 giây). Vui lòng thử lại hoặc đặt câu hỏi ngắn hơn.",
        }
      : mapApiError(err);
    console.error("Error in /api/chat:", err);
    safeWrite({ error: mapped.message });
    if (!res.writableEnded) res.end();
  } finally {
    clearTimeout(timeoutId);
  }
}
