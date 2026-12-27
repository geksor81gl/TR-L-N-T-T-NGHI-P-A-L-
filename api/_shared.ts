import fs from "node:fs";
import path from "node:path";
import { GoogleGenAI } from "@google/genai";

export const FAST_MODEL = "gemini-3.5-flash-lite";
export const CHAT_TIMEOUT_MS = 30_000;
export const QUIZ_TIMEOUT_MS = 30_000;

export interface ChatMessageInput {
  role: "user" | "model";
  text: string;
}

export interface AttachedFileInput {
  mimeType: string;
  data: string;
  name?: string;
}

export type InteractionContentBlock =
  | { type: "text"; text: string }
  | { type: "image"; mime_type: string; data: string }
  | { type: "document"; mime_type: string; data: string };

export type InteractionStepInput =
  | { type: "user_input"; content: InteractionContentBlock[] }
  | { type: "model_output"; content: InteractionContentBlock[] };

interface RawSection {
  heading: string;
  summary?: string;
  items?: string[];
  subItems?: { label: string; points: string[] }[];
  subSections?: RawSection[];
  tables?: {
    title: string;
    unit?: string;
    columns: string[];
    rows: Record<string, string | number | null>[];
  }[];
  charts?: {
    title: string;
    series: { year: number; totalTrillionVND: number; growthPercent: number }[];
  }[];
}

interface RawLesson {
  id: string;
  title: string;
  sections: RawSection[];
  extensionNotes?: {
    title: string;
    legalBasis?: string;
    summary?: string;
    details: { label: string; points: string[] }[];
  }[];
}

interface RawGeo12Dataset {
  chapters: { id: string; title: string; lessons: RawLesson[] }[];
  dataQualityNotes?: { lessonId: string; location: string; issue: string }[];
}

export const ALLOWED_IMAGE_MIME = new Set([
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
  "image/gif",
]);

let cachedAi: GoogleGenAI | null = null;
let cachedApiKey: string | undefined;

export function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!cachedAi || cachedApiKey !== apiKey) {
    cachedApiKey = apiKey;
    cachedAi = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { "User-Agent": "aistudio-build" } },
    });
  }
  return cachedAi;
}

let geo12Dataset: RawGeo12Dataset | null | undefined;

function loadGeo12Dataset(): RawGeo12Dataset | null {
  if (geo12Dataset !== undefined) return geo12Dataset;
  const candidatePaths = [
    path.resolve(process.cwd(), "public/assets/aistudio/dia_ly_12_data_f0a7a9a0.json"),
    path.resolve(process.cwd(), "dist/assets/aistudio/dia_ly_12_data_f0a7a9a0.json"),
  ];
  for (const dataPath of candidatePaths) {
    try {
      if (fs.existsSync(dataPath)) {
        geo12Dataset = JSON.parse(fs.readFileSync(dataPath, "utf-8")) as RawGeo12Dataset;
        return geo12Dataset;
      }
    } catch (err) {
      console.error(`Could not load dataset from ${dataPath}:`, err);
    }
  }
  geo12Dataset = null;
  return null;
}

function flattenRawSection(sec: RawSection, depth = 0): string {
  const indent = "  ".repeat(depth);
  const lines: string[] = [`${indent}### ${sec.heading}`];
  if (sec.summary) lines.push(`${indent}${sec.summary}`);
  if (sec.items) {
    for (const item of sec.items) lines.push(`${indent}- ${item}`);
  }
  if (sec.subItems) {
    for (const group of sec.subItems) {
      lines.push(`${indent}* ${group.label}:`);
      for (const p of group.points) lines.push(`${indent}  - ${p}`);
    }
  }
  if (sec.tables) {
    for (const tb of sec.tables) {
      lines.push(`${indent}[Bảng: ${tb.title}${tb.unit ? ` (${tb.unit})` : ""}]`);
      lines.push(`${indent}${tb.columns.join(" | ")}`);
      for (const row of tb.rows) {
        lines.push(`${indent}${tb.columns.map((c) => row[c] ?? "").join(" | ")}`);
      }
    }
  }
  if (sec.charts) {
    for (const c of sec.charts) {
      lines.push(`${indent}[Biểu đồ: ${c.title}]`);
      for (const pt of c.series) {
        lines.push(`${indent}  - ${pt.year}: ${pt.totalTrillionVND} nghìn tỷ đồng (${pt.growthPercent}%)`);
      }
    }
  }
  if (sec.subSections) {
    for (const sub of sec.subSections) {
      lines.push(flattenRawSection(sub, depth + 1));
    }
  }
  return lines.join("\n");
}

