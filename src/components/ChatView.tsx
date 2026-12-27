import React, { useState, useRef, useEffect } from 'react';
import {
  ArrowUp,
  Check,
  Copy,
  Download,
  File as LucideFile,
  FileText,
  History,
  Image as ImageIcon,
  MessageSquarePlus,
  PanelLeftClose,
  PanelLeftOpen,
  Paperclip,
  RotateCcw,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { STARTER_TOPICS } from '../data/geographyData';
import type { AttachedFile, ChatThread, Message } from '../types';
import { cn } from '../utils/cn';
import topoBannerUrl from '../assets/images/vietnam_topo_banner_1798381571715.jpg';

interface ChatViewProps {
  threads: ChatThread[];
  activeThreadId: string;
  messages: Message[];
  isLoading: boolean;
  onSelectThread: (id: string) => void;
  onNewThread: () => void;
  onDeleteThread: (id: string) => void;
  onSend: (text: string, attachedFile?: AttachedFile | null, lessonId?: string) => void;
  onStop: () => void;
  onRetryLast: () => void;
  pendingPrompt?: string | null;
  pendingLessonId?: string | null;
  onConsumePendingPrompt?: () => void;
}

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10MB

function formatRelativeTime(timestamp: number): string {
  const diffSec = Math.floor((Date.now() - timestamp) / 1000);
  if (diffSec < 60) return 'Vừa xong';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} phút trước`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} giờ trước`;
  const d = new Date(timestamp);
  return `${d.getDate()}/${d.getMonth() + 1}`;
}

