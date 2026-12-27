import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  ArrowUpDown,
  ChevronDown,
  ChevronUp,
  LayoutGrid,
  MessageSquare,
  Search,
  Table2,
  X,
} from 'lucide-react';
import { PROVINCES_2025, REGIONS_2025 } from '../data/geographyData';
import type { ProvinceUnit } from '../data/geographyData';
import type { Geo12Dataset } from '../utils/diaLy12Helpers';
import { cn } from '../utils/cn';

interface ProvincesViewProps {
  dataset?: Geo12Dataset | null;
  onAskAI: (prompt: string) => void;
}

const DEFAULT_COASTAL_21 = [
  'Quảng Ninh', 'TP. Hải Phòng', 'Hưng Yên', 'Ninh Bình', 'Thanh Hóa',
  'Nghệ An', 'Hà Tĩnh', 'Quảng Trị', 'TP. Huế', 'TP. Đà Nẵng',
  'Quảng Ngãi', 'Gia Lai', 'Đắk Lắk', 'Khánh Hòa', 'Lâm Đồng',
  'TP. Hồ Chí Minh', 'Đồng Tháp', 'Vĩnh Long', 'TP. Cần Thơ', 'Cà Mau', 'An Giang',
];

type SortKey = 'name' | 'areaKm2' | 'population' | 'density';
type SortDir = 'asc' | 'desc';

const QUICK_LOOKUPS = ['Kon Tum', 'Bình Dương', 'Đắk Nông', 'Tiền Giang', 'Hải Dương', 'Sóc Trăng'];

function normalizeVi(str: string): string {
  return str
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .trim();
}

function getDensity(p: ProvinceUnit): number {
  if (!p.areaKm2) return 0;
  return p.population / p.areaKm2;
}

