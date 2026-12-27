import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Moon, Phone, Sun } from 'lucide-react';
import * as mammoth from 'mammoth';
import { ChatView } from './components/ChatView';
import { LessonsView } from './components/LessonsView';
import { ProvincesView } from './components/ProvincesView';
import { SkillsLabView } from './components/SkillsLabView';
import { QuizView } from './components/QuizView';
import { streamChat } from './services/api';
import type { Geo12Dataset, LessonWithChapter } from './utils/diaLy12Helpers';
import { getAllLessons, loadGeo12Data } from './utils/diaLy12Helpers';
import type {
  AppTab,
  AttachedFile,
  ChatThread,
  Message,
  QuizHistoryEntry,
} from './types';
import { cn } from './utils/cn';

const THREADS_STORAGE_KEY = 'diali12_threads_v2';
const ACTIVE_THREAD_KEY = 'diali12_active_thread_v2';
const QUIZ_HISTORY_KEY = 'diali12_quiz_history_v2';
const THEME_STORAGE_KEY = 'diali12_theme_v2';

const NAV_ITEMS: { id: AppTab; label: string }[] = [
  { id: 'chat', label: 'Hỏi AI' },
  { id: 'lessons', label: 'Lý thuyết' },
  { id: 'provinces', label: '34 tỉnh mới' },
  { id: 'skills', label: 'Tính & Biểu đồ' },
  { id: 'quiz', label: 'Luyện đề' },
];

