import type { QuizQuestion } from '../types';

export interface ChatStreamPayload {
  messages: { role: 'user' | 'model'; text: string }[];
  lessonId?: string;
  file?: {
    mimeType: string;
    data: string;
    name?: string;
  };
}

const REQUEST_TIMEOUT_MS = 35_000;

function createTimeoutController(externalSignal?: AbortSignal, timeoutMs = REQUEST_TIMEOUT_MS) {
  const controller = new AbortController();
  let timedOut = false;

  const timer = window.setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort();
    } else {
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }

  return {
    signal: controller.signal,
    didTimeout: () => timedOut,
    cleanup: () => {
      window.clearTimeout(timer);
      externalSignal?.removeEventListener('abort', onExternalAbort);
    },
  };
}

function parseSseChunk(
  rawChunk: string,
  onText: (delta: string) => void
): { error?: string } {
  const lines = rawChunk.split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line.startsWith('data:')) continue;
    const jsonStr = line.slice(5).trim();
    if (!jsonStr) continue;

    let parsed: { text?: string; error?: string; done?: boolean };
    try {
      parsed = JSON.parse(jsonStr);
    } catch {
      continue;
    }

    if (parsed.error) {
      return { error: parsed.error };
    }
    if (parsed.text) {
      onText(parsed.text);
    }
  }
  return {};
}

export async function streamChat(
  payload: ChatStreamPayload,
  onChunk: (text: string) => void,
  signal?: AbortSignal
): Promise<string> {
  const { signal: combinedSignal, didTimeout, cleanup } = createTimeoutController(signal);

  try {
    let response: Response;
    try {
      response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: combinedSignal,
      });
    } catch (err) {
      if (didTimeout()) {
        throw new Error('Kết nối tới AI quá thời gian chờ (35 giây). Vui lòng kiểm tra mạng và thử lại.');
      }
      if ((err as Error)?.name === 'AbortError') {
        throw err;
      }
      throw new Error('Không thể kết nối tới máy chủ AI. Vui lòng kiểm tra kết nối mạng và thử lại.');
    }

    if (!response.ok) {
      let message = `Máy chủ AI báo lỗi (${response.status}). Vui lòng thử lại.`;
      try {
        const errData = (await response.json()) as { error?: string };
        if (errData?.error) message = errData.error;
      } catch {
        // non-JSON error body
      }
      throw new Error(message);
    }

    if (!response.body) {
      throw new Error('Phản hồi từ máy chủ không hợp lệ.');
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder('utf-8');
    let buffer = '';
    let accumulated = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const parts = buffer.split(/\r?\n\r?\n/);
      buffer = parts.pop() || '';

      for (const part of parts) {
        const result = parseSseChunk(part, (delta) => {
          accumulated += delta;
          onChunk(accumulated);
        });
        if (result.error) {
          throw new Error(result.error);
        }
      }
    }

    // Flush any final buffered SSE block without trailing blank line
    if (buffer.trim()) {
      const result = parseSseChunk(buffer, (delta) => {
        accumulated += delta;
        onChunk(accumulated);
      });
      if (result.error) {
        throw new Error(result.error);
      }
    }

    if (!accumulated.trim()) {
      throw new Error('AI không trả về nội dung phản hồi. Vui lòng bấm thử lại.');
    }

    return accumulated;
  } catch (err) {
    if (didTimeout()) {
      throw new Error('AI phản hồi quá thời gian chờ (35 giây). Vui lòng thử lại.');
    }
    throw err;
  } finally {
    cleanup();
  }
}

export async function generateQuiz(params: {
  topic: string;
  difficulty: string;
  count: number;
  lessonId?: string;
}): Promise<QuizQuestion[]> {
  const { signal, didTimeout, cleanup } = createTimeoutController(undefined, REQUEST_TIMEOUT_MS);

  try {
    let response: Response;
    try {
      response = await fetch('/api/quiz', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params),
        signal,
      });
    } catch {
      if (didTimeout()) {
        throw new Error('Tạo đề quá thời gian chờ (35 giây). Vui lòng thử lại.');
      }
      throw new Error('Không thể kết nối tới máy chủ để tạo đề. Vui lòng thử lại.');
    }

    let data: { questions?: QuizQuestion[]; error?: string } = {};
    try {
      data = (await response.json()) as { questions?: QuizQuestion[]; error?: string };
    } catch {
      throw new Error(`Máy chủ tạo đề báo lỗi (${response.status}). Vui lòng thử lại.`);
    }

    if (!response.ok || !data.questions) {
      throw new Error(data.error || `Không thể tạo bộ câu hỏi lúc này (${response.status}).`);
    }

    return data.questions;
  } finally {
    cleanup();
  }
}