export function ChatView({
  threads,
  activeThreadId,
  messages,
  isLoading,
  onSelectThread,
  onNewThread,
  onDeleteThread,
  onSend,
  onStop,
  onRetryLast,
  pendingPrompt,
  pendingLessonId,
  onConsumePendingPrompt,
}: ChatViewProps) {
  const [input, setInput] = useState('');
  const [selectedFile, setSelectedFile] = useState<AttachedFile | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(() => threads.length > 1);
  const [mobileHistoryOpen, setMobileHistoryOpen] = useState(false);
  const [bannerError, setBannerError] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  useEffect(() => {
    if (pendingPrompt) {
      onSend(pendingPrompt, null, pendingLessonId || undefined);
      onConsumePendingPrompt?.();
    }
  }, [pendingPrompt, pendingLessonId, onSend, onConsumePendingPrompt]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [input]);

  const validateAndSetFile = (file: File) => {
    setFileError(null);
    if (file.size > MAX_FILE_SIZE_BYTES) {
      setFileError('Tệp vượt quá giới hạn 10 MB. Vui lòng chọn tệp nhẹ hơn hoặc nén ảnh.');
      return;
    }

    const fileType = file.type;
    const lowerName = file.name.toLowerCase();

    if (fileType.startsWith('image/')) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setSelectedFile({
          file,
          preview: reader.result as string,
          type: 'image',
        });
      };
      reader.readAsDataURL(file);
    } else if (fileType === 'application/pdf' || lowerName.endsWith('.pdf')) {
      setSelectedFile({ file, type: 'pdf' });
    } else if (
      fileType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
      lowerName.endsWith('.docx')
    ) {
      setSelectedFile({ file, type: 'word' });
    } else if (fileType === 'application/msword' || lowerName.endsWith('.doc')) {
      setFileError('Định dạng .doc cũ chưa được hỗ trợ trực tiếp. Vui lòng lưu lại thành .docx hoặc PDF.');
    } else {
      setFileError('Chỉ hỗ trợ tệp ảnh (PNG, JPG, WEBP), PDF hoặc Word (.docx).');
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) validateAndSetFile(file);
  };

  const removeSelectedFile = () => {
    setSelectedFile(null);
    setFileError(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if ((!input.trim() && !selectedFile) || isLoading) return;
    onSend(input.trim(), selectedFile);
    setInput('');
    setSelectedFile(null);
    setFileError(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleExportThread = () => {
    if (messages.length === 0) return;
    const active = threads.find((t) => t.id === activeThreadId);
    const title = active?.title || 'Ghi chu Dia li 12';
    const content = [
      `ÔN ĐỊA LÍ 12 - THẦY KSOR GÉ`,
      `Chủ đề: ${title}`,
      `Ngày xuất: ${new Date().toLocaleString('vi-VN')}`,
      `Zalo liên hệ Thầy Gé: 0383752789`,
      '----------------------------------------',
      '',
      ...messages.map((m) => {
        const sender = m.role === 'user' ? 'Học sinh' : 'Trợ lý Thầy Ksor Gé';
        const attach = m.fileName ? ` [Đính kèm: ${m.fileName}]` : m.image ? ' [Đính kèm: Hình ảnh]' : '';
        return `### ${sender}${attach}\n${m.content}\n`;
      }),
    ].join('\n');

    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `dia-li-12-${Date.now()}.txt`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    if (e.currentTarget === e.target) setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) validateAndSetFile(file);
  };

  const isEmptyWelcome = messages.length === 0;

  return (
    <div
      className="flex-1 flex min-h-0 relative overflow-hidden"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {/* Drag & Drop Overlay */}
      {isDragging && (
        <div className="absolute inset-0 z-40 bg-primary/10 dark:bg-blue-950/60 backdrop-blur-[2px] flex items-center justify-center p-6 pointer-events-none">
          <div className="bg-white dark:bg-slate-900 border-2 border-dashed border-primary dark:border-blue-400 rounded-2xl px-8 py-10 text-center shadow-lg">
            <Paperclip className="w-8 h-8 text-primary dark:text-blue-400 mx-auto mb-3" />
            <p className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Thả ảnh, PDF hoặc file Word (.docx) vào đây
            </p>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Dung lượng tối đa 10 MB
            </p>
          </div>
        </div>
      )}

      {/* Desktop History Sidebar */}
      <aside
        className={cn(
          'hidden lg:flex flex-col shrink-0 bg-white dark:bg-[#141a23] border-r border-slate-200 dark:border-slate-800 transition-all duration-200',
          sidebarOpen ? 'w-72' : 'w-0 overflow-hidden border-r-0'
        )}
      >
        <div className="p-4 flex items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={onNewThread}
            className="flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-primary text-white text-sm font-medium hover:bg-primary-hover transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <MessageSquarePlus className="w-4 h-4" />
            <span>Cuộc trò chuyện mới</span>
          </button>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="p-2.5 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            title="Thu gọn lịch sử"
            aria-label="Thu gọn lịch sử"
          >
            <PanelLeftClose className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto thin-scrollbar p-3 space-y-1">
          <p className="px-2.5 pt-1 pb-2 text-xs font-medium text-slate-500 dark:text-slate-400">
            Lịch sử đã lưu ({threads.length})
          </p>
          {threads.map((thread) => {
            const isActive = thread.id === activeThreadId;
            return (
              <div
                key={thread.id}
                className={cn(
                  'group flex items-center gap-2 rounded-lg px-2.5 py-2 transition-colors',
                  isActive
                    ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/50 hover:text-slate-900 dark:hover:text-slate-200'
                )}
              >
                <button
                  type="button"
                  onClick={() => onSelectThread(thread.id)}
                  className="flex-1 min-w-0 text-left cursor-pointer"
                >
                  <p className="text-sm font-medium truncate">{thread.title}</p>
                  <p className="text-xs text-slate-400 dark:text-slate-500 tabular-nums mt-0.5">
                    {formatRelativeTime(thread.updatedAt)} · {thread.messages.length} tin
                  </p>
                </button>
                {threads.length > 1 && (
                  <button
                    type="button"
                    onClick={() => onDeleteThread(thread.id)}
                    className="opacity-0 group-hover:opacity-100 focus:opacity-100 p-1.5 rounded-md text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-white dark:hover:bg-slate-700 transition-all cursor-pointer"
                    title="Xóa cuộc trò chuyện"
                    aria-label="Xóa cuộc trò chuyện"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>

        <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-2.5 text-xs text-slate-500 dark:text-slate-400">
          <p className="leading-relaxed">
            Hội thoại được tự động ghi nhớ ngay trên thiết bị của bạn. Dữ liệu hành chính áp dụng 34 tỉnh/thành phố mới (01/07/2025).
          </p>
          {messages.length > 0 && (
            <button
              type="button"
              onClick={handleExportThread}
              className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 font-medium transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Tải ghi chú (.txt)</span>
            </button>
          )}
        </div>
      </aside>

      {/* Mobile History Drawer */}
      {mobileHistoryOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="absolute inset-0 bg-slate-900/40 backdrop-blur-[1px]"
            onClick={() => setMobileHistoryOpen(false)}
          />
          <div className="relative w-80 max-w-[85vw] bg-white dark:bg-[#141a23] h-full flex flex-col shadow-xl border-r border-slate-200 dark:border-slate-800">
            <div className="p-4 flex items-center justify-between border-b border-slate-200 dark:border-slate-800">
              <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Lịch sử ôn tập
              </span>
              <button
                type="button"
                onClick={() => setMobileHistoryOpen(false)}
                className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                aria-label="Đóng"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-3 border-b border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => {
                  onNewThread();
                  setMobileHistoryOpen(false);
                }}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-primary text-white text-sm font-medium cursor-pointer"
              >
                <MessageSquarePlus className="w-4 h-4" />
                <span>Cuộc trò chuyện mới</span>
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-3 space-y-1">
              {threads.map((thread) => (
                <div
                  key={thread.id}
                  className={cn(
                    'flex items-center gap-2 rounded-lg px-3 py-2.5',
                    thread.id === activeThreadId
                      ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100'
                      : 'text-slate-600 dark:text-slate-400'
                  )}
                >
                  <button
                    type="button"
                    onClick={() => {
                      onSelectThread(thread.id);
                      setMobileHistoryOpen(false);
                    }}
                    className="flex-1 min-w-0 text-left cursor-pointer"
                  >
                    <p className="text-sm font-medium truncate">{thread.title}</p>
                    <p className="text-xs text-slate-400 tabular-nums mt-0.5">
                      {formatRelativeTime(thread.updatedAt)} · {thread.messages.length} tin
                    </p>
                  </button>
                  {threads.length > 1 && (
                    <button
                      type="button"
                      onClick={() => onDeleteThread(thread.id)}
                      className="p-2 text-slate-400 hover:text-red-600 cursor-pointer"
                      aria-label="Xóa"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Main Conversation Column */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0 bg-[#f4f6f9] dark:bg-[#0c1118]">
        {/* Subtle conversation toolbar */}
        <div className="px-4 sm:px-6 py-2.5 border-b border-slate-200/80 dark:border-slate-800/80 bg-white/85 dark:bg-[#141a23]/85 backdrop-blur-sm flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            {!sidebarOpen && (
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                className="hidden lg:inline-flex p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                title="Mở lịch sử trò chuyện"
                aria-label="Mở lịch sử trò chuyện"
              >
                <PanelLeftOpen className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setMobileHistoryOpen(true)}
              className="lg:hidden inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <History className="w-3.5 h-3.5" />
              <span>Lịch sử ({threads.length})</span>
            </button>
            <span className="text-xs sm:text-sm font-medium text-slate-600 dark:text-slate-300 truncate">
              {threads.find((t) => t.id === activeThreadId)?.title || 'Cuộc trò chuyện mới'}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0 text-xs text-slate-500 dark:text-slate-400">
            <span className="hidden sm:inline">34 tỉnh/thành · 6 vùng kinh tế</span>
            {messages.length > 0 && (
              <button
                type="button"
                onClick={handleExportThread}
                className="lg:hidden inline-flex items-center gap-1 p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                title="Tải ghi chú"
                aria-label="Tải ghi chú"
              >
                <Download className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onNewThread}
              className="lg:hidden inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-primary text-white text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
            >
              <MessageSquarePlus className="w-3.5 h-3.5" />
              <span>Mới</span>
            </button>
          </div>
        </div>

        {/* Messages / Welcome scroll container */}
        <div className="flex-1 overflow-y-auto thin-scrollbar px-4 sm:px-6 lg:px-10 py-6">
          {isEmptyWelcome ? (
            <div className="max-w-4xl mx-auto py-2 sm:py-6 space-y-8">
              {/* Welcome Hero Card */}
              <div className="relative rounded-2xl overflow-hidden bg-white dark:bg-[#141a23] border border-slate-200 dark:border-slate-800">
                {!bannerError ? (
                  <img
                    src={topoBannerUrl}
                    alt="Bản đồ địa hình Việt Nam phong cách bản vẽ biên tập"
                    referrerPolicy="no-referrer"
                    onError={() => setBannerError(true)}
                    className="hidden sm:block absolute inset-y-0 right-0 h-full w-3/5 object-cover object-right opacity-90 dark:opacity-20 pointer-events-none select-none"
                  />
                ) : (
                  <div className="hidden sm:block absolute inset-y-0 right-0 w-1/2 bg-gradient-to-l from-slate-100 to-transparent dark:from-slate-800/40 pointer-events-none" />
                )}
                <div className="hidden sm:block absolute inset-y-0 right-0 w-3/5 bg-gradient-to-r from-white via-white/80 to-transparent dark:from-[#141a23] dark:via-[#141a23]/85 pointer-events-none" />

                <div className="relative z-10 p-6 sm:p-10 max-w-xl">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-3">
                    Ôn thi tốt nghiệp THPT · Cập nhật sáp nhập 01/07/2025
                  </p>
                  <h2 className="font-serif text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100 leading-tight [text-wrap:balance]">
                    Hỏi đáp kiến thức, tính toán và giải đề Địa lí 12
                  </h2>
                  <p className="mt-3 text-sm sm:text-[15px] text-slate-600 dark:text-slate-300 leading-relaxed">
                    Gửi câu hỏi bằng văn bản hoặc đính kèm ảnh chụp đề bài, file PDF và Word (.docx). Toàn bộ câu trả lời áp dụng chuẩn cơ cấu 34 tỉnh/thành phố và 6 vùng kinh tế - xã hội mới.
                  </p>
                  <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-500 dark:text-slate-400">
                    <span>Hỗ trợ Ảnh, PDF, Word (.docx)</span>
                    <span aria-hidden="true">·</span>
                    <span>Tự động lưu lịch sử</span>
                    <span aria-hidden="true">·</span>
                    <a
                      href="https://zalo.me/0383752789"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-primary dark:text-blue-400 hover:underline font-medium"
                    >
                      Zalo thầy Gé: 0383752789
                    </a>
                  </div>
                </div>
              </div>

              {/* Starter Topics Grid */}
              <div>
                <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-3">
                  Chọn nhanh chủ đề ôn tập
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {STARTER_TOPICS.map((topic) => (
                    <button
                      key={topic.id}
                      type="button"
                      onClick={() => onSend(topic.prompt, null)}
                      className="text-left p-4 sm:p-5 rounded-xl bg-white dark:bg-[#141a23] border border-slate-200/90 dark:border-slate-800 hover:border-primary/60 dark:hover:border-blue-500/60 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                    >
                      <p className="text-sm sm:text-[15px] font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                        {topic.title}
                      </p>
                      <p className="mt-1.5 text-xs sm:text-[13px] text-slate-500 dark:text-slate-400 leading-relaxed">
                        {topic.summary}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="max-w-3xl mx-auto space-y-6 pb-4">
              {messages.map((message, index) => {
                const isUser = message.role === 'user';
                const isLast = index === messages.length - 1;
                return (
                  <div
                    key={message.id}
                    className={cn(
                      'flex flex-col',
                      isUser ? 'items-end' : 'items-start'
                    )}
                  >
                    <div className="flex items-center gap-2 mb-1.5 px-1 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-medium">
                        {isUser ? 'Bạn' : 'Trợ lý thầy Ksor Gé'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {new Date(message.timestamp).toLocaleTimeString('vi-VN', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>

                    <div
                      className={cn(
                        'max-w-[92%] sm:max-w-[85%] rounded-2xl px-5 py-4',
                        isUser
                          ? 'bg-primary text-white rounded-tr-sm'
                          : message.isError
                            ? 'bg-red-50 dark:bg-red-950/40 text-red-900 dark:text-red-200 border border-red-200 dark:border-red-900 rounded-tl-sm'
                            : 'bg-white dark:bg-[#141a23] text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-800 rounded-tl-sm'
                      )}
                    >
                      {message.image && (
                        <div className="mb-3 rounded-lg overflow-hidden border border-white/20">
                          <img
                            src={message.image}
                            alt="Hình ảnh câu hỏi đã tải lên"
                            className="max-h-72 w-auto object-contain"
                            referrerPolicy="no-referrer"
                          />
                        </div>
                      )}

                      {message.fileName && (
                        <div
                          className={cn(
                            'mb-3 flex items-center gap-3 p-3 rounded-lg border',
                            isUser
                              ? 'bg-white/10 border-white/20'
                              : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700'
                          )}
                        >
                          {message.fileType === 'pdf' ? (
                            <FileText className="w-5 h-5 shrink-0" />
                          ) : (
                            <LucideFile className="w-5 h-5 shrink-0" />
                          )}
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-semibold truncate">{message.fileName}</p>
                            <p className="text-[11px] opacity-75">
                              {message.fileType === 'pdf' ? 'Tài liệu PDF' : 'Tài liệu Word (.docx)'}
                            </p>
                          </div>
                        </div>
                      )}

                      {message.content ? (
                        <div
                          className={cn(
                            'markdown-body',
                            isUser && 'markdown-body-user text-white'
                          )}
                        >
                          <Markdown remarkPlugins={[remarkGfm]}>{message.content}</Markdown>
                        </div>
                      ) : (
                        !isUser && isLoading && isLast && (
                          <span className="text-sm text-slate-500 dark:text-slate-400">
                            Đang phân tích và soạn lời giải...
                          </span>
                        )
                      )}
                    </div>

                    {/* Message Actions */}
                    {!isUser && message.content && (
                      <div className="flex items-center gap-2 mt-1.5 px-1">
                        <button
                          type="button"
                          onClick={() => handleCopy(message.id, message.content)}
                          className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 py-1 px-2 rounded-md hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                        >
                          {copiedId === message.id ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                              <span className="text-emerald-700 dark:text-emerald-400">Đã sao chép</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              <span>Sao chép</span>
                            </>
                          )}
                        </button>
                        {isLast && !isLoading && (
                          <button
                            type="button"
                            onClick={onRetryLast}
                            className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 py-1 px-2 rounded-md hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Trả lời lại</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
              <div ref={messagesEndRef} />
            </div>
          )}
        </div>

        {/* Composer */}
        <div className="px-4 sm:px-6 lg:px-10 pt-3 pb-4 bg-white dark:bg-[#141a23] border-t border-slate-200 dark:border-slate-800 shrink-0">
          <div className="max-w-3xl mx-auto">
            {fileError && (
              <div className="mb-2.5 flex items-center justify-between gap-2 px-3.5 py-2 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
                <span>{fileError}</span>
                <button
                  type="button"
                  onClick={() => setFileError(null)}
                  className="p-0.5 hover:bg-red-100 dark:hover:bg-red-900/60 rounded cursor-pointer"
                  aria-label="Đóng thông báo lỗi"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {selectedFile && (
              <div className="mb-3 flex items-center gap-3 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 max-w-sm">
                {selectedFile.type === 'image' && selectedFile.preview ? (
                  <img
                    src={selectedFile.preview}
                    alt="Xem trước ảnh tải lên"
                    className="h-12 w-12 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="h-12 w-12 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-center shrink-0 text-slate-700 dark:text-slate-200">
                    {selectedFile.type === 'pdf' ? (
                      <FileText className="w-5 h-5 text-red-600 dark:text-red-400" />
                    ) : (
                      <LucideFile className="w-5 h-5 text-blue-700 dark:text-blue-400" />
                    )}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
                    {selectedFile.file.name}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    {(selectedFile.file.size / 1024).toFixed(0)} KB ·{' '}
                    {selectedFile.type === 'image'
                      ? 'Ảnh'
                      : selectedFile.type === 'pdf'
                        ? 'PDF'
                        : 'Word'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={removeSelectedFile}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-slate-200/70 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                  aria-label="Xóa tệp đính kèm"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            <form
              onSubmit={handleSubmit}
              className="flex items-end gap-2 bg-slate-50 dark:bg-[#0c1118] border border-slate-300 dark:border-slate-700 rounded-2xl p-2 focus-within:border-primary dark:focus-within:border-blue-500 transition-colors"
            >
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2.5 rounded-xl text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors shrink-0 cursor-pointer text-xs font-medium whitespace-nowrap"
                title="Đính kèm ảnh, PDF hoặc Word (.docx)"
                aria-label="Đính kèm ảnh, PDF hoặc Word"
              >
                <ImageIcon className="w-4 h-4 shrink-0" />
                <span className="hidden sm:inline">Ảnh / file</span>
              </button>
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileChange}
                accept="image/*,application/pdf,.docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                className="hidden"
              />

              <textarea
                ref={textareaRef}
                rows={1}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Nhập câu hỏi Địa lí 12 hoặc thả ảnh, PDF, Word (.docx)..."
                className="flex-1 bg-transparent py-2.5 px-1 text-[15px] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none resize-none max-h-40 leading-snug"
              />

              {isLoading ? (
                <button
                  type="button"
                  onClick={onStop}
                  className="p-2.5 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:opacity-90 transition-opacity shrink-0 cursor-pointer"
                  title="Dừng trả lời"
                  aria-label="Dừng trả lời"
                >
                  <Square className="w-4 h-4 fill-current" />
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!input.trim() && !selectedFile}
                  className="p-2.5 rounded-xl bg-primary text-white hover:bg-primary-hover disabled:opacity-40 disabled:cursor-not-allowed transition-colors shrink-0 cursor-pointer"
                  title="Gửi câu hỏi"
                  aria-label="Gửi câu hỏi"
                >
                  <ArrowUp className="w-5 h-5" />
                </button>
              )}
            </form>

            <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-slate-400 dark:text-slate-500 px-1">
              <span>Enter để gửi · Shift + Enter xuống dòng</span>
              <span className="hidden sm:inline">Thiết kế bởi thầy Ksor Gé</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
