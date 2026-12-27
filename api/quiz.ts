import type { IncomingMessage, ServerResponse } from "node:http";
import {
  FAST_MODEL,
  getGeminiClient,
  getLessonContext,
  mapApiError,
  parseRequestBody,
  QUIZ_TIMEOUT_MS,
  SYSTEM_INSTRUCTION,
} from "./_shared.js";

type NodeReq = IncomingMessage & { method?: string; body?: unknown };
type NodeRes = ServerResponse & {
  status?: (code: number) => NodeRes;
  json?: (data: unknown) => void;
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
  const topic =
    typeof body.topic === "string" && body.topic.trim()
      ? body.topic.trim().slice(0, 120)
      : "Tổng hợp Địa lí 12";
  const difficulty =
    typeof body.difficulty === "string" && body.difficulty.trim()
      ? body.difficulty.trim().slice(0, 40)
      : "Thông hiểu";
  const count = Math.min(Math.max(Number(body.count) || 5, 3), 10);
  const lessonContext = getLessonContext(typeof body.lessonId === "string" ? body.lessonId : undefined);

  const prompt = `Hãy tạo ${count} câu hỏi trắc nghiệm khách quan 4 lựa chọn (A, B, C, D) ôn thi tốt nghiệp THPT môn Địa Lí lớp 12.
Chủ đề: ${topic}
Mức độ: ${difficulty}
${lessonContext ? `\nBám sát trọng tâm bài học sau:\n${lessonContext}\n` : ""}
Yêu cầu bắt buộc:
- Mọi dữ liệu về đơn vị hành chính Việt Nam PHẢI tuân thủ đúng cơ cấu 34 tỉnh/thành phố và 6 vùng kinh tế - xã hội sau sáp nhập năm 2025. Tuyệt đối không dùng 63 tỉnh thành cũ.
- Câu hỏi phải chuẩn xác, có tính sư phạm, không trùng lặp, mỗi câu có đúng 4 phương án trong mảng options (không ghi sẵn chữ A/B/C/D ở đầu chuỗi).
- correctIndex là chỉ số từ 0 đến 3 của đáp án đúng.
- explanation giải thích ngắn gọn, rõ ràng, dễ hiểu cho học sinh lớp 12.
- Nếu chủ đề liên quan đến Tính toán hoặc Biểu đồ, hãy đưa bảng số liệu nhỏ hoặc bài toán thực tế ngắn gọn ngay trong câu hỏi.`;

  const quizController = new AbortController();
  const quizTimeoutId = setTimeout(() => quizController.abort(), QUIZ_TIMEOUT_MS);

  try {
    const ai = getGeminiClient();
    const interaction = await ai.interactions.create(
      {
        model: FAST_MODEL,
        input: prompt,
        system_instruction: SYSTEM_INSTRUCTION,
        generation_config: { thinking_level: "minimal" },
        store: false,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "array",
            items: {
              type: "object",
              properties: {
                question: {
                  type: "string",
                  description: "Nội dung câu hỏi trắc nghiệm Địa Lí 12.",
                },
                options: {
                  type: "array",
                  items: { type: "string" },
                  description: "Đúng 4 phương án trả lời ngắn gọn, không kèm tiền tố A/B/C/D.",
                },
                correctIndex: {
                  type: "integer",
                  description: "Chỉ số đáp án đúng từ 0 đến 3.",
                },
                explanation: {
                  type: "string",
                  description: "Giải thích chi tiết vì sao đáp án đó đúng.",
                },
                tag: {
                  type: "string",
                  description: "Nhãn ngắn của mảng kiến thức.",
                },
              },
              required: ["question", "options", "correctIndex", "explanation", "tag"],
            },
          },
        },
      },
      { signal: quizController.signal }
    );

    const rawJson = interaction.output_text?.trim() || "[]";
    let parsed: unknown;
    try {
      parsed = JSON.parse(rawJson);
    } catch {
      sendJson(res, 502, { error: "Dữ liệu câu hỏi AI trả về chưa đúng định dạng. Vui lòng thử lại." });
      return;
    }

    if (!Array.isArray(parsed) || parsed.length === 0) {
      sendJson(res, 502, { error: "Không thể tạo bộ câu hỏi. Vui lòng thử lại." });
      return;
    }

    const sanitized = parsed
      .filter(
        (q) =>
          q &&
          typeof q.question === "string" &&
          Array.isArray(q.options) &&
          q.options.length === 4 &&
          typeof q.correctIndex === "number" &&
          q.correctIndex >= 0 &&
          q.correctIndex <= 3 &&
          typeof q.explanation === "string"
      )
      .map((q, idx) => ({
        id: `ai-${Date.now()}-${idx}`,
        question: q.question,
        options: q.options.map((opt: unknown) => String(opt)),
        correctIndex: q.correctIndex,
        explanation: q.explanation,
        tag: typeof q.tag === "string" && q.tag.trim() ? q.tag.trim() : topic,
      }));

    if (sanitized.length === 0) {
      sendJson(res, 502, { error: "Dữ liệu câu hỏi trả về chưa hợp lệ. Vui lòng thử lại." });
      return;
    }

    sendJson(res, 200, { questions: sanitized });
  } catch (err) {
    const mapped = mapApiError(err);
    console.error("Error in /api/quiz:", err);
    sendJson(res, mapped.status, { error: mapped.message });
  } finally {
    clearTimeout(quizTimeoutId);
  }
}