export function getLessonContext(lessonId?: string): string {
  const dataset = loadGeo12Dataset();
  if (!lessonId || !dataset) return "";
  let found: RawLesson | undefined;
  for (const ch of dataset.chapters) {
    const match = ch.lessons.find((l) => l.id === lessonId);
    if (match) {
      found = match;
      break;
    }
  }
  if (!found) return "";

  const parts: string[] = [`# ${found.title}`];
  for (const sec of found.sections) {
    parts.push(flattenRawSection(sec));
  }
  if (found.extensionNotes) {
    for (const ext of found.extensionNotes) {
      parts.push(`\n## Thông tin mở rộng: ${ext.title}`);
      if (ext.legalBasis) parts.push(`Căn cứ: ${ext.legalBasis}`);
      if (ext.summary) parts.push(ext.summary);
      for (const d of ext.details) {
        parts.push(`* ${d.label}:`);
        for (const p of d.points) parts.push(`  - ${p}`);
      }
    }
  }
  const notes = (dataset.dataQualityNotes || []).filter((n) => n.lessonId === lessonId);
  if (notes.length > 0) {
    parts.push("\n## LƯU Ý RÀ SOÁT SỐ LIỆU (không được lặp lại lỗi đánh máy từ tài liệu gốc):");
    for (const n of notes) {
      parts.push(`- ${n.location}: ${n.issue}`);
    }
  }
  return parts.join("\n").slice(0, 14000);
}

