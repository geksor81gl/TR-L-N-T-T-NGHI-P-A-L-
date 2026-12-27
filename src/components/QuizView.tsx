import React, { useState } from 'react';
import {
  CheckCircle2,
  Loader2,
  MessageSquare,
  RotateCcw,
  Sparkles,
  Trash2,
  XCircle,
} from 'lucide-react';
import { QUIZ_TOPICS, SAMPLE_QUESTIONS } from '../data/geographyData';
import { generateQuiz } from '../services/api';
import type { QuizHistoryEntry, QuizQuestion } from '../types';
import type { LessonWithChapter } from '../utils/diaLy12Helpers';
import { cn } from '../utils/cn';

interface QuizViewProps {
  lessons: LessonWithChapter[];
  preselectedLessonId?: string | null;
  onClearPreselectedLesson?: () => void;
  history: QuizHistoryEntry[];
  onSaveHistory: (entry: QuizHistoryEntry) => void;
  onClearHistory: () => void;
  onAskAI: (prompt: string, lessonId?: string) => void;
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D'];
const DIFFICULTIES = ['Nhận biết', 'Thông hiểu', 'Vận dụng'];
const COUNTS = [3, 5, 8, 10];

export function QuizView({
  lessons,
  preselectedLessonId,
  onClearPreselectedLesson,
  history,
  onSaveHistory,
  onClearHistory,
  onAskAI,
}: QuizViewProps) {
  const [sourceMode, setSourceMode] = useState<'topic' | 'lesson'>(
    preselectedLessonId ? 'lesson' : 'topic'
  );
  const [topic, setTopic] = useState(QUIZ_TOPICS[0]);
  const [selectedLessonId, setSelectedLessonId] = useState<string>(
    preselectedLessonId || lessons[0]?.id || 'bai-1'
  );
  const [difficulty, setDifficulty] = useState('Thông hiểu');
  const [count, setCount] = useState(5);

  React.useEffect(() => {
    if (preselectedLessonId) {
      setSourceMode('lesson');
      setSelectedLessonId(preselectedLessonId);
      setQuestions([]);
      setAnswers({});
      setCurrentIdx(0);
      setIsFinished(false);
      onClearPreselectedLesson?.();
    }
  }, [preselectedLessonId, onClearPreselectedLesson]);

  const activeLessonObj = lessons.find((l) => l.id === selectedLessonId) || lessons[0];
  const activeTopicLabel =
    sourceMode === 'lesson' && activeLessonObj ? activeLessonObj.title : topic;

  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [quizSource, setQuizSource] = useState<'ai' | 'sample'>('ai');
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isFinished, setIsFinished] = useState(false);

  const startSampleQuiz = () => {
    setError(null);
    setQuizSource('sample');
    setQuestions(SAMPLE_QUESTIONS);
    setAnswers({});
    setCurrentIdx(0);
    setIsFinished(false);
  };

