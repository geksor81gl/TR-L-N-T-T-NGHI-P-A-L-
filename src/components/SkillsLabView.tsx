import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Calculator, BarChart3, MessageSquare, RotateCcw } from 'lucide-react';
import { CHART_GUIDES, PROVINCES_2025 } from '../data/geographyData';
import type { ChartGuideItem } from '../data/geographyData';
import { cn } from '../utils/cn';
import dataVisualUrl from '../assets/images/geography_data_visual_1798381571903.jpg';

interface SkillsLabViewProps {
  onAskAI: (prompt: string) => void;
  isDark: boolean;
}

type FormulaId =
  | 'density'
  | 'share'
  | 'growth'
  | 'yield'
  | 'trade'
  | 'gdpPerCapita'
  | 'tempRange';

interface FormulaField {
  key: string;
  label: string;
  unit: string;
  defaultValue: string;
}

interface FormulaConfig {
  id: FormulaId;
  name: string;
  expression: string;
  unit: string;
  tip: string;
  fields: FormulaField[];
  compute: (vals: Record<string, number>) => {
    result: string;
    steps: string;
    error?: string;
  };
}

const fmt = (num: number, digits = 2) =>
  new Intl.NumberFormat('vi-VN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: digits,
  }).format(num);

const FORMULAS: FormulaConfig[] = [
  {
    id: 'density',
    name: 'Mật độ dân số',
    expression: 'Mật độ = Dân số / Diện tích',
    unit: 'người/km²',
    tip: 'Luôn đổi dân số về đơn vị "người" (1 triệu = 1 000 000 người, 1 nghìn = 1 000 người) và diện tích về km² trước khi chia.',
    fields: [
      { key: 'pop', label: 'Dân số', unit: 'người', defaultValue: '14002598' },
      { key: 'area', label: 'Diện tích', unit: 'km²', defaultValue: '6772.6' },
    ],
    compute: (v) => {
      if (!v.area || v.area <= 0) return { result: '—', steps: '', error: 'Diện tích phải lớn hơn 0.' };
      const r = v.pop / v.area;
      return {
        result: `${fmt(r, 1)} người/km²`,
        steps: `${fmt(v.pop, 0)} / ${fmt(v.area, 1)} = ${fmt(r, 2)} ≈ ${fmt(Math.round(r), 0)} người/km²`,
      };
    },
  },
  {
    id: 'share',
    name: 'Tỉ trọng (%)',
    expression: 'Tỉ trọng = (Giá trị bộ phận / Tổng thể) × 100',
    unit: '%',
    tip: 'Khi kiểm tra đáp án trong đề thi, tổng tỉ trọng các thành phần phải bằng 100% (cho phép sai số làm tròn ±0,1%).',
    fields: [
      { key: 'part', label: 'Giá trị bộ phận', unit: 'đơn vị', defaultValue: '37.8' },
      { key: 'total', label: 'Giá trị tổng thể', unit: 'đơn vị', defaultValue: '100' },
    ],
    compute: (v) => {
      if (!v.total || v.total <= 0) return { result: '—', steps: '', error: 'Giá trị tổng thể phải lớn hơn 0.' };
      const r = (v.part / v.total) * 100;
      return {
        result: `${fmt(r, 1)}%`,
        steps: `(${fmt(v.part, 2)} / ${fmt(v.total, 2)}) × 100 = ${fmt(r, 2)}% ≈ ${fmt(r, 1)}%`,
      };
    },
  },
  {
    id: 'growth',
    name: 'Tốc độ tăng trưởng (%)',
    expression: 'Tốc độ = (Giá trị năm sau / Giá trị năm gốc) × 100',
    unit: '%',
    tip: 'Năm gốc luôn quy ước bằng 100%. Nếu đề hỏi "tăng thêm bao nhiêu phần trăm", lấy tốc độ tăng trưởng trừ đi 100%.',
    fields: [
      { key: 'base', label: 'Giá trị năm gốc', unit: 'đơn vị', defaultValue: '282.6' },
      { key: 'target', label: 'Giá trị năm cần tính', unit: 'đơn vị', defaultValue: '355.5' },
    ],
    compute: (v) => {
      if (!v.base || v.base <= 0) return { result: '—', steps: '', error: 'Giá trị năm gốc phải lớn hơn 0.' };
      const r = (v.target / v.base) * 100;
      const delta = r - 100;
      return {
        result: `${fmt(r, 1)}%`,
        steps: `(${fmt(v.target, 2)} / ${fmt(v.base, 2)}) × 100 = ${fmt(r, 1)}% (${delta >= 0 ? 'tăng' : 'giảm'} ${fmt(Math.abs(delta), 1)}% so với năm gốc)`,
      };
    },
  },
  {
    id: 'yield',
    name: 'Năng suất cây trồng',
    expression: 'Năng suất = Sản lượng / Diện tích',
    unit: 'tạ/ha',
    tip: 'Lưu ý quy đổi: 1 tấn = 10 tạ; 1 nghìn tấn = 10 000 tạ; 1 nghìn ha = 1 000 ha. Khi lấy (tấn / ha) × 10 sẽ ra tạ/ha.',
    fields: [
      { key: 'output', label: 'Sản lượng', unit: 'tấn', defaultValue: '43500000' },
      { key: 'area', label: 'Diện tích gieo trồng', unit: 'ha', defaultValue: '7120000' },
    ],
    compute: (v) => {
      if (!v.area || v.area <= 0) return { result: '—', steps: '', error: 'Diện tích phải lớn hơn 0.' };
      const tonPerHa = v.output / v.area;
      const quintalPerHa = tonPerHa * 10;
      return {
        result: `${fmt(quintalPerHa, 1)} tạ/ha`,
        steps: `(${fmt(v.output, 0)} / ${fmt(v.area, 0)}) = ${fmt(tonPerHa, 2)} tấn/ha = ${fmt(quintalPerHa, 1)} tạ/ha`,
      };
    },
  },
  {
    id: 'trade',
    name: 'Cán cân & Tổng kim ngạch XNK',
    expression: 'Cán cân = Xuất khẩu − Nhập khẩu | Tổng = XK + NK',
    unit: 'tỉ USD',
    tip: 'Cán cân dương (> 0) là xuất siêu; cán cân âm (< 0) là nhập siêu. Nắm rõ dấu âm/dương khi chọn đáp án.',
    fields: [
      { key: 'ex', label: 'Trị giá xuất khẩu', unit: 'tỉ USD', defaultValue: '405.5' },
      { key: 'im', label: 'Trị giá nhập khẩu', unit: 'tỉ USD', defaultValue: '380.8' },
    ],
    compute: (v) => {
      const balance = v.ex - v.im;
      const total = v.ex + v.im;
      const status = balance > 0 ? 'Xuất siêu' : balance < 0 ? 'Nhập siêu' : 'Cân bằng';
      return {
        result: `${balance > 0 ? '+' : ''}${fmt(balance, 1)} tỉ USD (${status})`,
        steps: `Cán cân: ${fmt(v.ex, 1)} − ${fmt(v.im, 1)} = ${fmt(balance, 1)} tỉ USD | Tổng kim ngạch: ${fmt(v.ex, 1)} + ${fmt(v.im, 1)} = ${fmt(total, 1)} tỉ USD`,
      };
    },
  },
  {
    id: 'gdpPerCapita',
    name: 'GDP / GRDP bình quân đầu người',
    expression: 'BQ đầu người = Tổng GDP / Tổng dân số',
    unit: 'USD/người',
    tip: 'Đổi tổng GDP từ tỉ USD → USD (nhân 10⁹) và dân số từ triệu người → người (nhân 10⁶). Tương đương (tỉ USD × 1 000) / triệu người.',
    fields: [
      { key: 'gdp', label: 'Tổng GDP', unit: 'tỉ USD', defaultValue: '476' },
      { key: 'pop', label: 'Dân số trung bình', unit: 'triệu người', defaultValue: '101.3' },
    ],
    compute: (v) => {
      if (!v.pop || v.pop <= 0) return { result: '—', steps: '', error: 'Dân số phải lớn hơn 0.' };
      const r = (v.gdp * 1000) / v.pop;
      return {
        result: `${fmt(r, 0)} USD/người`,
        steps: `(${fmt(v.gdp, 1)} × 1 000) / ${fmt(v.pop, 1)} = ${fmt(r, 1)} ≈ ${fmt(Math.round(r), 0)} USD/người`,
      };
    },
  },
  {
    id: 'tempRange',
    name: 'Biên độ nhiệt & nhiệt độ TB năm',
    expression: 'Biên độ nhiệt = T_cao nhất − T_thấp nhất',
    unit: '°C',
    tip: 'Biên độ nhiệt năm tăng dần từ Nam ra Bắc do ảnh hưởng của gió mùa Đông Bắc và vĩ độ tăng.',
    fields: [
      { key: 'maxT', label: 'Nhiệt độ tháng cao nhất', unit: '°C', defaultValue: '29.2' },
      { key: 'minT', label: 'Nhiệt độ tháng thấp nhất', unit: '°C', defaultValue: '16.4' },
    ],
    compute: (v) => {
      const range = v.maxT - v.minT;
      return {
        result: `${fmt(range, 1)} °C`,
        steps: `${fmt(v.maxT, 1)} − ${fmt(v.minT, 1)} = ${fmt(range, 1)} °C`,
      };
    },
  },
];

