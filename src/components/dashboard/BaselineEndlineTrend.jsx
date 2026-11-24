import React from 'react';
import { TrendingUp, TrendingDown, Minus, Calendar, Users, ArrowRight, BarChart3 } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';

const getScoreCategory = (score, surveyType) => {
  if (!score || score <= 0) return { label: 'Belum Ada Data', cls: 'bg-slate-100 text-slate-400', dot: 'bg-slate-300' };
  if (surveyType === 'minatbaca') {
    if (score >= 4.2) return { label: 'Sangat Tinggi', cls: 'bg-emerald-100 text-emerald-700', dot: 'bg-emerald-500' };
    if (score >= 3.4) return { label: 'Tinggi', cls: 'bg-sky-100 text-sky-700', dot: 'bg-sky-500' };
    if (score >= 2.6) return { label: 'Sedang', cls: 'bg-blue-100 text-blue-700', dot: 'bg-blue-500' };
    if (score >= 1.8) return { label: 'Rendah', cls: 'bg-amber-100 text-amber-700', dot: 'bg-amber-500' };
    return { label: 'Sangat Rendah', cls: 'bg-rose-100 text-rose-700', dot: 'bg-rose-500' };
  } else {
    const pct = score * 25;
    if (pct >= 86) return { label: 'Membudaya', cls: 'bg-emerald-100 text-emerald-700', dot: 'bg-emerald-500' };
    if (pct >= 71) return { label: 'Berkembang', cls: 'bg-sky-100 text-sky-700', dot: 'bg-sky-500' };
    if (pct >= 56) return { label: 'Mulai Berkembang', cls: 'bg-blue-100 text-blue-700', dot: 'bg-blue-500' };
    if (pct >= 40) return { label: 'Mulai Tumbuh', cls: 'bg-amber-100 text-amber-700', dot: 'bg-amber-500' };
    return { label: 'Perlu Intervensi', cls: 'bg-rose-100 text-rose-700', dot: 'bg-rose-500' };
  }
};

const CustomTrendTooltip = ({ active, payload, label, maxScore }) => {
  if (!active || !payload?.length) return null;
  const bData = payload.find(p => p.dataKey === 'baseline')?.payload;
  if (!bData) return null;
  const delta = bData.endline - bData.baseline;

  return (
    <div className="bg-slate-900 text-white border border-slate-700 rounded-2xl shadow-2xl p-4 text-xs min-w-[210px]">
      <p className="font-black text-white uppercase tracking-wider mb-3 pb-2 border-b border-slate-800">{label}</p>
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-2 text-slate-300 font-bold">
            <span className="w-2.5 h-2.5 rounded-full bg-slate-400"></span>
            Baseline (Mei-Jun)
          </span>
          <span className="font-black text-white">
            {bData.baseline.toFixed(2)} <span className="text-slate-400 font-normal">({bData.baselineCount} resp)</span>
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-2 text-sky-300 font-bold">
            <span className="w-2.5 h-2.5 rounded-full bg-sky-400"></span>
            Endline (Nov)
          </span>
          <span className="font-black text-sky-400">
            {bData.endline.toFixed(2)} <span className="text-slate-400 font-normal">({bData.endlineCount} resp)</span>
          </span>
        </div>
        {bData.baselineCount > 0 && bData.endlineCount > 0 && (
          <div className="pt-2 mt-2 border-t border-slate-800 flex items-center justify-between">
            <span className="text-slate-400 font-bold">Selisih Tren</span>
            <span className={`font-black ${delta > 0 ? 'text-emerald-400' : delta < 0 ? 'text-rose-400' : 'text-slate-300'}`}>
              {delta > 0 ? '+' : ''}{delta.toFixed(2)} / {maxScore}.00
            </span>
          </div>
        )}
      </div>
    </div>
  );
};