  const handleGenerateAIQuiz = async () => {
    setError(null);
    setIsGenerating(true);
    try {
      const lessonId = sourceMode === 'lesson' && activeLessonObj ? activeLessonObj.id : undefined;
      const qs = await generateQuiz({
        topic: activeTopicLabel,
        difficulty,
        count,
        lessonId,
      });
      setQuizSource('ai');
      setQuestions(qs);
      setAnswers({});
      setCurrentIdx(0);
      setIsFinished(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tạo đề lúc này.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSelectAnswer = (qId: string, optionIdx: number) => {
    if (answers[qId] !== undefined) return;
    setAnswers((prev) => ({ ...prev, [qId]: optionIdx }));
  };

  const handleFinish = () => {
    const score = questions.reduce(
      (acc, q) => acc + (answers[q.id] === q.correctIndex ? 1 : 0),
      0
    );
    setIsFinished(true);
    onSaveHistory({
      id: `${Date.now()}`,
      topic: quizSource === 'sample' ? 'Bộ đề mẫu khởi động' : activeTopicLabel,
      difficulty: quizSource === 'sample' ? 'Tổng hợp' : difficulty,
      score,
      total: questions.length,
      completedAt: Date.now(),
      source: quizSource,
    });
  };

  const handleResetToSetup = () => {
    setQuestions([]);
    setAnswers({});
    setCurrentIdx(0);
    setIsFinished(false);
    setError(null);
  };

  const currentQuestion = questions[currentIdx];
  const answeredCount = Object.keys(answers).length;
  const currentScore = questions.reduce(
    (acc, q) => acc + (answers[q.id] === q.correctIndex ? 1 : 0),
    0
  );

  return (
    <div className="flex-1 overflow-y-auto thin-scrollbar bg-[#f4f6f9] dark:bg-[#0c1118]">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {questions.length === 0 ? (
          <>
            {/* Setup Header */}
            <div className="border-b border-slate-200 dark:border-slate-800 pb-6">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
                Trắc nghiệm theo chuẩn thi tốt nghiệp THPT · Dữ liệu 34 tỉnh/thành mới
              </p>
              <h2 className="font-serif text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100 leading-tight [text-wrap:balance]">
                Luyện đề nhanh & tạo câu hỏi bằng AI
              </h2>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Chọn chủ đề và mức độ để tạo đề luyện tập mới hoàn toàn, hoặc làm ngay bộ đề mẫu 6 câu khởi động.
              </p>
            </div>

            {error && (
              <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-sm text-red-700 dark:text-red-300">
                {error}
              </div>
            )}

            {/* Configurator */}
            <div className="rounded-xl bg-white dark:bg-[#141a23] border border-slate-200 dark:border-slate-800 p-6 space-y-6">
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="block text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Nội dung ôn tập
                  </label>
                  <div className="inline-flex items-center p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
                    <button
                      type="button"
                      onClick={() => setSourceMode('topic')}
                      className={cn(
                        'px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap',
                        sourceMode === 'topic'
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                          : 'text-slate-600 dark:text-slate-400'
                      )}
                    >
                      Theo chủ đề
                    </button>
                    <button
                      type="button"
                      onClick={() => setSourceMode('lesson')}
                      disabled={lessons.length === 0}
                      className={cn(
                        'px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50',
                        sourceMode === 'lesson'
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                          : 'text-slate-600 dark:text-slate-400'
                      )}
                    >
                      Theo bài học ({lessons.length})
                    </button>
                  </div>
                </div>

                {sourceMode === 'topic' ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {QUIZ_TOPICS.map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setTopic(t)}
                        className={cn(
                          'text-left px-4 py-2.5 rounded-lg border text-sm transition-colors cursor-pointer',
                          topic === t
                            ? 'bg-primary text-white border-primary font-medium'
                            : 'bg-slate-50 dark:bg-[#0c1118] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-500'
                        )}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="space-y-2">
                    <select
                      value={selectedLessonId}
                      onChange={(e) => setSelectedLessonId(e.target.value)}
                      className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-[#0c1118] border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-primary dark:focus:border-blue-500 cursor-pointer"
                    >
                      {lessons.map((l) => (
                        <option key={l.id} value={l.id}>
                          {l.chapterTitle} — {l.title}
                        </option>
                      ))}
                    </select>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Câu hỏi sẽ được tạo bám sát nội dung, bảng số liệu và thông tin cập nhật của bài học này.
                    </p>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div className="space-y-2.5">
                  <span className="block text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Mức độ câu hỏi
                  </span>
                  <div className="flex items-center gap-1.5 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
                    {DIFFICULTIES.map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setDifficulty(d)}
                        className={cn(
                          'flex-1 py-2 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer',
                          difficulty === d
                            ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                        )}
                      >
                        {d}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2.5">
                  <span className="block text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Số lượng câu
                  </span>
                  <div className="flex items-center gap-1.5 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
                    {COUNTS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setCount(c)}
                        className={cn(
                          'flex-1 py-2 rounded-md text-xs font-medium tabular-nums transition-colors cursor-pointer',
                          count === c
                            ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                        )}
                      >
                        {c} câu
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="pt-2 flex flex-col sm:flex-row gap-3">
                <button
                  type="button"
                  onClick={handleGenerateAIQuiz}
                  disabled={isGenerating}
                  className="flex-1 inline-flex items-center justify-center gap-2 py-3 px-5 rounded-lg bg-primary text-white text-sm font-semibold hover:bg-primary-hover disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {isGenerating ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Đang tạo đề...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      <span>Tạo đề mới bằng AI</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={startSampleQuiz}
                  disabled={isGenerating}
                  className="inline-flex items-center justify-center gap-2 py-3 px-5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0c1118] text-slate-800 dark:text-slate-200 text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <span>Làm bộ đề mẫu (6 câu)</span>
                </button>
              </div>
            </div>

            {/* Saved History */}
            {history.length > 0 && (
              <section className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Kết quả luyện tập gần đây
                  </h3>
                  <button
                    type="button"
                    onClick={onClearHistory}
                    className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-red-600 dark:text-slate-400 dark:hover:text-red-400 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Xóa lịch sử</span>
                  </button>
                </div>
                <div className="rounded-xl bg-white dark:bg-[#141a23] border border-slate-200 dark:border-slate-800 overflow-x-auto">
                  <table className="w-full text-sm text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-xs font-semibold text-slate-600 dark:text-slate-300">
                        <th className="py-2.5 px-4">Chủ đề</th>
                        <th className="py-2.5 px-4 hidden sm:table-cell">Mức độ</th>
                        <th className="py-2.5 px-4 text-right">Điểm số</th>
                        <th className="py-2.5 px-4 text-right hidden sm:table-cell">Ngày làm</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800">
                      {history.slice(0, 8).map((entry) => (
                        <tr key={entry.id}>
                          <td className="py-2.5 px-4 font-medium text-slate-900 dark:text-slate-100">
                            {entry.topic}
                          </td>
                          <td className="py-2.5 px-4 text-slate-500 dark:text-slate-400 hidden sm:table-cell">
                            {entry.difficulty}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums whitespace-nowrap">
                            {entry.score}/{entry.total}
                          </td>
                          <td className="py-2.5 px-4 text-right text-xs text-slate-500 dark:text-slate-400 tabular-nums hidden sm:table-cell whitespace-nowrap">
                            {new Date(entry.completedAt).toLocaleDateString('vi-VN')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}
          </>
        ) : isFinished ? (
          <div className="space-y-6">
            <div className="rounded-2xl bg-white dark:bg-[#141a23] border border-slate-200 dark:border-slate-800 p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
              <div>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Kết quả bài luyện tập · {quizSource === 'sample' ? 'Bộ đề mẫu' : topic}
                </p>
                <h2 className="mt-1 font-serif text-3xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                  {currentScore}/{questions.length} câu đúng ({Math.round((currentScore / questions.length) * 100)}%)
                </h2>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                  {currentScore === questions.length
                    ? 'Xuất sắc! Bạn nắm rất vững phần kiến thức này. Chúc bạn tiếp tục giữ vững phong độ cùng thầy Gé!'
                    : currentScore >= questions.length * 0.7
                      ? 'Làm tốt lắm! Xem lại các câu nhầm bên dưới để đạt điểm tối đa nhé.'
                      : 'Cố gắng thêm chút nữa nhé! Đọc kỹ giải thích từng câu hoặc bấm hỏi thầy AI để hiểu sâu hơn.'}
                </p>
              </div>
              <div className="flex flex-col sm:flex-row gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={handleResetToSetup}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-primary text-white text-sm font-semibold hover:bg-primary-hover transition-colors whitespace-nowrap cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Chọn đề khác</span>
                </button>
              </div>
            </div>

            <div className="space-y-4">
              {questions.map((q, idx) => {
                const picked = answers[q.id];
                const isCorrect = picked === q.correctIndex;
                return (
                  <div
                    key={q.id}
                    className="rounded-xl bg-white dark:bg-[#141a23] border border-slate-200 dark:border-slate-800 p-5 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 leading-relaxed">
                        Câu {idx + 1}: {q.question}
                      </p>
                      <span
                        className={cn(
                          'inline-flex items-center gap-1 text-xs font-semibold shrink-0 whitespace-nowrap',
                          isCorrect
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-red-700 dark:text-red-400'
                        )}
                      >
                        {isCorrect ? (
                          <>
                            <CheckCircle2 className="w-4 h-4" />
                            <span>Đúng</span>
                          </>
                        ) : (
                          <>
                            <XCircle className="w-4 h-4" />
                            <span>Sai</span>
                          </>
                        )}
                      </span>
                    </div>

                    <div className="text-xs sm:text-sm space-y-1 text-slate-600 dark:text-slate-300">
                      <p>
                        Đáp án đúng:{' '}
                        <strong className="text-emerald-700 dark:text-emerald-400">
                          {OPTION_LETTERS[q.correctIndex]}. {q.options[q.correctIndex]}
                        </strong>
                      </p>
                      {!isCorrect && picked !== undefined && (
                        <p>
                          Bạn đã chọn:{' '}
                          <strong className="text-red-700 dark:text-red-400">
                            {OPTION_LETTERS[picked]}. {q.options[picked]}
                          </strong>
                        </p>
                      )}
                      <p className="pt-1 leading-relaxed">{q.explanation}</p>
                    </div>

                    <div className="pt-1 flex justify-end">
                      <button
                        type="button"
                        onClick={() =>
                          onAskAI(
                            `Giải thích sâu hơn câu trắc nghiệm Địa lí 12 này giúp mình:\n"${q.question}"\nCác lựa chọn: ${q.options
                              .map((o, i) => `${OPTION_LETTERS[i]}. ${o}`)
                              .join(' | ')}\nĐáp án đúng: ${OPTION_LETTERS[q.correctIndex]}.`
                          )
                        }
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-primary dark:text-blue-400 hover:underline cursor-pointer"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>Hỏi AI giải thích sâu hơn</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          /* Active Question View */
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 tabular-nums">
                Câu <strong className="text-slate-900 dark:text-slate-100">{currentIdx + 1}</strong> / {questions.length} · Đã trả lời {answeredCount}/{questions.length} · Đúng {currentScore}
              </div>
              <button
                type="button"
                onClick={handleResetToSetup}
                className="text-xs font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 cursor-pointer"
              >
                Thoát bài làm
              </button>
            </div>

            {/* Progress Bar */}
            <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-primary transition-transform duration-200 origin-left"
                style={{ transform: `scaleX(${(currentIdx + 1) / questions.length})` }}
              />
            </div>

            {currentQuestion && (
              <div className="rounded-2xl bg-white dark:bg-[#141a23] border border-slate-200 dark:border-slate-800 p-6 sm:p-8 space-y-6">
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mb-2">
                    {currentQuestion.tag}
                  </p>
                  <h3 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-slate-100 leading-relaxed whitespace-pre-line">
                    {currentQuestion.question}
                  </h3>
                </div>

                <div className="space-y-2.5">
                  {currentQuestion.options.map((opt, idx) => {
                    const userPicked = answers[currentQuestion.id];
                    const hasAnswered = userPicked !== undefined;
                    const isPicked = userPicked === idx;
                    const isCorrect = currentQuestion.correctIndex === idx;

                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => handleSelectAnswer(currentQuestion.id, idx)}
                        disabled={hasAnswered}
                        className={cn(
                          'w-full text-left p-4 rounded-xl border text-sm transition-colors flex items-start gap-3',
                          !hasAnswered &&
                            'bg-slate-50 dark:bg-[#0c1118] border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:border-primary dark:hover:border-blue-500 cursor-pointer',
                          hasAnswered && isCorrect &&
                            'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500 text-emerald-900 dark:text-emerald-200',
                          hasAnswered && isPicked && !isCorrect &&
                            'bg-red-50 dark:bg-red-950/40 border-red-500 text-red-900 dark:text-red-200',
                          hasAnswered && !isCorrect && !isPicked &&
                            'bg-slate-50/60 dark:bg-[#0c1118]/60 border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-500'
                        )}
                      >
                        <span className="font-mono font-semibold shrink-0 w-5">
                          {OPTION_LETTERS[idx]}.
                        </span>
                        <span className="flex-1 leading-relaxed">{opt}</span>
                        {hasAnswered && isCorrect && (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                        )}
                        {hasAnswered && isPicked && !isCorrect && (
                          <XCircle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                        )}
                      </button>
                    );
                  })}
                </div>

                {answers[currentQuestion.id] !== undefined && (
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#0c1118] border border-slate-200 dark:border-slate-800 space-y-2">
                    <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {answers[currentQuestion.id] === currentQuestion.correctIndex
                        ? 'Chính xác! Giải thích:'
                        : 'Chưa đúng. Giải thích:'}
                    </p>
                    <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                      {currentQuestion.explanation}
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        onAskAI(
                          `Phân tích kỹ hơn giúp mình câu hỏi Địa lí 12 này:\n"${currentQuestion.question}"\nĐáp án đúng: ${OPTION_LETTERS[currentQuestion.correctIndex]}. ${currentQuestion.options[currentQuestion.correctIndex]}`
                        )
                      }
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-primary dark:text-blue-400 hover:underline pt-1 cursor-pointer"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>Hỏi AI chi tiết hơn</span>
                    </button>
                  </div>
                )}

                <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => setCurrentIdx((p) => Math.max(p - 1, 0))}
                    disabled={currentIdx === 0}
                    className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-300 disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    Câu trước
                  </button>

                  {currentIdx < questions.length - 1 ? (
                    <button
                      type="button"
                      onClick={() => setCurrentIdx((p) => p + 1)}
                      className="px-5 py-2 rounded-lg bg-primary text-white text-sm font-semibold hover:bg-primary-hover transition-colors cursor-pointer"
                    >
                      Câu tiếp theo
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleFinish}
                      className="px-5 py-2 rounded-lg bg-emerald-700 text-white text-sm font-semibold hover:bg-emerald-800 transition-colors cursor-pointer"
                    >
                      Xem kết quả
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