function formatNumber(n: number, digits = 0): string {
  return new Intl.NumberFormat('vi-VN', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(n);
}

export function ProvincesView({ dataset, onAskAI }: ProvincesViewProps) {
  const [query, setQuery] = useState('');
  const [viewMode, setViewMode] = useState<'regions' | 'table'>('regions');
  const [regionFilter, setRegionFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'merged' | 'unchanged' | 'city' | 'coastal'>('all');
  const [sortKey, setSortKey] = useState<SortKey>('population');
  const [sortDir, setSortDir] = useState<SortDir>('desc');

  const normQuery = normalizeVi(query);

  const coastalSet = useMemo(() => {
    const list = dataset?.referenceData?.coastalProvinces21?.list || DEFAULT_COASTAL_21;
    return new Set(list.map((name) => normalizeVi(name.replace(/^TP\.\s*/i, ''))));
  }, [dataset]);

  const isCoastalUnit = (p: ProvinceUnit) =>
    coastalSet.has(normalizeVi(p.name.replace(/^TP\.\s*/i, '')));

  const stats = useMemo(() => {
    const cityCount = PROVINCES_2025.filter((p) => p.isCity).length;
    const provinceCount = PROVINCES_2025.length - cityCount;
    const mergedCount = PROVINCES_2025.filter((p) => p.mergedFrom.length > 0).length;
    const unchangedCount = PROVINCES_2025.length - mergedCount;
    return {
      total: PROVINCES_2025.length,
      cityCount,
      provinceCount,
      mergedCount,
      unchangedCount,
    };
  }, []);

  // Direct old-province lookup banner when search matches an old merged province name
  const oldProvinceMatches = useMemo(() => {
    if (!normQuery || normQuery.length < 2) return [];
    const matches: { oldName: string; unit: ProvinceUnit }[] = [];
    for (const unit of PROVINCES_2025) {
      for (const oldName of unit.mergedFrom) {
        const normOld = normalizeVi(oldName);
        if (normOld.includes(normQuery) && normOld !== normalizeVi(unit.name.replace(/^TP\.\s*/i, ''))) {
          matches.push({ oldName, unit });
        }
      }
    }
    return matches.slice(0, 4);
  }, [normQuery]);

  const filteredProvinces = useMemo(() => {
    return PROVINCES_2025.filter((p) => {
      if (regionFilter !== 'all' && p.regionId !== regionFilter) return false;
      if (statusFilter === 'merged' && p.mergedFrom.length === 0) return false;
      if (statusFilter === 'unchanged' && p.mergedFrom.length > 0) return false;
      if (statusFilter === 'city' && !p.isCity) return false;
      if (statusFilter === 'coastal' && !isCoastalUnit(p)) return false;

      if (!normQuery) return true;
      const haystack = [
        p.name,
        p.regionName,
        p.regionShort,
        p.oldNote,
        ...p.mergedFrom,
      ]
        .map(normalizeVi)
        .join(' ');
      return haystack.includes(normQuery);
    });
  }, [normQuery, regionFilter, statusFilter]);

  const sortedProvinces = useMemo(() => {
    const copy = [...filteredProvinces];
    copy.sort((a, b) => {
      let diff = 0;
      if (sortKey === 'name') {
        diff = a.name.localeCompare(b.name, 'vi');
      } else if (sortKey === 'density') {
        diff = getDensity(a) - getDensity(b);
      } else {
        diff = a[sortKey] - b[sortKey];
      }
      return sortDir === 'asc' ? diff : -diff;
    });
    return copy;
  }, [filteredProvinces, sortKey, sortDir]);

  const groupedRegions = useMemo(() => {
    return REGIONS_2025.map((region) => ({
      region,
      units: filteredProvinces.filter((p) => p.regionId === region.id),
    })).filter((group) => group.units.length > 0);
  }, [filteredProvinces]);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir(key === 'name' ? 'asc' : 'desc');
    }
  };

  const renderSortIcon = (key: SortKey) => {
    if (sortKey !== key) {
      return <ArrowUpDown className="w-3.5 h-3.5 opacity-40" />;
    }
    return sortDir === 'asc' ? (
      <ChevronUp className="w-3.5 h-3.5 text-primary dark:text-blue-400" />
    ) : (
      <ChevronDown className="w-3.5 h-3.5 text-primary dark:text-blue-400" />
    );
  };

  const hasFilters = Boolean(query.trim()) || regionFilter !== 'all' || statusFilter !== 'all';

  return (
    <div className="flex-1 overflow-y-auto thin-scrollbar bg-[#f4f6f9] dark:bg-[#0c1118]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        {/* Clean Editorial Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Nghị quyết 202/2025/QH15 · Hiệu lực từ 01/07/2025
            </p>
            <h2 className="font-serif text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100 leading-tight [text-wrap:balance]">
              34 tỉnh/thành phố mới sau sáp nhập
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 max-w-2xl">
              Gõ tên tỉnh cũ (vd: Kon Tum, Hải Dương, Bình Dương) hoặc tên tỉnh mới để xem ngay diện tích, dân số, mật độ và đơn vị hợp nhất.
            </p>
          </div>

          {/* 2-Mode Switch */}
          <div className="inline-flex items-center self-start p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800/90 shrink-0">
            <button
              type="button"
              onClick={() => setViewMode('regions')}
              className={cn(
                'inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer',
                viewMode === 'regions'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              )}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Theo 6 vùng</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={cn(
                'inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer',
                viewMode === 'table'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              )}
            >
              <Table2 className="w-3.5 h-3.5" />
              <span>Bảng số liệu</span>
            </button>
          </div>
        </div>

        {/* Summary Figures Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="rounded-xl bg-white dark:bg-[#141a23] border border-slate-200/80 dark:border-slate-800 p-4">
            <p className="text-xs text-slate-500 dark:text-slate-400">Tổng đơn vị cấp tỉnh</p>
            <p className="mt-1 font-serif text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
              {stats.total}
            </p>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {stats.provinceCount} tỉnh · {stats.cityCount} TP trực thuộc TW
            </p>
          </div>

          <div className="rounded-xl bg-white dark:bg-[#141a23] border border-slate-200/80 dark:border-slate-800 p-4">
            <p className="text-xs text-slate-500 dark:text-slate-400">Vùng kinh tế - xã hội</p>
            <p className="mt-1 font-serif text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
              0{REGIONS_2025.length}
            </p>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Từ Bắc vào Nam
            </p>
          </div>

          <div className="rounded-xl bg-white dark:bg-[#141a23] border border-slate-200/80 dark:border-slate-800 p-4">
            <p className="text-xs text-slate-500 dark:text-slate-400">Đơn vị sau hợp nhất</p>
            <p className="mt-1 font-serif text-2xl sm:text-3xl font-bold text-primary dark:text-blue-400 tabular-nums">
              {stats.mergedCount}
            </p>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Sắp xếp từ 52 tỉnh/TP cũ
            </p>
          </div>

          <div className="rounded-xl bg-white dark:bg-[#141a23] border border-slate-200/80 dark:border-slate-800 p-4">
            <p className="text-xs text-slate-500 dark:text-slate-400">Đơn vị giữ nguyên</p>
            <p className="mt-1 font-serif text-2xl sm:text-3xl font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
              {stats.unchangedCount}
            </p>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Gồm TP. Hà Nội &amp; TP. Huế
            </p>
          </div>
        </div>

        {/* Search & Simple Filters */}
        <div className="rounded-2xl bg-white dark:bg-[#141a23] border border-slate-200/80 dark:border-slate-800 p-4 sm:p-5 space-y-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Tìm tỉnh cũ hoặc mới (ví dụ: Kon Tum, Hải Dương, Bình Dương, Lâm Đồng...)"
                className="w-full pl-10 pr-9 py-2.5 rounded-xl bg-slate-50 dark:bg-[#0c1118] border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-primary dark:focus:border-blue-500 transition-colors"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                  aria-label="Xóa tìm kiếm"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <select
              value={regionFilter}
              onChange={(e) => setRegionFilter(e.target.value)}
              aria-label="Lọc theo vùng kinh tế - xã hội"
              className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#0c1118] border border-slate-300 dark:border-slate-700 text-sm text-slate-800 dark:text-slate-200 focus:outline-none focus:border-primary dark:focus:border-blue-500 cursor-pointer"
            >
              <option value="all">Tất cả 6 vùng</option>
              {REGIONS_2025.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name} ({r.unitCount})
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as 'all' | 'merged' | 'unchanged' | 'city' | 'coastal')
              }
              aria-label="Lọc theo trạng thái"
              className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#0c1118] border border-slate-300 dark:border-slate-700 text-sm text-slate-800 dark:text-slate-200 focus:outline-none focus:border-primary dark:focus:border-blue-500 cursor-pointer"
            >
              <option value="all">Tất cả (34)</option>
              <option value="coastal">Giáp biển (21)</option>
              <option value="merged">Sau hợp nhất (23)</option>
              <option value="unchanged">Giữ nguyên (11)</option>
              <option value="city">TP trực thuộc TW (6)</option>
            </select>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span>Tra nhanh tỉnh cũ:</span>
              {QUICK_LOOKUPS.map((name, idx) => (
                <React.Fragment key={name}>
                  <button
                    type="button"
                    onClick={() => setQuery(name)}
                    className="font-medium text-primary dark:text-blue-400 hover:underline cursor-pointer"
                  >
                    {name}
                  </button>
                  {idx < QUICK_LOOKUPS.length - 1 && <span aria-hidden="true">·</span>}
                </React.Fragment>
              ))}
            </div>

            {hasFilters && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setRegionFilter('all');
                  setStatusFilter('all');
                }}
                className="font-medium text-red-700 dark:text-red-400 hover:underline cursor-pointer whitespace-nowrap"
              >
                Xóa bộ lọc ({filteredProvinces.length}/34)
              </button>
            )}
          </div>
        </div>

        {/* Highlight Banner for Old Province Lookups */}
        {oldProvinceMatches.length > 0 && (
          <div className="space-y-2.5">
            {oldProvinceMatches.map(({ oldName, unit }) => {
              const density = Math.round(getDensity(unit));
              return (
                <div
                  key={`${oldName}-${unit.id}`}
                  className="rounded-xl bg-blue-50/80 dark:bg-blue-950/35 border border-blue-200 dark:border-blue-900/70 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-sm sm:text-base font-semibold text-slate-900 dark:text-slate-100">
                      <span className="text-slate-600 dark:text-slate-300">{oldName} (cũ)</span>
                      <ArrowRight className="w-4 h-4 text-primary dark:text-blue-400 shrink-0" />
                      <span className="text-primary dark:text-blue-300">{unit.name} (mới)</span>
                    </div>
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 tabular-nums">
                      {unit.regionName} · {formatNumber(unit.areaKm2, 1)} km² ·{' '}
                      {formatNumber(unit.population)} người · {formatNumber(density)} người/km²
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onAskAI(
                        `Giải thích chi tiết việc hợp nhất ${oldName} cũ vào ${unit.name} mới (vùng ${unit.regionName}) và ý nghĩa phát triển kinh tế - xã hội sau sáp nhập 2025.`
                      )
                    }
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-primary text-white text-xs font-semibold hover:bg-primary-hover transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>Hỏi AI về tỉnh này</span>
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {/* Content: Empty State / Grouped Regions / Sortable Table */}
        {filteredProvinces.length === 0 ? (
          <div className="rounded-2xl bg-white dark:bg-[#141a23] border border-slate-200 dark:border-slate-800 p-10 text-center space-y-2">
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Không tìm thấy đơn vị phù hợp với "{query}"
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Thử nhập tên ngắn hơn hoặc bấm "Xóa bộ lọc" để xem toàn bộ 34 tỉnh/thành phố mới.
            </p>
          </div>
        ) : viewMode === 'regions' ? (
          <div className="space-y-8">
            {groupedRegions.map(({ region, units }) => (
              <section key={region.id} className="space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1 pb-2 border-b border-slate-200 dark:border-slate-800">
                  <div className="flex items-baseline gap-2.5 flex-wrap">
                    <h3 className="font-serif text-xl font-bold text-slate-900 dark:text-slate-100">
                      {region.name}
                    </h3>
                    <span className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                      {units.length} đơn vị
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {region.strengths}
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
                  {units.map((unit) => {
                    const isMerged = unit.mergedFrom.length > 0;
                    const density = Math.round(getDensity(unit));
                    return (
                      <div
                        key={unit.id}
                        className="rounded-xl bg-white dark:bg-[#141a23] border border-slate-200/80 dark:border-slate-800 p-4 flex flex-col justify-between gap-3 hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
                      >
                        <div className="space-y-1.5">
                          <div className="flex items-start justify-between gap-2">
                            <h4 className="text-base font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                              {unit.name}
                            </h4>
                            <span
                              className={cn(
                                'text-[11px] font-semibold whitespace-nowrap shrink-0 mt-0.5',
                                unit.isCity
                                  ? 'text-red-700 dark:text-red-400'
                                  : isMerged
                                    ? 'text-primary dark:text-blue-400'
                                    : 'text-emerald-700 dark:text-emerald-400'
                              )}
                            >
                              {unit.isCity ? 'TP trực thuộc TW' : isMerged ? 'Sau hợp nhất' : 'Giữ nguyên'}
                            </span>
                          </div>

                          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                            {unit.oldNote}
                            {isCoastalUnit(unit) && (
                              <span className="text-slate-400 dark:text-slate-500"> · Giáp biển</span>
                            )}
                          </p>
                        </div>

                        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-end justify-between gap-3">
                          <div className="grid grid-cols-3 gap-2.5 flex-1 text-left tabular-nums">
                            <div>
                              <p className="text-[11px] text-slate-400 dark:text-slate-500">Diện tích</p>
                              <p className="text-xs font-mono font-semibold text-slate-800 dark:text-slate-200">
                                {formatNumber(unit.areaKm2, 1)}
                              </p>
                            </div>
                            <div>
                              <p className="text-[11px] text-slate-400 dark:text-slate-500">Dân số</p>
                              <p className="text-xs font-mono font-semibold text-slate-800 dark:text-slate-200">
                                {formatNumber(unit.population / 1_000_000, 2)} tr
                              </p>
                            </div>
                            <div>
                              <p className="text-[11px] text-slate-400 dark:text-slate-500">Mật độ</p>
                              <p className="text-xs font-mono font-semibold text-slate-800 dark:text-slate-200">
                                {formatNumber(density)}/km²
                              </p>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() =>
                              onAskAI(
                                `Tóm tắt đặc điểm nổi bật, thế mạnh kinh tế và cấu trúc sau sáp nhập 2025 của ${unit.name} (${unit.regionName}, diện tích ${formatNumber(unit.areaKm2, 1)} km², dân số ${formatNumber(unit.population)} người, ${unit.oldNote}).`
                              )
                            }
                            className="p-2 rounded-lg text-slate-500 dark:text-slate-400 hover:text-primary dark:hover:text-blue-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0 cursor-pointer"
                            title={`Hỏi AI về ${unit.name}`}
                            aria-label={`Hỏi AI về ${unit.name}`}
                          >
                            <MessageSquare className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        ) : (
          /* Sortable Comparison Table */
          <div className="rounded-2xl bg-white dark:bg-[#141a23] border border-slate-200/80 dark:border-slate-800 overflow-hidden">
            <div className="overflow-x-auto thin-scrollbar">
              <table className="w-full text-sm text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-300">
                    <th className="py-3 px-4 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleSort('name')}
                        className="inline-flex items-center gap-1.5 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                      >
                        <span>Đơn vị hành chính</span>
                        {renderSortIcon('name')}
                      </button>
                    </th>
                    <th className="py-3 px-4 whitespace-nowrap hidden lg:table-cell">Vùng KT-XH</th>
                    <th className="py-3 px-4 whitespace-nowrap">Cơ cấu / Hợp nhất từ</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleSort('areaKm2')}
                        className="inline-flex items-center gap-1.5 hover:text-slate-900 dark:hover:text-white cursor-pointer ml-auto"
                      >
                        <span>Diện tích (km²)</span>
                        {renderSortIcon('areaKm2')}
                      </button>
                    </th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleSort('population')}
                        className="inline-flex items-center gap-1.5 hover:text-slate-900 dark:hover:text-white cursor-pointer ml-auto"
                      >
                        <span>Dân số (người)</span>
                        {renderSortIcon('population')}
                      </button>
                    </th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleSort('density')}
                        className="inline-flex items-center gap-1.5 hover:text-slate-900 dark:hover:text-white cursor-pointer ml-auto"
                      >
                        <span>Mật độ (/km²)</span>
                        {renderSortIcon('density')}
                      </button>
                    </th>
                    <th className="py-3 px-3 text-right whitespace-nowrap">Hỏi AI</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800">
                  {sortedProvinces.map((unit) => {
                    const density = Math.round(getDensity(unit));
                    return (
                      <tr
                        key={unit.id}
                        className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                      >
                        <td className="py-3 px-4 font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                          {unit.name}
                          {unit.isCity && (
                            <span className="ml-1.5 text-[11px] font-medium text-red-700 dark:text-red-400">
                              · TP TW
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap hidden lg:table-cell">
                          {unit.regionShort}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300 min-w-[200px]">
                          {unit.oldNote}
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-xs sm:text-sm text-slate-800 dark:text-slate-200 tabular-nums whitespace-nowrap">
                          {formatNumber(unit.areaKm2, 1)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-xs sm:text-sm text-slate-800 dark:text-slate-200 tabular-nums whitespace-nowrap">
                          {formatNumber(unit.population)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-xs sm:text-sm text-slate-800 dark:text-slate-200 tabular-nums whitespace-nowrap">
                          {formatNumber(density)}
                        </td>
                        <td className="py-3 px-3 text-right">
                          <button
                            type="button"
                            onClick={() =>
                              onAskAI(
                                `So sánh nhanh vị trí, diện tích (${formatNumber(unit.areaKm2, 1)} km²), dân số (${formatNumber(unit.population)} người) và thế mạnh nổi bật của ${unit.name} sau sáp nhập 2025.`
                              )
                            }
                            className="p-1.5 rounded-lg text-slate-500 hover:text-primary dark:text-slate-400 dark:hover:text-blue-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                            title={`Hỏi AI về ${unit.name}`}
                            aria-label={`Hỏi AI về ${unit.name}`}
                          >
                            <MessageSquare className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="px-4 py-3 border-t border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center justify-between gap-2">
              <span>Nguồn: Nghị quyết số 202/2025/QH15 của Quốc hội (hiệu lực 01/07/2025).</span>
              <span className="tabular-nums">Hiển thị {sortedProvinces.length}/34 đơn vị</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