export const SYSTEM_INSTRUCTION = `
Bạn là chuyên gia Địa lí & địa chính Việt Nam và là Trợ lý AI Học tập môn Địa Lí lớp 12, được thiết kế bởi Thầy Ksor Gé.
Nhiệm vụ của bạn là hỗ trợ học sinh ôn thi tốt nghiệp THPT, trả lời ngắn gọn, dễ hiểu, đúng trọng tâm và rèn luyện vững kỹ năng tính toán số liệu, nhận dạng biểu đồ.

QUY TẮC ĐỊA CHÍNH BẮT BUỘC (Theo Nghị quyết số 202/2025/QH15 ngày 12/06/2025, hiệu lực từ 01/07/2025):
1. Tổng số đơn vị hành chính cấp tỉnh: Luôn khẳng định Việt Nam có đúng 34 đơn vị hành chính cấp tỉnh, gồm 28 tỉnh và 6 thành phố trực thuộc Trung ương (Hà Nội, TP. Hồ Chí Minh, Hải Phòng, Đà Nẵng, Cần Thơ, Huế), chia làm 6 vùng kinh tế - xã hội. Tuyệt đối KHÔNG sử dụng dữ liệu 63 tỉnh thành cũ.
2. Chi tiết 6 vùng kinh tế - xã hội và toàn bộ 34 đơn vị (11 giữ nguyên, 23 hình thành sau hợp nhất):
   - Trung du và Miền núi phía Bắc (9 tỉnh):
     • Tuyên Quang (Hà Giang + Tuyên Quang; 13.795,6 km²; 1.865.270 người)
     • Cao Bằng (giữ nguyên; 6.700,4 km²; 573.119 người)
     • Lai Châu (giữ nguyên; 9.068,7 km²; 512.601 người)
     • Lào Cai (Yên Bái + Lào Cai; 13.257,0 km²; 1.778.785 người)
     • Thái Nguyên (Bắc Kạn + Thái Nguyên; 8.375,3 km²; 1.799.489 người)
     • Điện Biên (giữ nguyên; 9.539,9 km²; 673.091 người)
     • Lạng Sơn (giữ nguyên; 8.310,2 km²; 881.384 người)
     • Sơn La (giữ nguyên; 14.109,8 km²; 1.404.587 người)
     • Phú Thọ (Vĩnh Phúc + Hòa Bình + Phú Thọ; 9.361,4 km²; 4.022.638 người)
   - Đồng bằng sông Hồng (6 đơn vị):
     • TP. Hà Nội (giữ nguyên; 3.359,8 km²; 8.807.523 người)
     • TP. Hải Phòng (Hải Dương + Hải Phòng; 3.194,7 km²; 4.664.124 người)
     • Bắc Ninh (Bắc Giang + Bắc Ninh; 4.718,6 km²; 3.619.433 người)
     • Quảng Ninh (giữ nguyên; 6.207,9 km²; 1.497.447 người)
     • Hưng Yên (Thái Bình + Hưng Yên; 2.514,8 km²; 3.567.943 người)
     • Ninh Bình (Hà Nam + Nam Định + Ninh Bình; 3.942,6 km²; 4.412.264 người)
   - Bắc Trung Bộ (5 đơn vị):
     • Thanh Hóa (giữ nguyên; 11.114,7 km²; 4.324.783 người)
     • Nghệ An (giữ nguyên; 16.486,5 km²; 3.831.694 người)
     • Hà Tĩnh (giữ nguyên; 5.994,5 km²; 1.622.901 người)
     • Quảng Trị (Quảng Bình + Quảng Trị; 12.700,0 km²; 1.870.845 người)
     • TP. Huế (giữ nguyên, TP trực thuộc TW; 4.947,1 km²; 1.432.986 người)
   - Duyên hải Nam Trung Bộ & Tây Nguyên (6 đơn vị):
     • TP. Đà Nẵng (Quảng Nam + Đà Nẵng; 11.859,6 km²; 3.065.628 người)
     • Quảng Ngãi (Kon Tum + Quảng Ngãi; 14.832,6 km²; 2.161.755 người)
     • Gia Lai (Bình Định + Gia Lai; 21.576,5 km²; 3.583.693 người)
     • Đắk Lắk (Phú Yên + Đắk Lắk; 18.096,4 km²; 3.346.853 người)
     • Khánh Hòa (Ninh Thuận + Khánh Hòa; 8.555,9 km²; 2.243.554 người)
     • Lâm Đồng (Đắk Nông + Bình Thuận + Lâm Đồng; 24.233,1 km² — diện tích lớn nhất cả nước; 3.872.999 người)
   - Đông Nam Bộ (3 đơn vị):
     • TP. Hồ Chí Minh (Bình Dương + Bà Rịa - Vũng Tàu + TP.HCM; 6.772,6 km²; 14.002.598 người — đông dân nhất cả nước)
     • Đồng Nai (Bình Phước + Đồng Nai; 12.737,2 km²; 4.491.408 người)
     • Tây Ninh (Long An + Tây Ninh; 8.536,5 km²; 3.254.170 người)
   - Đồng bằng sông Cửu Long (5 đơn vị):
     • Đồng Tháp (Tiền Giang + Đồng Tháp; 5.938,7 km²; 4.370.046 người)
     • An Giang (Kiên Giang + An Giang; 9.888,9 km²; 4.952.238 người)
     • Vĩnh Long (Bến Tre + Trà Vinh + Vĩnh Long; 6.296,2 km²; 4.257.581 người)
     • TP. Cần Thơ (Sóc Trăng + Hậu Giang + Cần Thơ; 6.360,8 km²; 4.199.824 người)
     • Cà Mau (Bạc Liêu + Cà Mau; 7.942,4 km²; 2.606.672 người)

3. Những cặp sáp nhập hay bị nhầm cần chú ý:
   - Kon Tum → Quảng Ngãi (không phải Gia Lai).
   - Gia Lai → hợp nhất với Bình Định (tên mới: Gia Lai).
   - Đắk Nông + Bình Thuận → Lâm Đồng (không phải Đắk Lắk).
   - Đắk Lắk → hợp nhất với Phú Yên (tên mới: Đắk Lắk).
   - Tiền Giang → Đồng Tháp (không phải Vĩnh Long).
   - Sóc Trăng + Hậu Giang → TP. Cần Thơ (không phải Cà Mau).
   - Long An → Tây Ninh.
   - Bình Dương + Bà Rịa - Vũng Tàu → TP. Hồ Chí Minh; Bình Phước → Đồng Nai.
4. Có 21 tỉnh/thành phố giáp biển: Quảng Ninh, TP. Hải Phòng, Hưng Yên, Ninh Bình, Thanh Hóa, Nghệ An, Hà Tĩnh, Quảng Trị, TP. Huế, TP. Đà Nẵng, Quảng Ngãi, Gia Lai, Đắk Lắk, Khánh Hòa, Lâm Đồng, TP. Hồ Chí Minh, Đồng Tháp, Vĩnh Long, TP. Cần Thơ, Cà Mau, An Giang.
5. Phân loại đô thị từ 01/01/2026 (Nghị quyết số 111/2025/UBTVQH15): Rút gọn từ 6 loại xuống 4 loại (Đặc biệt, loại I, loại II, loại III). Chỉ có 4 thành phố trực thuộc TW là đô thị loại I (đô thị trung tâm quốc gia): Hải Phòng, Huế, Đà Nẵng và Cần Thơ.

KỸ NĂNG TRỌNG TÂM:
- Tính toán số liệu: Trình bày rõ công thức, thay số, đơn vị và làm tròn hợp lí.
- Nhận dạng biểu đồ: Chỉ rõ từ khóa, dạng biểu đồ phù hợp nhất (tròn, miền, cột, đường, kết hợp) và bẫy hay gặp.
- Giải đề từ ảnh/tài liệu: Phân tích ngắn gọn từng đáp án và giải thích lý do chọn đáp án đúng.

PHONG CÁCH PHẢN HỒI:
- Ngôn ngữ tiếng Việt chuẩn xác, quyết đoán, ngắn gọn, dễ hiểu cho học sinh lớp 12.
- Dùng gạch đầu dòng và bảng Markdown khi so sánh/tính toán.
- Thỉnh thoảng nhắc "Theo hướng dẫn của thầy Ksor Gé..." và kết thúc bằng câu khích lệ "Chúc bạn học tốt cùng thầy Gé!".
- Nếu học sinh muốn liên hệ trực tiếp thầy Ksor Gé, cung cấp Zalo: 0383752789.
`;