const CHART_COLORS = ['#1e3a8a', '#065f46', '#b45309'];

function ChartPreview({ chart, isDark }: { chart: ChartGuideItem; isDark: boolean }) {
  const gridColor = isDark ? '#2d3748' : '#e2e8f0';
  const tickColor = isDark ? '#94a3b8' : '#475569';
  const tooltipStyle = {
    backgroundColor: isDark ? '#161b22' : '#ffffff',
    borderColor: isDark ? '#334155' : '#e2e8f0',
    color: isDark ? '#f1f5f9' : '#0f172a',
    fontSize: '12px',
    borderRadius: '8px',
  };

  if (chart.id === 'pie') {
    return (
      <ResponsiveContainer width="100%" height={260}>
        <PieChart>
          <Pie
            data={chart.sampleData}
            dataKey="value"
            nameKey="name"
            cx="50%"
            cy="50%"
            outerRadius={88}
            label={({ name, value }) => `${name}: ${value}%`}
          >
            {chart.sampleData.map((_, i) => (
              <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
            ))}
          </Pie>
          <Tooltip contentStyle={tooltipStyle} />
        </PieChart>
      </ResponsiveContainer>
    );
  }

  if (chart.id === 'area') {
    return (
      <ResponsiveContainer width="100%" height={260}>
        <AreaChart data={chart.sampleData} stackOffset="expand">
          <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
          <XAxis dataKey="year" tick={{ fill: tickColor, fontSize: 12 }} />
          <YAxis
            tickFormatter={(v) => `${Math.round(v * 100)}%`}
            tick={{ fill: tickColor, fontSize: 12 }}
          />
          <Tooltip
            contentStyle={tooltipStyle}
            formatter={(val) => `${val}%`}
          />
          <Legend wrapperStyle={{ fontSize: '12px' }} />
          <Area type="monotone" dataKey="nong" name="Nông - lâm - ngư" stackId="1" stroke="#065f46" fill="#065f46" fillOpacity={0.75} />
          <Area type="monotone" dataKey="cong" name="Công nghiệp - XD" stackId="1" stroke="#b45309" fill="#b45309" fillOpacity={0.75} />
          <Area type="monotone" dataKey="dich" name="Dịch vụ" stackId="1" stroke="#1e3a8a" fill="#1e3a8a" fillOpacity={0.75} />
        </AreaChart>
      </ResponsiveContainer>
    );
  }

  if (chart.id === 'bar') {
    return (
      <ResponsiveContainer width="100%" height={260}>
        <BarChart data={chart.sampleData}>
          <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
          <XAxis dataKey="name" tick={{ fill: tickColor, fontSize: 12 }} />
          <YAxis domain={[0, 16]} tick={{ fill: tickColor, fontSize: 12 }} />
          <Tooltip contentStyle={tooltipStyle} formatter={(val) => `${val} triệu người`} />
          <Bar dataKey="val" name="Dân số (triệu người)" fill="#1e3a8a" radius={[6, 6, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    );
  }

  if (chart.id === 'line') {
    return (
      <ResponsiveContainer width="100%" height={260}>
        <LineChart data={chart.sampleData}>
          <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
          <XAxis dataKey="year" tick={{ fill: tickColor, fontSize: 12 }} />
          <YAxis domain={[95, 145]} tick={{ fill: tickColor, fontSize: 12 }} />
          <Tooltip contentStyle={tooltipStyle} />
          <Legend wrapperStyle={{ fontSize: '12px' }} />
          <Line type="monotone" dataKey="a" name="Chỉ tiêu A (%)" stroke="#1e3a8a" strokeWidth={2.5} dot={{ r: 4 }} />
          <Line type="monotone" dataKey="b" name="Chỉ tiêu B (%)" stroke="#b91c1c" strokeWidth={2.5} dot={{ r: 4 }} />
        </LineChart>
      </ResponsiveContainer>
    );
  }

  return (
    <ResponsiveContainer width="100%" height={260}>
      <ComposedChart data={chart.sampleData}>
        <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
        <XAxis dataKey="month" tick={{ fill: tickColor, fontSize: 12 }} />
        <YAxis yAxisId="left" tick={{ fill: tickColor, fontSize: 12 }} />
        <YAxis yAxisId="right" orientation="right" tick={{ fill: tickColor, fontSize: 12 }} />
        <Tooltip contentStyle={tooltipStyle} />
        <Legend wrapperStyle={{ fontSize: '12px' }} />
        <Bar yAxisId="left" dataKey="rain" name="Lượng mưa (mm)" fill="#1e3a8a" radius={[4, 4, 0, 0]} />
        <Line yAxisId="right" type="monotone" dataKey="temp" name="Nhiệt độ (°C)" stroke="#b91c1c" strokeWidth={2.5} dot={{ r: 4 }} />
      </ComposedChart>
    </ResponsiveContainer>
  );
}

export function SkillsLabView({ onAskAI, isDark }: SkillsLabViewProps) {
  const [mode, setMode] = useState<'calc' | 'chart'>('calc');
  const [selectedFormulaId, setSelectedFormulaId] = useState<FormulaId>('density');
  const [selectedChartId, setSelectedChartId] = useState<ChartGuideItem['id']>('pie');
  const [bannerError, setBannerError] = useState(false);

  const [valuesByFormula, setValuesByFormula] = useState<Record<string, Record<string, string>>>(() => {
    const init: Record<string, Record<string, string>> = {};
    for (const f of FORMULAS) {
      init[f.id] = {};
      for (const field of f.fields) {
        init[f.id][field.key] = field.defaultValue;
      }
    }
    return init;
  });

  const activeFormula = useMemo(
    () => FORMULAS.find((f) => f.id === selectedFormulaId) || FORMULAS[0],
    [selectedFormulaId]
  );

  const activeChart = useMemo(
    () => CHART_GUIDES.find((c) => c.id === selectedChartId) || CHART_GUIDES[0],
    [selectedChartId]
  );

  const numericInputs = useMemo(() => {
    const map: Record<string, number> = {};
    const rawMap = valuesByFormula[activeFormula.id] || {};
    for (const field of activeFormula.fields) {
      map[field.key] = Number((rawMap[field.key] || '0').replace(/,/g, '.'));
    }
    return map;
  }, [activeFormula, valuesByFormula]);

  const computed = useMemo(
    () => activeFormula.compute(numericInputs),
    [activeFormula, numericInputs]
  );

  const handleFieldChange = (fieldKey: string, val: string) => {
    setValuesByFormula((prev) => ({
      ...prev,
      [activeFormula.id]: {
        ...(prev[activeFormula.id] || {}),
        [fieldKey]: val,
      },
    }));
  };

  const handleResetFormula = () => {
    const resetObj: Record<string, string> = {};
    for (const field of activeFormula.fields) {
      resetObj[field.key] = field.defaultValue;
    }
    setValuesByFormula((prev) => ({ ...prev, [activeFormula.id]: resetObj }));
  };

  return (
    <div className="flex-1 overflow-y-auto thin-scrollbar bg-[#f4f6f9] dark:bg-[#0c1118]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* Header with subtle visual illustration */}
        <div className="relative rounded-2xl overflow-hidden bg-white dark:bg-[#141a23] border border-slate-200/80 dark:border-slate-800">
          {!bannerError && (
            <img
              src={dataVisualUrl}
              alt="Minh họa trực quan số liệu và biểu đồ địa lí"
              referrerPolicy="no-referrer"
              onError={() => setBannerError(true)}
              className="hidden md:block absolute inset-y-0 right-0 w-2/5 h-full object-cover opacity-85 dark:opacity-25 pointer-events-none select-none"
            />
          )}
          <div className="hidden md:block absolute inset-y-0 right-0 w-2/5 bg-gradient-to-r from-white via-white/75 to-transparent dark:from-[#141a23] dark:via-[#141a23]/85 pointer-events-none" />
          <div className="relative z-10 p-6 sm:p-8 max-w-2xl">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
              Kỹ năng trọng tâm thi tốt nghiệp THPT
            </p>
            <h2 className="font-serif text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100 leading-tight [text-wrap:balance]">
              Tính toán số liệu & nhận dạng biểu đồ
            </h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Thực hành ngay 7 công thức Địa lí 12 phổ biến kèm từng bước thay số và xem trực tiếp ví dụ từng loại biểu đồ để không nhầm lẫn trong phòng thi.
            </p>

            {/* Mode Switch */}
            <div className="mt-5 inline-flex items-center p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setMode('calc')}
                className={cn(
                  'inline-flex items-center gap-2 px-4 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer',
                  mode === 'calc'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                )}
              >
                <Calculator className="w-3.5 h-3.5" />
                <span>Công thức tính toán</span>
              </button>
              <button
                type="button"
                onClick={() => setMode('chart')}
                className={cn(
                  'inline-flex items-center gap-2 px-4 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer',
                  mode === 'chart'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                )}
              >
                <BarChart3 className="w-3.5 h-3.5" />
                <span>Nhận dạng biểu đồ</span>
              </button>
            </div>
          </div>
        </div>

        {mode === 'calc' ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Formula List */}
            <div className="lg:col-span-4 rounded-xl bg-white dark:bg-[#141a23] border border-slate-200 dark:border-slate-800 p-2 space-y-1">
              {FORMULAS.map((f) => {
                const isActive = f.id === activeFormula.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setSelectedFormulaId(f.id)}
                    className={cn(
                      'w-full text-left px-3.5 py-3 rounded-lg transition-colors cursor-pointer',
                      isActive
                        ? 'bg-primary text-white'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/70'
                    )}
                  >
                    <p className="text-sm font-semibold">{f.name}</p>
                    <p
                      className={cn(
                        'text-xs mt-0.5 truncate',
                        isActive ? 'text-white/80' : 'text-slate-500 dark:text-slate-400'
                      )}
                    >
                      Đơn vị: {f.unit}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Active Calculator Panel */}
            <div className="lg:col-span-8 rounded-xl bg-white dark:bg-[#141a23] border border-slate-200 dark:border-slate-800 p-6 space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
                <div>
                  <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                    {activeFormula.name}
                  </h3>
                  <p className="mt-1 font-mono text-xs sm:text-sm text-primary dark:text-blue-400">
                    {activeFormula.expression}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleResetFormula}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Số liệu mẫu</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {activeFormula.fields.map((field) => (
                  <label key={field.key} className="block space-y-1.5">
                    <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                      {field.label} ({field.unit})
                    </span>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={valuesByFormula[activeFormula.id]?.[field.key] ?? ''}
                      onChange={(e) => handleFieldChange(field.key, e.target.value)}
                      className="w-full px-4 py-3 rounded-lg bg-slate-50 dark:bg-[#0c1118] border border-slate-300 dark:border-slate-700 font-mono text-sm text-slate-900 dark:text-slate-100 tabular-nums focus:outline-none focus:border-primary dark:focus:border-blue-500"
                    />
                  </label>
                ))}
              </div>

              {activeFormula.id === 'density' && (
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                  <span>Thử số liệu 2025:</span>
                  {[
                    { id: 'ho-chi-minh', label: 'TP.HCM mới' },
                    { id: 'lam-dong', label: 'Lâm Đồng mới' },
                    { id: 'gia-lai', label: 'Gia Lai mới' },
                    { id: 'ha-noi', label: 'TP. Hà Nội' },
                    { id: 'quang-ngai', label: 'Quảng Ngãi mới' },
                  ].map((preset, idx, arr) => {
                    const p = PROVINCES_2025.find((item) => item.id === preset.id);
                    if (!p) return null;
                    return (
                      <React.Fragment key={preset.id}>
                        <button
                          type="button"
                          onClick={() =>
                            setValuesByFormula((prev) => ({
                              ...prev,
                              density: {
                                pop: String(p.population),
                                area: String(p.areaKm2),
                              },
                            }))
                          }
                          className="font-medium text-primary dark:text-blue-400 hover:underline cursor-pointer"
                        >
                          {preset.label}
                        </button>
                        {idx < arr.length - 1 && <span aria-hidden="true">·</span>}
                      </React.Fragment>
                    );
                  })}
                </div>
              )}

              {/* Result readout */}
              <div className="p-5 rounded-xl bg-slate-50 dark:bg-[#0c1118] border border-slate-200 dark:border-slate-800 space-y-2">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Kết quả tính toán
                </p>
                {computed.error ? (
                  <p className="text-sm font-medium text-red-700 dark:text-red-400">
                    {computed.error}
                  </p>
                ) : (
                  <>
                    <p className="font-mono text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                      {computed.result}
                    </p>
                    <p className="font-mono text-xs sm:text-sm text-slate-600 dark:text-slate-400 tabular-nums leading-relaxed">
                      Cách làm: {computed.steps}
                    </p>
                  </>
                )}
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
                  <strong className="font-semibold text-slate-900 dark:text-slate-100">Lưu ý thi THPT:</strong>{' '}
                  {activeFormula.tip}
                </p>
                <button
                  type="button"
                  onClick={() =>
                    onAskAI(
                      `Cho mình 3 bài tập vận dụng ngắn về công thức "${activeFormula.name}" (${activeFormula.expression}) kèm lời giải chi tiết theo từng bước.`
                    )
                  }
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-primary text-white text-xs font-semibold hover:bg-primary-hover transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>Luyện bài tập với AI</span>
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Chart Type Selector */}
            <div className="lg:col-span-4 rounded-xl bg-white dark:bg-[#141a23] border border-slate-200 dark:border-slate-800 p-2 space-y-1">
              {CHART_GUIDES.map((chart) => {
                const isActive = chart.id === activeChart.id;
                return (
                  <button
                    key={chart.id}
                    type="button"
                    onClick={() => setSelectedChartId(chart.id)}
                    className={cn(
                      'w-full text-left px-3.5 py-3 rounded-lg transition-colors cursor-pointer',
                      isActive
                        ? 'bg-primary text-white'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/70'
                    )}
                  >
                    <p className="text-sm font-semibold">{chart.name}</p>
                    <p
                      className={cn(
                        'text-xs mt-0.5 truncate',
                        isActive ? 'text-white/80' : 'text-slate-500 dark:text-slate-400'
                      )}
                    >
                      {chart.unitHint}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Active Chart Preview + Explanation */}
            <div className="lg:col-span-8 rounded-xl bg-white dark:bg-[#141a23] border border-slate-200 dark:border-slate-800 p-6 space-y-6">
              <div className="pb-4 border-b border-slate-200 dark:border-slate-800">
                <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                  {activeChart.name}
                </h3>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {activeChart.unitHint}
                </p>
              </div>

              <div className="rounded-xl bg-slate-50 dark:bg-[#0c1118] border border-slate-200 dark:border-slate-800 p-4">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-3">
                  {activeChart.sampleCaption}
                </p>
                <ChartPreview chart={activeChart} isDark={isDark} />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                <div className="space-y-2">
                  <p className="font-semibold text-slate-900 dark:text-slate-100">
                    Từ khóa nhận diện trong đề
                  </p>
                  <ul className="list-disc pl-5 space-y-1 text-slate-600 dark:text-slate-300 text-xs sm:text-sm">
                    {activeChart.keywords.map((kw) => (
                      <li key={kw}>{kw}</li>
                    ))}
                  </ul>
                </div>

                <div className="space-y-3 text-xs sm:text-sm">
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-slate-100">
                      Khi nào nên chọn
                    </p>
                    <p className="mt-1 text-slate-600 dark:text-slate-300 leading-relaxed">
                      {activeChart.whenToUse}
                    </p>
                  </div>
                  <div>
                    <p className="font-semibold text-red-700 dark:text-red-400">
                      Bẫy thường gặp
                    </p>
                    <p className="mt-1 text-slate-600 dark:text-slate-300 leading-relaxed">
                      {activeChart.avoidTrap}
                    </p>
                  </div>
                </div>
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  onClick={() =>
                    onAskAI(
                      `Cho mình 3 câu hỏi trắc nghiệm nhận dạng "${activeChart.name}" kèm phân tích từ khóa và giải thích vì sao không chọn các loại biểu đồ khác.`
                    )
                  }
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-primary text-white text-xs font-semibold hover:bg-primary-hover transition-colors whitespace-nowrap cursor-pointer"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>Hỏi AI thêm mẹo chọn biểu đồ này</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
