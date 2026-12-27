// Bộ TypeScript types và hàm tiện ích tích hợp /assets/aistudio/dia_ly_12_data_f0a7a9a0.json
// vào ứng dụng ÔN ĐỊA LÍ 12 - THẦY KSOR GÉ.

export const GEO12_DATA_URL = '/assets/aistudio/dia_ly_12_data_f0a7a9a0.json';

export interface SubItemGroup {
  label: string;
  points: string[];
}

export interface DataTable {
  id: string;
  title: string;
  unit?: string;
  source?: string;
  note?: string;
  columns: string[];
  rows: Record<string, string | number | null>[];
}

export interface ChartSeriesPoint {
  year: number;
  totalTrillionVND: number;
  growthPercent: number;
}

export interface ChartData {
  id: string;
  title: string;
  source?: string;
  chartType: string;
  series: ChartSeriesPoint[];
}

export interface ContentSection {
  heading: string;
  summary?: string;
  isSelfStudy?: boolean;
  items?: string[];
  subItems?: SubItemGroup[];
  subSections?: ContentSection[];
  tables?: DataTable[];
  charts?: ChartData[];
}

export interface ExtensionNote {
  title: string;
  legalBasis?: string;
  summary?: string;
  details: SubItemGroup[];
}

export interface PracticePrompt {
  question: string;
  suggestedAnswerFromMap?: string[];
}

export interface Lesson {
  id: string;
  lessonNumber: number;
  title: string;
  isOptional: boolean;
  keywords: string[];
  sections: ContentSection[];
  extensionNotes?: ExtensionNote[];
  practicePrompts?: PracticePrompt[];
}

export interface Chapter {
  id: string;
  number: number;
  title: string;
  lessons: Lesson[];
}

export interface AdministrativeUnit {
  stt: number;
  name: string;
  mergerPlan: string | null;
  regionId: string;
  isCoastal: boolean;
}

export interface EconomicRegion {
  id: string;
  name: string;
  provinceCount: number;
  provinces: string[];
}

export interface DataQualityNote {
  lessonId: string;
  location: string;
  issue: string;
}

export interface Geo12Dataset {
  metadata: {
    title: string;
    sourceFile: string;
    grade: number;
    subject: string;
    curriculum: string;
    updatedFor: string;
    totalChapters: number;
    totalLessons: number;
    encoding: string;
    notesForApp: string;
  };
  referenceData: {
    administrativeUnits34: {
      title: string;
      source: string;
      units: AdministrativeUnit[];
    };
    coastalProvinces21: {
      note: string;
      list: string[];
    };
    economicRegions6: {
      title: string;
      legalBasis: string;
      regions: EconomicRegion[];
    };
  };
  dataQualityNotes: DataQualityNote[];
  chapters: Chapter[];
}

export type LessonWithChapter = Lesson & {
  chapterId: string;
  chapterTitle: string;
  chapterNumber: number;
};

let cachedDataset: Geo12Dataset | null = null;
let inflightPromise: Promise<Geo12Dataset> | null = null;

export async function loadGeo12Data(): Promise<Geo12Dataset> {
  if (cachedDataset) return cachedDataset;
  if (inflightPromise) return inflightPromise;

  inflightPromise = fetch(GEO12_DATA_URL)
    .then(async (res) => {
      if (!res.ok) {
        throw new Error('Không thể tải dữ liệu Địa lí 12.');
      }
      const data = (await res.json()) as Geo12Dataset;
      cachedDataset = data;
      return data;
    })
    .finally(() => {
      inflightPromise = null;
    });

  return inflightPromise;
}

export function normalizeVietnamese(str: string): string {
  return str
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .trim();
}

export function getAllLessons(data: Geo12Dataset): LessonWithChapter[] {
  return data.chapters.flatMap((ch) =>
    ch.lessons.map((lesson) => ({
      ...lesson,
      chapterId: ch.id,
      chapterTitle: ch.title,
      chapterNumber: ch.number,
    }))
  );
}

export function getLessonById(data: Geo12Dataset, lessonId: string): Lesson | undefined {
  for (const ch of data.chapters) {
    const found = ch.lessons.find((l) => l.id === lessonId);
    if (found) return found;
  }
  return undefined;
}

export function getDataQualityNotesForLesson(
  data: Geo12Dataset,
  lessonId: string
): DataQualityNote[] {
  return data.dataQualityNotes.filter((n) => n.lessonId === lessonId);
}

export function searchLessons(data: Geo12Dataset, query: string): LessonWithChapter[] {
  const q = normalizeVietnamese(query);
  const all = getAllLessons(data);
  if (!q) return all;

  return all.filter((lesson) => {
    const haystack = normalizeVietnamese(
      [
        lesson.title,
        lesson.chapterTitle,
        ...lesson.keywords,
        JSON.stringify(lesson.sections),
        JSON.stringify(lesson.extensionNotes || []),
      ].join(' ')
    );
    return haystack.includes(q);
  });
}

function flattenSection(sec: ContentSection, depth = 0): string {
  const indent = '  '.repeat(depth);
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
      lines.push(`${indent}[Bảng: ${tb.title}${tb.unit ? ` (${tb.unit})` : ''}]`);
      lines.push(`${indent}${tb.columns.join(' | ')}`);
      for (const row of tb.rows) {
        lines.push(`${indent}${tb.columns.map((c) => row[c] ?? '').join(' | ')}`);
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
      lines.push(flattenSection(sub, depth + 1));
    }
  }
  return lines.join('\n');
}

export function buildLessonContextForAI(data: Geo12Dataset, lessonId: string): string {
  const lesson = getLessonById(data, lessonId);
  if (!lesson) return '';
  const parts: string[] = [`# ${lesson.title}`];
  for (const sec of lesson.sections) {
    parts.push(flattenSection(sec));
  }
  if (lesson.extensionNotes) {
    for (const ext of lesson.extensionNotes) {
      parts.push(`\n## Thông tin mở rộng: ${ext.title}`);
      if (ext.legalBasis) parts.push(`Căn cứ: ${ext.legalBasis}`);
      if (ext.summary) parts.push(ext.summary);
      for (const d of ext.details) {
        parts.push(`* ${d.label}:`);
        for (const p of d.points) parts.push(`  - ${p}`);
      }
    }
  }
  const notes = getDataQualityNotesForLesson(data, lessonId);
  if (notes.length > 0) {
    parts.push('\n## Lưu ý rà soát số liệu từ bản gốc giáo viên:');
    for (const note of notes) {
      parts.push(`- ${note.location}: ${note.issue}`);
    }
  }
  return parts.join('\n');
}

export function buildAdminReferenceContext(data: Geo12Dataset): string {
  const { administrativeUnits34, economicRegions6, coastalProvinces21 } = data.referenceData;
  const lines: string[] = [
    `## ${economicRegions6.title} (${economicRegions6.legalBasis})`,
    ...economicRegions6.regions.map(
      (r) => `- ${r.name} (${r.provinceCount} tỉnh/TP): ${r.provinces.join(', ')}`
    ),
    '',
    `## 34 đơn vị hành chính cấp tỉnh (${administrativeUnits34.source})`,
    ...administrativeUnits34.units.map(
      (u) => `- ${u.stt}. ${u.name}${u.mergerPlan ? ` (Sáp nhập từ: ${u.mergerPlan})` : ''}${u.isCoastal ? ' [Giáp biển]' : ''}`
    ),
    '',
    `## 21 tỉnh/TP giáp biển: ${coastalProvinces21.list.join(', ')}`,
  ];
  return lines.join('\n');
}