function createEmptyThread(): ChatThread {
  return {
    id: `thread-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title: 'Cuộc trò chuyện mới',
    updatedAt: Date.now(),
    messages: [],
  };
}

function loadThreads(): ChatThread[] {
  try {
    const raw = localStorage.getItem(THREADS_STORAGE_KEY);
    if (!raw) return [createEmptyThread()];
    const parsed = JSON.parse(raw) as ChatThread[];
    if (!Array.isArray(parsed) || parsed.length === 0) return [createEmptyThread()];
    return parsed;
  } catch {
    return [createEmptyThread()];
  }
}

function saveThreadsSafely(threads: ChatThread[]) {
  try {
    // Exclude large inline image data URLs from localStorage to avoid quota errors
    const lightweight = threads.slice(0, 30).map((t) => ({
      ...t,
      messages: t.messages.slice(-50).map((m) => ({
        ...m,
        image: undefined,
      })),
    }));
    localStorage.setItem(THREADS_STORAGE_KEY, JSON.stringify(lightweight));
  } catch {
    // ignore storage quota errors gracefully
  }
}

function loadQuizHistory(): QuizHistoryEntry[] {
  try {
    const raw = localStorage.getItem(QUIZ_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as QuizHistoryEntry[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function deriveThreadTitle(text: string, file?: AttachedFile | null): string {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (cleaned) {
    return cleaned.length > 42 ? `${cleaned.slice(0, 42)}…` : cleaned;
  }
  if (file) {
    return file.file.name.length > 36
      ? `${file.file.name.slice(0, 36)}…`
      : file.file.name;
  }
  return 'Cuộc trò chuyện mới';
}

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('chat');
  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      return localStorage.getItem(THEME_STORAGE_KEY) === 'dark';
    } catch {
      return false;
    }
  });

  const [threads, setThreads] = useState<ChatThread[]>(loadThreads);
  const [activeThreadId, setActiveThreadId] = useState<string>(() => {
    try {
      const saved = localStorage.getItem(ACTIVE_THREAD_KEY);
      const initialThreads = loadThreads();
      if (saved && initialThreads.some((t) => t.id === saved)) return saved;
      return initialThreads[0].id;
    } catch {
      return loadThreads()[0].id;
    }
  });

  const [quizHistory, setQuizHistory] = useState<QuizHistoryEntry[]>(loadQuizHistory);
  const [isLoading, setIsLoading] = useState(false);
  const [pendingPrompt, setPendingPrompt] = useState<string | null>(null);
  const [pendingLessonId, setPendingLessonId] = useState<string | null>(null);
  const [preselectedQuizLessonId, setPreselectedQuizLessonId] = useState<string | null>(null);
  const [geoDataset, setGeoDataset] = useState<Geo12Dataset | null>(null);
  const [geoLoading, setGeoLoading] = useState(true);
  const [geoError, setGeoError] = useState<string | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    let cancelled = false;
    setGeoLoading(true);
    loadGeo12Data()
      .then((data) => {
        if (!cancelled) {
          setGeoDataset(data);
          setGeoError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setGeoError(err instanceof Error ? err.message : 'Không thể tải dữ liệu bài học.');
        }
      })
      .finally(() => {
        if (!cancelled) setGeoLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const allLessons = React.useMemo(
    () => (geoDataset ? getAllLessons(geoDataset) : []),
    [geoDataset]
  );

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(THEME_STORAGE_KEY, isDark ? 'dark' : 'light');
    } catch {
      // ignore
    }
  }, [isDark]);

  useEffect(() => {
    saveThreadsSafely(threads);
  }, [threads]);

  useEffect(() => {
    try {
      localStorage.setItem(ACTIVE_THREAD_KEY, activeThreadId);
    } catch {
      // ignore
    }
  }, [activeThreadId]);

  useEffect(() => {
    try {
      localStorage.setItem(QUIZ_HISTORY_KEY, JSON.stringify(quizHistory.slice(0, 30)));
    } catch {
      // ignore
    }
  }, [quizHistory]);

  const activeThread =
    threads.find((t) => t.id === activeThreadId) || threads[0];
  const messages = activeThread?.messages || [];

  const updateThreadMessages = useCallback(
    (threadId: string, updater: (prev: Message[]) => Message[], newTitle?: string) => {
      setThreads((prev) =>
        prev.map((t) => {
          if (t.id !== threadId) return t;
          return {
            ...t,
            title: newTitle ?? t.title,
            updatedAt: Date.now(),
            messages: updater(t.messages),
          };
        })
      );
    },
    []
  );

  const handleNewThread = useCallback(() => {
    if (isLoading) {
      abortControllerRef.current?.abort();
      setIsLoading(false);
    }
    const fresh = createEmptyThread();
    setThreads((prev) => [fresh, ...prev]);
    setActiveThreadId(fresh.id);
    setActiveTab('chat');
  }, [isLoading]);

  const handleDeleteThread = useCallback(
    (id: string) => {
      if (threads.length <= 1) return;
      if (id === activeThreadId && isLoading) {
        abortControllerRef.current?.abort();
        setIsLoading(false);
      }
      setThreads((prev) => {
        const next = prev.filter((t) => t.id !== id);
        if (id === activeThreadId && next.length > 0) {
          setActiveThreadId(next[0].id);
        }
        return next;
      });
    },
    [threads.length, activeThreadId, isLoading]
  );

  const handleStop = useCallback(() => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setIsLoading(false);
  }, []);

  const handleSend = useCallback(
    async (text: string, attachedFile?: AttachedFile | null, lessonId?: string) => {
      const trimmed = text.trim();
      if ((!trimmed && !attachedFile) || isLoading) return;

      const targetThreadId = activeThreadId;
      const existingMessages =
        threads.find((t) => t.id === targetThreadId)?.messages || [];
      const isFirstMessage = existingMessages.length === 0;

      const userMessage: Message = {
        id: `u-${Date.now()}`,
        role: 'user',
        content: trimmed,
        timestamp: Date.now(),
        image: attachedFile?.type === 'image' ? attachedFile.preview : undefined,
        fileName: attachedFile && attachedFile.type !== 'image' ? attachedFile.file.name : undefined,
        fileType: attachedFile?.type,
      };

      const assistantPlaceholderId = `m-${Date.now() + 1}`;
      const assistantPlaceholder: Message = {
        id: assistantPlaceholderId,
        role: 'model',
        content: '',
        timestamp: Date.now(),
      };

      const newTitle = isFirstMessage ? deriveThreadTitle(trimmed, attachedFile) : undefined;
      updateThreadMessages(
        targetThreadId,
        (prev) => [...prev, userMessage, assistantPlaceholder],
        newTitle
      );

      setIsLoading(true);
      const controller = new AbortController();
      abortControllerRef.current = controller;

      try {
        let finalPrompt = trimmed;
        let filePayload: { mimeType: string; data: string; name?: string } | undefined;

        if (attachedFile) {
          if (attachedFile.type === 'image' && attachedFile.preview) {
            const base64Data = attachedFile.preview.split(',')[1];
            filePayload = {
              mimeType: attachedFile.file.type || 'image/png',
              data: base64Data,
              name: attachedFile.file.name,
            };
          } else if (attachedFile.type === 'pdf') {
            const base64Data = await new Promise<string>((resolve, reject) => {
              const reader = new FileReader();
              reader.onloadend = () => {
                const res = String(reader.result || '');
                const parts = res.split(',');
                resolve(parts[1] || '');
              };
              reader.onerror = () => reject(new Error('Không thể đọc tệp PDF.'));
              reader.readAsDataURL(attachedFile.file);
            });
            filePayload = {
              mimeType: 'application/pdf',
              data: base64Data,
              name: attachedFile.file.name,
            };
          } else if (attachedFile.type === 'word') {
            const arrayBuffer = await attachedFile.file.arrayBuffer();
            const result = await mammoth.extractRawText({ arrayBuffer });
            const extracted = result.value.trim();
            if (!extracted) {
              throw new Error('Không tìm thấy văn bản trong file Word. Bạn thử lưu sang PDF hoặc chụp ảnh câu hỏi nhé.');
            }
            finalPrompt = `${trimmed || 'Hãy giải chi tiết các câu hỏi trong tài liệu Word sau:'}\n\n[Nội dung từ file ${attachedFile.file.name}]:\n${extracted}`;
          }
        }

        const apiMessages = [
          ...existingMessages
            .filter((m) => !m.isError && m.content.trim().length > 0)
            .map((m) => ({
              role: m.role,
              text: m.content,
            })),
          {
            role: 'user' as const,
            text: finalPrompt || 'Hãy phân tích và giải chi tiết câu hỏi trong tài liệu này.',
          },
        ];

        const finalText = await streamChat(
          { messages: apiMessages, file: filePayload, lessonId },
          (partialText) => {
            updateThreadMessages(targetThreadId, (prev) =>
              prev.map((m) =>
                m.id === assistantPlaceholderId ? { ...m, content: partialText } : m
              )
            );
          },
          controller.signal
        );

        if (!finalText.trim()) {
          updateThreadMessages(targetThreadId, (prev) =>
            prev.map((m) =>
              m.id === assistantPlaceholderId
                ? {
                    ...m,
                    content: 'Chưa nhận được phản hồi phù hợp. Bạn thử đặt câu hỏi cụ thể hơn nhé.',
                    isError: true,
                  }
                : m
            )
          );
        }
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') {
          return;
        }
        const message =
          err instanceof Error
            ? err.message
            : 'Đã xảy ra lỗi khi kết nối trợ lý AI. Vui lòng thử lại.';
        updateThreadMessages(targetThreadId, (prev) =>
          prev.map((m) =>
            m.id === assistantPlaceholderId
              ? { ...m, content: message, isError: true }
              : m
          )
        );
      } finally {
        if (abortControllerRef.current === controller) {
          abortControllerRef.current = null;
        }
        setIsLoading(false);
      }
    },
    [activeThreadId, isLoading, threads, updateThreadMessages]
  );

  const handleRetryLast = useCallback(() => {
    if (isLoading || messages.length < 2) return;
    const lastMsg = messages[messages.length - 1];
    const prevUser = messages[messages.length - 2];
    if (lastMsg.role !== 'model' || prevUser.role !== 'user') return;

    updateThreadMessages(activeThreadId, (prev) => prev.slice(0, -2));
    setTimeout(() => {
      handleSend(prevUser.content || 'Hãy giải thích lại câu hỏi trước đó.');
    }, 0);
  }, [activeThreadId, handleSend, isLoading, messages, updateThreadMessages]);

  const handleAskAIFromOtherTab = useCallback((prompt: string, lessonId?: string) => {
    setActiveTab('chat');
    setPendingLessonId(lessonId || null);
    setPendingPrompt(prompt);
  }, []);

  const handleAskAILesson = useCallback((lesson: LessonWithChapter, prompt: string) => {
    setActiveTab('chat');
    setPendingLessonId(lesson.id);
    setPendingPrompt(prompt);
  }, []);

  const handleCreateQuizForLesson = useCallback((lesson: LessonWithChapter) => {
    setPreselectedQuizLessonId(lesson.id);
    setActiveTab('quiz');
  }, []);

  const handleConsumePendingPrompt = useCallback(() => {
    setPendingPrompt(null);
    setPendingLessonId(null);
  }, []);

  return (
    <div className="h-screen w-full flex flex-col overflow-hidden bg-[#f4f6f9] dark:bg-[#0c1118] text-slate-900 dark:text-slate-100">
      {/* Clean 3-Zone Top Navigation Bar */}
      <header className="shrink-0 bg-white dark:bg-[#141a23] border-b border-slate-200/90 dark:border-slate-800 px-4 sm:px-6 h-16 flex items-center justify-between gap-4 lg:gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => setActiveTab('chat')}
          className="font-serif text-base sm:text-lg lg:text-xl font-bold uppercase tracking-tight text-red-700 dark:text-red-400 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary"
        >
          ÔN ĐỊA LÍ 12 - THẦY KSOR GÉ
        </button>

        {/* Zone 2: 5 Clean Single-Line Navigation Links (Desktop) */}
        <nav className="hidden lg:flex items-center gap-5 xl:gap-7 h-full">
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={cn(
                  'relative h-full inline-flex items-center text-[13px] lg:text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
                  isActive
                    ? 'text-slate-900 dark:text-white'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                )}
              >
                {item.label}
                {isActive && (
                  <span className="absolute bottom-0 inset-x-0 h-0.5 bg-red-700 dark:bg-red-400" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Theme Toggle & Zalo Contact CTA */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setIsDark((prev) => !prev)}
            className="p-2 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            title={isDark ? 'Chuyển giao diện sáng' : 'Chuyển giao diện tối'}
            aria-label={isDark ? 'Chuyển giao diện sáng' : 'Chuyển giao diện tối'}
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
          <a
            href="https://zalo.me/0383752789"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-lg bg-primary text-white text-xs font-semibold hover:bg-primary-hover transition-colors whitespace-nowrap shrink-0"
          >
            <Phone className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Zalo 0383752789</span>
            <span className="sm:hidden">Zalo</span>
          </a>
        </div>
      </header>

      {/* Mobile & Tablet Compact Navigation Strip */}
      <nav className="lg:hidden shrink-0 bg-white dark:bg-[#141a23] border-b border-slate-200/90 dark:border-slate-800 px-3 flex items-center gap-1 overflow-x-auto thin-scrollbar">
        {NAV_ITEMS.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={cn(
                'relative py-2.5 px-3 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer',
                isActive
                  ? 'text-slate-900 dark:text-white'
                  : 'text-slate-500 dark:text-slate-400'
              )}
            >
              {item.label}
              {isActive && (
                <span className="absolute bottom-0 inset-x-2 h-0.5 bg-red-700 dark:bg-red-400" />
              )}
            </button>
          );
        })}
      </nav>

      {/* Active Workspace */}
      <main className="flex-1 flex flex-col min-h-0 overflow-hidden">
        {activeTab === 'chat' && (
          <ChatView
            threads={threads}
            activeThreadId={activeThread.id}
            messages={messages}
            isLoading={isLoading}
            onSelectThread={setActiveThreadId}
            onNewThread={handleNewThread}
            onDeleteThread={handleDeleteThread}
            onSend={handleSend}
            onStop={handleStop}
            onRetryLast={handleRetryLast}
            pendingPrompt={pendingPrompt}
            pendingLessonId={pendingLessonId}
            onConsumePendingPrompt={handleConsumePendingPrompt}
          />
        )}

        {activeTab === 'lessons' && (
          <LessonsView
            dataset={geoDataset}
            isLoading={geoLoading}
            loadError={geoError}
            isDark={isDark}
            onAskAILesson={handleAskAILesson}
            onCreateQuizForLesson={handleCreateQuizForLesson}
          />
        )}

        {activeTab === 'provinces' && (
          <ProvincesView dataset={geoDataset} onAskAI={handleAskAIFromOtherTab} />
        )}

        {activeTab === 'skills' && (
          <SkillsLabView onAskAI={handleAskAIFromOtherTab} isDark={isDark} />
        )}

        {activeTab === 'quiz' && (
          <QuizView
            lessons={allLessons}
            preselectedLessonId={preselectedQuizLessonId}
            onClearPreselectedLesson={() => setPreselectedQuizLessonId(null)}
            history={quizHistory}
            onSaveHistory={(entry) =>
              setQuizHistory((prev) => [entry, ...prev].slice(0, 30))
            }
            onClearHistory={() => setQuizHistory([])}
            onAskAI={handleAskAIFromOtherTab}
          />
        )}
      </main>
    </div>
  );
}
