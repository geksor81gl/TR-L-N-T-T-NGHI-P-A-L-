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

export async function streamChat(
  payload: ChatStreamPayload,
  onChunk: (text: string) => void,
  signal?: AbortSignal
): Promise<string> {
  const response = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal,
  });

  if (!response.ok) {
    let message = 'Không thể kết nối tới trợ lý AI.';
    try {
      const errData = (await response.json()) as { error?: string };
      if (errData?.error) message = errData.error;
    } catch {
      // ignore json parse error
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
    const parts = buffer.split('\n\n');
    buffer = parts.pop() || '';

    for (const part of parts) {
      const line = part.trim();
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
        throw new Error(parsed.error);
      }
      if (parsed.text) {
        accumulated += parsed.text;
        onChunk(accumulated);
      }
    }
  }

  return accumulated;
}

export async function generateQuiz(params: {
  topic: string;
  difficulty: string;
  count: number;
  lessonId?: string;
}): Promise<QuizQuestion[]> {
  const response = await fetch('/api/quiz', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });

  const data = (await response.json()) as { questions?: QuizQuestion[]; error?: string };

  if (!response.ok || !data.questions) {
    throw new Error(data.error || 'Không thể tạo bộ câu hỏi lúc này.');
  }

  return data.questions;
}