export default function BaselineEndlineTrend({
  phaseTrend,
  surveyType = 'literasi',
  activePhase = 'all',
  onSelectPhase,
  activeFiltersLabel = 'Semua Wilayah & Lingkup'
}) {
  if (!phaseTrend) return null;

  const maxScore = surveyType === 'minatbaca' ? 5 : 4;
  const baseline = phaseTrend.baseline || { totalResponses: 0, avgScore: 0, lingkupStats: [] };
  const endline = phaseTrend.endline || { totalResponses: 0, avgScore: 0, lingkupStats: [] };

  const hasBaseline = baseline.totalResponses > 0;
  const hasEndline = endline.totalResponses > 0;
  const hasBoth = hasBaseline && hasEndline;

  const deltaScore = hasBoth ? endline.avgScore - baseline.avgScore : 0;
  const deltaPct = hasBoth && baseline.avgScore > 0 ? ((deltaScore / baseline.avgScore) * 100) : 0;

  const baselineCat = getScoreCategory(baseline.avgScore, surveyType);
  const endlineCat = getScoreCategory(endline.avgScore, surveyType);

  const scopes = surveyType === 'minatbaca'
    ? ['SD KELAS 1-3', 'SD KELAS 4-6', 'SMP-SMA', 'DEWASA']
    : ['SEKOLAH', 'KELUARGA', 'MASYARAKAT'];

  const baselineMap = Object.fromEntries(
    (baseline.lingkupStats || []).map(item => [item.lingkup?.toUpperCase(), item])
  );
  const endlineMap = Object.fromEntries(
    (endline.lingkupStats || []).map(item => [item.lingkup?.toUpperCase(), item])
  );

  const chartData = scopes.map(scope => {
    const bItem = baselineMap[scope];
    const eItem = endlineMap[scope];
    const bScore = bItem ? bItem.avg_score : 0;
    const eScore = eItem ? eItem.avg_score : 0;
    const bCount = bItem ? bItem.count : 0;
    const eCount = eItem ? eItem.count : 0;
    const diff = bCount > 0 && eCount > 0 ? eScore - bScore : null;

    return {
      lingkup: scope,
      baseline: parseFloat(bScore.toFixed(2)),
      endline: parseFloat(eScore.toFixed(2)),
      baselineCount: bCount,
      endlineCount: eCount,
      diff
    };
  });

  const accentBg = surveyType === 'minatbaca' ? 'from-emerald-600 to-teal-600' : 'from-sky-600 to-blue-600';
  const endlineBarColor = surveyType === 'minatbaca' ? '#10b981' : '#0284c7';

  return (
    <div className="bg-white rounded-[2.5rem] border border-slate-200 p-6 md:p-8 shadow-2xl shadow-slate-200/60 mb-8 relative overflow-hidden">
      {/* Top Bar: Title & Quick Phase Selector */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-6 mb-6 border-b border-slate-100">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest text-white bg-gradient-to-r ${accentBg} shadow-sm`}>
              <BarChart3 className="w-3 h-3" /> Evaluasi Dampak Program
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest bg-slate-100 text-slate-600">
              {activeFiltersLabel}
            </span>
          </div>
          <h2 className="text-2xl md:text-3xl font-black text-slate-900 tracking-tight">
            Tren Pengukuran Baseline vs Endline
          </h2>
          <p className="text-slate-500 text-xs md:text-sm font-medium mt-0.5">
            Komparasi capaian awal <span className="font-bold text-slate-700">Baseline (Mei – Juni 2026)</span> terhadap capaian akhir <span className="font-bold text-slate-700">Endline (November 2026)</span>
          </p>
        </div>

        {/* Phase Filter Switcher */}
        {onSelectPhase && (
          <div className="flex flex-wrap items-center gap-1.5 bg-slate-100 p-1.5 rounded-2xl border border-slate-200/70 self-start lg:self-auto">
            {[
              { id: 'all', label: 'Semua Data', sub: 'Gabungan' },
              { id: 'baseline', label: 'Baseline', sub: 'Mei–Jun' },
              { id: 'endline', label: 'Endline', sub: 'Nov' },
            ].map(tab => {
              const isActive = activePhase === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => onSelectPhase(tab.id)}
                  className={`px-3.5 py-2 rounded-xl text-left transition-all cursor-pointer ${
                    isActive
                      ? 'bg-slate-900 text-white shadow-md scale-[1.02]'
                      : 'text-slate-600 hover:bg-white/70'
                  }`}
                >
                  <div className="text-[10px] font-black uppercase tracking-wider leading-none">{tab.label}</div>
                  <div className={`text-[9px] font-bold mt-0.5 ${isActive ? 'text-sky-300' : 'text-slate-400'}`}>{tab.sub}</div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Summary Cards: Baseline vs Endline vs Delta */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mb-8 items-stretch">
        {/* Card 1: Baseline */}
        <div
          onClick={() => onSelectPhase && onSelectPhase(activePhase === 'baseline' ? 'all' : 'baseline')}
          className={`lg:col-span-4 rounded-3xl p-6 border-2 transition-all cursor-pointer flex flex-col justify-between ${
            activePhase === 'baseline'
              ? 'bg-slate-900 text-white border-slate-900 shadow-xl'
              : 'bg-slate-50/80 hover:bg-slate-100/70 border-slate-200/80 text-slate-900'
          }`}
        >
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className={`inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest px-2.5 py-1 rounded-lg ${
                activePhase === 'baseline' ? 'bg-white/10 text-slate-200' : 'bg-slate-200/80 text-slate-600'
              }`}>
                <Calendar className="w-3 h-3" /> Tahap Baseline
              </span>
              <span className={`text-[11px] font-bold ${activePhase === 'baseline' ? 'text-slate-400' : 'text-slate-500'}`}>
                Mei – Juni 2026
              </span>
            </div>
            <div className="flex items-baseline gap-2 mt-2">
              <span className="text-4xl md:text-5xl font-black tracking-tighter">
                {baseline.avgScore.toFixed(2)}
              </span>
              <span className={`text-xs font-bold ${activePhase === 'baseline' ? 'text-slate-400' : 'text-slate-400'}`}>
                / {maxScore}.00 ({((baseline.avgScore / maxScore) * 100).toFixed(1)}%)
              </span>
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-current/10 flex items-center justify-between">
            <span className={`text-[10px] font-black px-2.5 py-1 rounded-full ${baselineCat.cls}`}>
              {baselineCat.label}
            </span>
            <span className={`inline-flex items-center gap-1.5 text-xs font-black ${activePhase === 'baseline' ? 'text-slate-300' : 'text-slate-600'}`}>
              <Users className="w-3.5 h-3.5" /> {baseline.totalResponses.toLocaleString()} Responden
            </span>
          </div>
        </div>

        {/* Card 2: Endline */}
        <div
          onClick={() => onSelectPhase && onSelectPhase(activePhase === 'endline' ? 'all' : 'endline')}
          className={`lg:col-span-4 rounded-3xl p-6 border-2 transition-all cursor-pointer flex flex-col justify-between ${
            activePhase === 'endline'
              ? 'bg-sky-900 text-white border-sky-900 shadow-xl'
              : surveyType === 'minatbaca'
                ? 'bg-emerald-50/60 hover:bg-emerald-50 border-emerald-200 text-slate-900'
                : 'bg-sky-50/60 hover:bg-sky-50 border-sky-200 text-slate-900'
          }`}
        >
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className={`inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest px-2.5 py-1 rounded-lg ${
                activePhase === 'endline'
                  ? 'bg-white/15 text-sky-200'
                  : surveyType === 'minatbaca'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-sky-600 text-white'
              }`}>
                <Calendar className="w-3 h-3" /> Tahap Endline
              </span>
              <span className={`text-[11px] font-bold ${activePhase === 'endline' ? 'text-sky-200' : 'text-slate-500'}`}>
                1 – 30 Nov 2026
              </span>
            </div>
            <div className="flex items-baseline gap-2 mt-2">
              <span className="text-4xl md:text-5xl font-black tracking-tighter">
                {endline.avgScore.toFixed(2)}
              </span>
              <span className={`text-xs font-bold ${activePhase === 'endline' ? 'text-sky-200' : 'text-slate-400'}`}>
                / {maxScore}.00 ({((endline.avgScore / maxScore) * 100).toFixed(1)}%)
              </span>
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-current/10 flex items-center justify-between">
            <span className={`text-[10px] font-black px-2.5 py-1 rounded-full ${endlineCat.cls}`}>
              {endlineCat.label}
            </span>
            <span className={`inline-flex items-center gap-1.5 text-xs font-black ${activePhase === 'endline' ? 'text-sky-200' : 'text-slate-700'}`}>
              <Users className="w-3.5 h-3.5" /> {endline.totalResponses.toLocaleString()} Responden
            </span>
          </div>
        </div>

        {/* Card 3: Delta / Growth Highlight */}
        <div className="lg:col-span-4 rounded-3xl p-6 bg-slate-900 text-white flex flex-col justify-between relative overflow-hidden">
          <div className={`absolute -right-10 -bottom-10 w-40 h-40 rounded-full blur-3xl opacity-20 ${
            deltaScore > 0 ? 'bg-emerald-400' : deltaScore < 0 ? 'bg-rose-400' : 'bg-sky-400'
          }`}></div>

          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                Selisih & Tren Perubahan
              </span>
              {hasBoth && (
                <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase ${
                  deltaScore > 0
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                    : deltaScore < 0
                      ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                      : 'bg-slate-700 text-slate-300'
                }`}>
                  {deltaScore > 0 ? 'Meningkat' : deltaScore < 0 ? 'Menurun' : 'Stabil'}
                </span>
              )}
            </div>

            {hasBoth ? (
              <div className="flex items-center gap-3 mt-2">
                <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
                  deltaScore > 0 ? 'bg-emerald-500/20 text-emerald-400' : deltaScore < 0 ? 'bg-rose-500/20 text-rose-400' : 'bg-slate-800 text-slate-400'
                }`}>
                  {deltaScore > 0 ? <TrendingUp className="w-6 h-6" /> : deltaScore < 0 ? <TrendingDown className="w-6 h-6" /> : <Minus className="w-6 h-6" />}
                </div>
                <div>
                  <div className={`text-3xl md:text-4xl font-black tracking-tighter ${
                    deltaScore > 0 ? 'text-emerald-400' : deltaScore < 0 ? 'text-rose-400' : 'text-white'
                  }`}>
                    {deltaScore > 0 ? '+' : ''}{deltaScore.toFixed(2)} <span className="text-sm font-bold text-slate-400">poin</span>
                  </div>
                  <div className="text-xs font-bold text-slate-300">
                    {deltaPct > 0 ? '+' : ''}{deltaPct.toFixed(1)}% dibanding Baseline
                  </div>
                </div>
              </div>
            ) : (
              <div className="py-3">
                <p className="text-sm font-bold text-slate-300">
                  {!hasBaseline && !hasEndline
                    ? 'Belum ada data pada filter ini'
                    : !hasBaseline
                      ? 'Data Baseline (Mei–Jun) belum tersedia untuk filter ini'
                      : 'Data Endline (Nov) belum tersedia untuk filter ini'}
                </p>
              </div>
            )}
          </div>

          <div className="mt-5 pt-4 border-t border-white/10 flex items-center justify-between text-[11px]">
            <span className="text-slate-400 font-bold">Pergeseran Kategori:</span>
            <div className="flex items-center gap-1.5 font-black">
              <span className="text-slate-300">{baselineCat.label}</span>
              <ArrowRight className="w-3.5 h-3.5 text-sky-400" />
              <span className={deltaScore >= 0 ? 'text-emerald-400' : 'text-rose-400'}>{endlineCat.label}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Visual Chart + Per-Lingkup Trend Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center bg-slate-50/70 rounded-3xl p-6 border border-slate-100">
        {/* Left: Recharts Grouped Bar Chart */}
        <div className="lg:col-span-7">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-black uppercase tracking-widest text-slate-700">
                Grafik Komparasi per {surveyType === 'minatbaca' ? 'Jenjang Usia' : 'Ekosistem'}
              </h3>
              <p className="text-xs text-slate-400 font-medium">Perbandingan rata-rata skor indeks (Skala {maxScore}.00)</p>
            </div>
            <div className="flex items-center gap-4 text-[11px] font-black">
              <span className="flex items-center gap-1.5 text-slate-600">
                <span className="w-3 h-3 rounded bg-slate-400 inline-block"></span> Baseline
              </span>
              <span className="flex items-center gap-1.5 text-slate-800">
                <span className="w-3 h-3 rounded inline-block" style={{ backgroundColor: endlineBarColor }}></span> Endline
              </span>
            </div>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }} barGap={6}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis
                  dataKey="lingkup"
                  tick={{ fill: '#475569', fontSize: 11, fontWeight: 800 }}
                  axisLine={{ stroke: '#cbd5e1' }}
                  tickLine={false}
                />
                <YAxis
                  domain={[0, maxScore]}
                  tick={{ fill: '#94a3b8', fontSize: 11, fontWeight: 700 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip content={<CustomTrendTooltip maxScore={maxScore} />} cursor={{ fill: '#f1f5f9' }} />
                <Bar dataKey="baseline" name="Baseline (Mei-Jun)" fill="#94a3b8" radius={[8, 8, 0, 0]} maxBarSize={42} />
                <Bar dataKey="endline" name="Endline (Nov)" fill={endlineBarColor} radius={[8, 8, 0, 0]} maxBarSize={42} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Right: Detailed Per-Scope Delta Breakdown */}
        <div className="lg:col-span-5 space-y-3">
          <div className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">
            Rincian Tren per {surveyType === 'minatbaca' ? 'Jenjang' : 'Ekosistem'}
          </div>
          {chartData.map(item => {
            const hasDiff = item.diff !== null;
            const isUp = hasDiff && item.diff > 0;
            const isDown = hasDiff && item.diff < 0;

            return (
              <div key={item.lingkup} className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-sm flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-black text-xs text-slate-800 uppercase tracking-wider truncate">
                    {item.lingkup}
                  </div>
                  <div className="flex items-center gap-2 mt-1 text-[11px] font-bold text-slate-500">
                    <span>Baseline: <strong className="text-slate-700">{item.baseline.toFixed(2)}</strong> <span className="text-[10px] text-slate-400">({item.baselineCount})</span></span>
                    <span>→</span>
                    <span>Endline: <strong className={surveyType === 'minatbaca' ? 'text-emerald-600' : 'text-sky-600'}>{item.endline.toFixed(2)}</strong> <span className="text-[10px] text-slate-400">({item.endlineCount})</span></span>
                  </div>
                </div>

                <div className="shrink-0 text-right">
                  {hasDiff ? (
                    <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-black ${
                      isUp
                        ? 'bg-emerald-100 text-emerald-700'
                        : isDown
                          ? 'bg-rose-100 text-rose-600'
                          : 'bg-slate-100 text-slate-600'
                    }`}>
                      {isUp ? '▲' : isDown ? '▼' : '='} {isUp ? '+' : ''}{item.diff.toFixed(2)}
                    </span>
                  ) : (
                    <span className="inline-block px-2.5 py-1 rounded-xl text-[10px] font-bold bg-slate-100 text-slate-400">
                      {item.baselineCount === 0 && item.endlineCount === 0
                        ? 'Kosong'
                        : item.baselineCount === 0
                          ? 'Hanya Endline'
                          : 'Hanya Baseline'}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
