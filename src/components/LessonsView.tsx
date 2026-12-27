import React, { useMemo, useState, useRef, useEffect } from 'react';
import {
  AlertTriangle,
  BookOpen,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  List,
  MessageSquare,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type {
  ChartData,
  ContentSection,
  DataTable,
  Geo12Dataset,
  LessonWithChapter,
} from '../utils/diaLy12Helpers';
import {
  getAllLessons,
  getDataQualityNotesForLesson,
  normalizeVietnamese,
} from '../utils/diaLy12Helpers';
import { cn } from '../utils/cn';

interface LessonsViewProps {
  dataset: Geo12Dataset | null;
  isLoading: boolean;
  loadError: string | null;
  isDark: boolean;
  onAskAILesson: (lesson: LessonWithChapter, prompt: string) => void;
  onCreateQuizForLesson: (lesson: LessonWithChapter) => void;
}

function TableBlock({ table }: { table: DataTable }) {
  return (
    <div className="my-4 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-white dark:bg-[#141a23]">
      <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/50">
        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 leading-snug">
          {table.title}
          {table.unit && (
            <span className="font-normal text-xs text-slate-500 dark:text-slate-400">
              {' '}
              (Đơn vị: {table.unit})
            </span>
          )}
        </p>
        {table.source && (
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Nguồn: {table.source}
          </p>
        )}
      </div>
      <div className="overflow-x-auto thin-scrollbar">
        <table className="w-full text-xs sm:text-sm text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 text-xs font-semibold text-slate-700 dark:text-slate-300">
              {table.columns.map((col) => (
                <th key={col} className="py-2.5 px-3.5 whitespace-nowrap">
                  {col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800">
            {table.rows.map((row, rIdx) => (
              <tr
                key={rIdx}
                className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
              >
                {table.columns.map((col, cIdx) => {
                  const val = row[col];
                  const isNumeric = typeof val === 'number';
                  return (
                    <td
                      key={col}
                      className={cn(
                        'py-2.5 px-3.5 align-top',
                        cIdx === 0
                          ? 'font-medium text-slate-900 dark:text-slate-100'
                          : 'text-slate-700 dark:text-slate-300',
                        isNumeric && 'font-mono tabular-nums whitespace-nowrap'
                      )}
                    >
                      {val === null || val === undefined || val === ''
                        ? '—'
                        : isNumeric
                          ? new Intl.NumberFormat('vi-VN', {
                              maximumFractionDigits: 2,
                            }).format(val)
                          : val}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {table.note && (
        <p className="px-4 py-2.5 border-t border-slate-200/80 dark:border-slate-800 text-xs text-amber-800 dark:text-amber-300 bg-amber-50/60 dark:bg-amber-950/30">
          Ghi chú: {table.note}
        </p>
      )}
    </div>
  );
}

function ChartBlock({ chart, isDark }: { chart: ChartData; isDark: boolean }) {
  const gridColor = isDark ? '#2d3748' : '#e2e8f0';
  const tickColor = isDark ? '#94a3b8' : '#475569';
  const tooltipStyle = {
    backgroundColor: isDark ? '#141a23' : '#ffffff',
    borderColor: isDark ? '#334155' : '#e2e8f0',
    color: isDark ? '#f1f5f9' : '#0f172a',
    fontSize: '12px',
    borderRadius: '8px',
  };

  return (
    <div className="my-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141a23] p-4 sm:p-5 space-y-3">
      <div>
        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 leading-snug">
          {chart.title}
        </p>
        {chart.source && (
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Nguồn: {chart.source}
          </p>
        )}
      </div>
      <div className="h-[280px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={chart.series}>
            <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
            <XAxis dataKey="year" tick={{ fill: tickColor, fontSize: 12 }} />
            <YAxis
              yAxisId="left"
              tick={{ fill: tickColor, fontSize: 12 }}
              width={56}
            />
            <YAxis
              yAxisId="right"
              orientation="right"
              tick={{ fill: tickColor, fontSize: 12 }}
              tickFormatter={(v) => `${v}%`}
              width={48}
            />
            <Tooltip contentStyle={tooltipStyle} />
            <Legend wrapperStyle={{ fontSize: '12px' }} />
            <Bar
              yAxisId="left"
              dataKey="totalTrillionVND"
              name="Tổng mức bán lẻ (nghìn tỉ đồng)"
              fill="#1e3a8a"
              radius={[6, 6, 0, 0]}
            />
            <Line
              yAxisId="right"
              type="monotone"
              dataKey="growthPercent"
              name="Tốc độ tăng (%)"
              stroke="#b91c1c"
              strokeWidth={2.5}
              dot={{ r: 4 }}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

function SectionRenderer({
  section,
  depth = 0,
  isDark,
}: {
  section: ContentSection;
  depth?: number;
  isDark: boolean;
}) {
  const HeadingTag = depth === 0 ? 'h3' : depth === 1 ? 'h4' : 'h5';
  const headingClass =
    depth === 0
      ? 'font-serif text-xl font-bold text-slate-900 dark:text-slate-100 pb-2 border-b border-slate-200 dark:border-slate-800'
      : depth === 1
        ? 'text-base font-semibold text-slate-900 dark:text-slate-100'
        : 'text-sm font-semibold text-slate-800 dark:text-slate-200';

  return (
    <div className={cn(depth === 0 ? 'space-y-4' : 'space-y-2.5')}>
      <div className="flex flex-wrap items-baseline gap-2">
        <HeadingTag className={headingClass}>{section.heading}</HeadingTag>
        {section.isSelfStudy && (
          <span className="text-xs italic text-slate-500 dark:text-slate-400">
            (Tự học thêm)
          </span>
        )}
      </div>

      {section.summary && (
        <p className="text-sm sm:text-[15px] text-slate-700 dark:text-slate-300 leading-relaxed">
          {section.summary}
        </p>
      )}

      {section.items && section.items.length > 0 && (
        <ul className="list-disc pl-5 space-y-2 text-sm sm:text-[15px] text-slate-700 dark:text-slate-300 leading-relaxed">
          {section.items.map((item, idx) => (
            <li key={idx}>{item}</li>
          ))}
        </ul>
      )}

      {section.subItems && section.subItems.length > 0 && (
        <div className="space-y-3 pt-1">
          {section.subItems.map((group, idx) => (
            <div
              key={idx}
              className="rounded-xl bg-slate-50 dark:bg-[#0c1118] border border-slate-200/80 dark:border-slate-800 p-4 space-y-2"
            >
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {group.label}
              </p>
              <ul className="list-disc pl-5 space-y-1.5 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                {group.points.map((pt, pIdx) => (
                  <li key={pIdx}>{pt}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}

      {section.tables?.map((tb) => (
        <TableBlock key={tb.id} table={tb} />
      ))}

      {section.charts?.map((chart) => (
        <ChartBlock key={chart.id} chart={chart} isDark={isDark} />
      ))}

      {section.subSections && section.subSections.length > 0 && (
        <div className={cn('space-y-5', depth === 0 ? 'pt-1' : 'pl-3 sm:pl-4 border-l border-slate-200 dark:border-slate-800')}>
          {section.subSections.map((sub, idx) => (
            <SectionRenderer key={idx} section={sub} depth={depth + 1} isDark={isDark} />
          ))}
        </div>
      )}
    </div>
  );
}

export function LessonsView({
  dataset,
  isLoading,
  loadError,
  isDark,
  onAskAILesson,
  onCreateQuizForLesson,
}: LessonsViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeLessonId, setActiveLessonId] = useState<string>('bai-1');
  const [mobileListOpen, setMobileListOpen] = useState(false);
  const [revealedPrompts, setRevealedPrompts] = useState<Record<string, boolean>>({});
  const articleScrollRef = useRef<HTMLDivElement>(null);

  const allLessons = useMemo(() => (dataset ? getAllLessons(dataset) : []), [dataset]);

  const filteredChapterGroups = useMemo(() => {
    if (!dataset) return [];
    const q = normalizeVietnamese(searchQuery);
    return dataset.chapters
      .map((ch) => ({
        chapter: ch,
        lessons: ch.lessons
          .map((l) => ({
            ...l,
            chapterId: ch.id,
            chapterTitle: ch.title,
            chapterNumber: ch.number,
          }))
          .filter((l) => {
            if (!q) return true;
            const hay = normalizeVietnamese(
              [
                l.title,
                ch.title,
                ...l.keywords,
                JSON.stringify(l.sections),
                JSON.stringify(l.extensionNotes || []),
              ].join(' ')
            );
            return hay.includes(q);
          }),
      }))
      .filter((g) => g.lessons.length > 0);
  }, [dataset, searchQuery]);

  const activeLesson = useMemo(() => {
    if (allLessons.length === 0) return null;
    return allLessons.find((l) => l.id === activeLessonId) || allLessons[0];
  }, [allLessons, activeLessonId]);

  const activeIndex = useMemo(() => {
    if (!activeLesson) return -1;
    return allLessons.findIndex((l) => l.id === activeLesson.id);
  }, [allLessons, activeLesson]);

  const qualityNotes = useMemo(() => {
    if (!dataset || !activeLesson) return [];
    return getDataQualityNotesForLesson(dataset, activeLesson.id);
  }, [dataset, activeLesson]);

  useEffect(() => {
    articleScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  }, [activeLessonId]);

  if (isLoading) {
    return (
      <div className="flex-1 flex items-center justify-center bg-[#f4f6f9] dark:bg-[#0c1118] p-8">
        <div className="text-center space-y-2">
          <BookOpen className="w-7 h-7 text-primary dark:text-blue-400 mx-auto" />
          <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
            Đang tải kho 25 bài học Địa lí 12...
          </p>
        </div>
      </div>
    );
  }

  if (loadError || !dataset || !activeLesson) {
    return (
      <div className="flex-1 flex items-center justify-center bg-[#f4f6f9] dark:bg-[#0c1118] p-8">
        <div className="max-w-md text-center rounded-2xl bg-white dark:bg-[#141a23] border border-slate-200 dark:border-slate-800 p-6 space-y-2">
          <p className="text-sm font-semibold text-red-700 dark:text-red-400">
            {loadError || 'Không tìm thấy dữ liệu bài học.'}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Vui lòng tải lại trang để thử lại.
          </p>
        </div>
      </div>
    );
  }

  const prevLesson = activeIndex > 0 ? allLessons[activeIndex - 1] : null;
  const nextLesson = activeIndex >= 0 && activeIndex < allLessons.length - 1 ? allLessons[activeIndex + 1] : null;

  const renderLessonSidebarList = (onPick?: () => void) => (
    <div className="flex flex-col h-full min-h-0">
      <div className="p-3.5 border-b border-slate-200 dark:border-slate-800 space-y-2.5 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
            {dataset.metadata.totalChapters} chương · {dataset.metadata.totalLessons} bài học
          </span>
          {onPick && (
            <button
              type="button"
              onClick={onPick}
              className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              aria-label="Đóng danh sách bài"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm bài học, từ khóa..."
            className="w-full pl-9 pr-8 py-2 rounded-lg bg-slate-50 dark:bg-[#0c1118] border border-slate-300 dark:border-slate-700 text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-primary dark:focus:border-blue-500"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              aria-label="Xóa từ khóa tìm kiếm"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto thin-scrollbar p-3 space-y-5">
        {filteredChapterGroups.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400 px-2 py-6 text-center">
            Không tìm thấy bài học khớp với "{searchQuery}".
          </p>
        ) : (
          filteredChapterGroups.map(({ chapter, lessons }) => (
            <div key={chapter.id} className="space-y-1">
              <p className="px-2 pb-1 text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                {chapter.title}
              </p>
              {lessons.map((lesson) => {
                const isActive = lesson.id === activeLesson.id;
                return (
                  <button
                    key={lesson.id}
                    type="button"
                    onClick={() => {
                      setActiveLessonId(lesson.id);
                      onPick?.();
                    }}
                    className={cn(
                      'w-full text-left px-2.5 py-2 rounded-lg text-xs sm:text-[13px] leading-snug transition-colors cursor-pointer',
                      isActive
                        ? 'bg-primary text-white font-medium'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70'
                    )}
                  >
                    {lesson.title}
                  </button>
                );
              })}
            </div>
          ))
        )}
      </div>
    </div>
  );

  return (
    <div className="flex-1 flex min-h-0 overflow-hidden bg-[#f4f6f9] dark:bg-[#0c1118]">
      {/* Desktop Lesson Sidebar */}
      <aside className="hidden lg:flex flex-col w-80 shrink-0 bg-white dark:bg-[#141a23] border-r border-slate-200 dark:border-slate-800 min-h-0">
        {renderLessonSidebarList()}
      </aside>

      {/* Mobile Drawer */}
      {mobileListOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="absolute inset-0 bg-slate-900/40 backdrop-blur-[1px]"
            onClick={() => setMobileListOpen(false)}
          />
          <div className="relative w-80 max-w-[88vw] bg-white dark:bg-[#141a23] h-full shadow-xl border-r border-slate-200 dark:border-slate-800">
            {renderLessonSidebarList(() => setMobileListOpen(false))}
          </div>
        </div>
      )}

      {/* Main Reader Pane */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0">
        {/* Compact Reader Toolbar */}
        <div className="px-4 sm:px-6 py-2.5 border-b border-slate-200/80 dark:border-slate-800 bg-white/90 dark:bg-[#141a23]/90 backdrop-blur-sm flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileListOpen(true)}
              className="lg:hidden inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 shrink-0 whitespace-nowrap cursor-pointer"
            >
              <List className="w-3.5 h-3.5" />
              <span>Danh sách bài</span>
            </button>
            <span className="text-xs sm:text-sm font-medium text-slate-500 dark:text-slate-400 truncate">
              {activeLesson.chapterTitle}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() =>
                onAskAILesson(
                  activeLesson,
                  `Hãy tóm tắt trọng tâm cần nhớ và giải thích ngắn gọn những ý dễ nhầm trong "${activeLesson.title}".`
                )
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors whitespace-nowrap cursor-pointer"
            >
              <MessageSquare className="w-3.5 h-3.5 text-primary dark:text-blue-400" />
              <span className="hidden sm:inline">Hỏi AI bài này</span>
              <span className="sm:hidden">Hỏi AI</span>
            </button>
            <button
              type="button"
              onClick={() => onCreateQuizForLesson(activeLesson)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary text-white text-xs font-semibold hover:bg-primary-hover transition-colors whitespace-nowrap cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Tạo đề bài này</span>
              <span className="sm:hidden">Tạo đề</span>
            </button>
          </div>
        </div>

        {/* Scrollable Article Content */}
        <div ref={articleScrollRef} className="flex-1 overflow-y-auto thin-scrollbar">
          <article className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-10 py-6 sm:py-8 space-y-8">
            {/* Lesson Header */}
            <header className="space-y-3 pb-5 border-b border-slate-200 dark:border-slate-800">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {activeLesson.chapterTitle} · Cập nhật 2025–2026
              </p>
              <h2 className="font-serif text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100 leading-tight [text-wrap:balance]">
                {activeLesson.title}
              </h2>
              {activeLesson.keywords.length > 0 && (
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  Từ khóa: {activeLesson.keywords.join(' · ')}
                </p>
              )}
            </header>

            {/* Teacher Quality Review Note (if any) */}
            {qualityNotes.length > 0 && (
              <div className="rounded-xl bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-900/70 p-4 space-y-1.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-amber-900 dark:text-amber-200">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>Lưu ý rà soát số liệu từ tài liệu gốc</span>
                </div>
                {qualityNotes.map((note, idx) => (
                  <p key={idx} className="text-xs sm:text-sm text-amber-900/90 dark:text-amber-200/90 leading-relaxed">
                    <strong>{note.location}:</strong> {note.issue}
                  </p>
                ))}
              </div>
            )}

            {/* Main Sections */}
            <div className="rounded-2xl bg-white dark:bg-[#141a23] border border-slate-200/80 dark:border-slate-800 p-5 sm:p-8 space-y-8">
              {activeLesson.sections.map((section, idx) => (
                <SectionRenderer key={idx} section={section} isDark={isDark} />
              ))}
            </div>

            {/* Extension Notes (e.g., Nghị quyết 111/2025/UBTVQH15) */}
            {activeLesson.extensionNotes && activeLesson.extensionNotes.length > 0 && (
              <div className="space-y-4">
                {activeLesson.extensionNotes.map((ext, idx) => (
                  <section
                    key={idx}
                    className="rounded-2xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900/70 p-5 sm:p-7 space-y-4"
                  >
                    <div className="space-y-1">
                      <p className="text-xs font-semibold text-primary dark:text-blue-300">
                        Thông tin mở rộng mới
                      </p>
                      <h3 className="font-serif text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100 leading-snug">
                        {ext.title}
                      </h3>
                      {ext.legalBasis && (
                        <p className="text-xs text-slate-600 dark:text-slate-400">
                          Căn cứ: {ext.legalBasis}
                        </p>
                      )}
                      {ext.summary && (
                        <p className="pt-1 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                          {ext.summary}
                        </p>
                      )}
                    </div>

                    <div className="space-y-3">
                      {ext.details.map((d, dIdx) => (
                        <div key={dIdx} className="space-y-1.5">
                          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                            {d.label}
                          </p>
                          <ul className="list-disc pl-5 space-y-1 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                            {d.points.map((pt, pIdx) => (
                              <li key={pIdx}>{pt}</li>
                            ))}
                          </ul>
                        </div>
                      ))}
                    </div>
                  </section>
                ))}
              </div>
            )}

            {/* Practice Prompts with Revealable Map Answers */}
            {activeLesson.practicePrompts && activeLesson.practicePrompts.length > 0 && (
              <div className="space-y-3">
                {activeLesson.practicePrompts.map((prompt, idx) => {
                  const key = `${activeLesson.id}-${idx}`;
                  const isOpen = Boolean(revealedPrompts[key]);
                  return (
                    <section
                      key={key}
                      className="rounded-2xl bg-white dark:bg-[#141a23] border border-slate-200/80 dark:border-slate-800 p-5 space-y-3"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          Câu hỏi gợi ý: {prompt.question}
                        </p>
                        {prompt.suggestedAnswerFromMap && prompt.suggestedAnswerFromMap.length > 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              setRevealedPrompts((prev) => ({
                                ...prev,
                                [key]: !prev[key],
                              }))
                            }
                            className="inline-flex items-center gap-1 text-xs font-semibold text-primary dark:text-blue-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            {isOpen ? (
                              <>
                                <ChevronUp className="w-4 h-4" />
                                <span>Ẩn đáp án</span>
                              </>
                            ) : (
                              <>
                                <ChevronDown className="w-4 h-4" />
                                <span>Xem đáp án ({prompt.suggestedAnswerFromMap.length})</span>
                              </>
                            )}
                          </button>
                        )}
                      </div>

                      {isOpen && prompt.suggestedAnswerFromMap && (
                        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                          {prompt.suggestedAnswerFromMap.join(' · ')}
                        </div>
                      )}
                    </section>
                  );
                })}
              </div>
            )}

            {/* Prev / Next Lesson Navigation */}
            <nav className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              {prevLesson ? (
                <button
                  type="button"
                  onClick={() => setActiveLessonId(prevLesson.id)}
                  className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white dark:bg-[#141a23] border border-slate-200 dark:border-slate-800 hover:border-slate-400 dark:hover:border-slate-600 text-left max-w-[48%] transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4 text-slate-500 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-[11px] text-slate-400">Bài trước</p>
                    <p className="text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-200 truncate">
                      {prevLesson.title}
                    </p>
                  </div>
                </button>
              ) : (
                <div />
              )}

              {nextLesson ? (
                <button
                  type="button"
                  onClick={() => setActiveLessonId(nextLesson.id)}
                  className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white dark:bg-[#141a23] border border-slate-200 dark:border-slate-800 hover:border-slate-400 dark:hover:border-slate-600 text-right max-w-[48%] ml-auto transition-colors cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="text-[11px] text-slate-400">Bài tiếp theo</p>
                    <p className="text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-200 truncate">
                      {nextLesson.title}
                    </p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-500 shrink-0" />
                </button>
              ) : (
                <div />
              )}
            </nav>
          </article>
        </div>
      </div>
    </div>
  );
}