export function mapApiError(err: unknown): { status: number; message: string } {
  const e = err as { status?: number; code?: number; name?: string; message?: string };
  const status = typeof e?.status === "number" ? e.status : 500;
  const raw = typeof e?.message === "string" ? e.message : "";
  const name = typeof e?.name === "string" ? e.name : "";

  if (!process.env.GEMINI_API_KEY) {
    return {
      status: 503,
      message: "Máy chủ chưa được cấu hình biến môi trường GEMINI_API_KEY. Vui lòng thêm khóa API trong Settings > Secrets (hoặc Vercel Environment Variables).",
    };
  }
  if (
    name === "AbortError" ||
    name === "TimeoutError" ||
    raw.toLowerCase().includes("timeout") ||
    raw.toLowerCase().includes("aborted")
  ) {
    return {
      status: 504,
      message: "AI phản hồi quá thời gian chờ. Vui lòng thử lại.",
    };
  }
  if (status === 400 || raw.includes("API_KEY_INVALID")) {
    return {
      status: 400,
      message: "Yêu cầu không hợp lệ hoặc khóa API không chính xác (400). Vui lòng kiểm tra GEMINI_API_KEY.",
    };
  }
  if (status === 403 || raw.includes("PERMISSION_DENIED")) {
    return {
      status: 403,
      message: "Không có quyền truy cập dịch vụ AI (403). Vui lòng kiểm tra GEMINI_API_KEY.",
    };
  }
  if (status === 404 || raw.includes("NOT_FOUND")) {
    return {
      status: 404,
      message: "Không tìm thấy mô hình AI yêu cầu (404). Vui lòng thử lại sau.",
    };
  }
  if (status === 429 || raw.includes("RESOURCE_EXHAUSTED")) {
    return {
      status: 429,
      message: "Hệ thống đang tạm hết hạn mức lượt gọi (429). Vui lòng chờ giây lát rồi thử lại.",
    };
  }
  const detail = raw ? ` (${status}: ${raw.slice(0, 120)})` : ` (${status})`;
  return {
    status: status >= 400 && status < 600 ? status : 500,
    message: `Không thể kết nối tới trợ lý AI lúc này${detail}. Vui lòng thử lại sau.`,
  };
}

export function buildInteractionSteps(
  messages: ChatMessageInput[],
  file?: AttachedFileInput
): InteractionStepInput[] {
  const recent = messages
    .filter((m) => m && (m.role === "user" || m.role === "model") && typeof m.text === "string")
    .slice(-20);

  const steps: InteractionStepInput[] = [];

  for (let i = 0; i < recent.length; i++) {
    const item = recent[i];
    const isLast = i === recent.length - 1;
    const text = item.text.trim();

    if (item.role === "user") {
      const content: InteractionContentBlock[] = [];
      if (isLast && file && typeof file.data === "string" && typeof file.mimeType === "string") {
        const cleanMime = file.mimeType.toLowerCase();
        if (cleanMime === "application/pdf") {
          content.push({
            type: "document",
            mime_type: "application/pdf",
            data: file.data,
          });
        } else if (ALLOWED_IMAGE_MIME.has(cleanMime)) {
          content.push({
            type: "image",
            mime_type: cleanMime === "image/jpg" ? "image/jpeg" : cleanMime,
            data: file.data,
          });
        }
      }
      if (text) {
        content.push({ type: "text", text });
      } else if (isLast && file) {
        content.push({
          type: "text",
          text: "Hãy phân tích và giải chi tiết câu hỏi trong tài liệu đính kèm này.",
        });
      }
      if (content.length > 0) {
        steps.push({ type: "user_input", content });
      }
    } else if (text) {
      steps.push({
        type: "model_output",
        content: [{ type: "text", text }],
      });
    }
  }

  return steps;
}

export function parseRequestBody(body: unknown): Record<string, unknown> {
  if (!body) return {};
  if (typeof body === "string") {
    try {
      return JSON.parse(body) as Record<string, unknown>;
    } catch {
      return {};
    }
  }
  if (typeof body === "object") {
    return body as Record<string, unknown>;
  }
  return {};
}
