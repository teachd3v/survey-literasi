import { useState, useEffect, useMemo } from 'react';
import { Radar, RadarChart, PolarGrid, PolarAngleAxis, ResponsiveContainer, Tooltip, Legend } from 'recharts';
import { fetchNeonIndicators } from '../../services/neon';
import { fetchInstrumen } from '../../services/googleSheets';

const catInfo = (v, surveyType) => {
  if (surveyType === 'minatbaca') {
    if (v >= 4.2) return { label: 'Sangat Tinggi', cls: 'bg-emerald-100 text-emerald-700' };
    if (v >= 3.4) return { label: 'Tinggi',        cls: 'bg-sky-100 text-sky-700' };
    if (v >= 2.6) return { label: 'Sedang',        cls: 'bg-blue-100 text-blue-700' };
    if (v >= 1.8) return { label: 'Rendah',        cls: 'bg-amber-100 text-amber-700' };
    return               { label: 'Sangat Rendah', cls: 'bg-red-100 text-red-600' };
  } else {
    const s = v * 25;
    if (s >= 86) return { label: 'Membudaya',        cls: 'bg-emerald-100 text-emerald-700' };
    if (s >= 71) return { label: 'Berkembang',       cls: 'bg-sky-100 text-sky-700' };
    if (s >= 56) return { label: 'Mulai Berkembang', cls: 'bg-blue-100 text-blue-700' };
    if (s >= 40) return { label: 'Mulai Tumbuh',     cls: 'bg-amber-100 text-amber-700' };
    return              { label: 'Perlu Intervensi', cls: 'bg-red-100 text-red-600' };
  }
};

// Keep first 3 words for radar axis label
const shortLabel = (name) => name.split(' ').slice(0, 3).join(' ');

// Build grouped cluster data from raw API scores + instrument map, including baseline & endline comparison
function buildClusters(data, baselineData, endlineData, instrumen, lingkup) {
  if (!instrumen || !instrumen[lingkup] || data.length === 0) return null;

  const detail = {};            // kode → { indikator, variabel }
  const orderMap = new Map();   // variabel → first kode (or just preserves order)

  instrumen[lingkup].forEach(q => {
    if (!q.kode) return;
    detail[q.kode] = q;
    if (!orderMap.has(q.variabel)) orderMap.set(q.variabel, q.variabel);
  });

  const baseMap = Object.fromEntries((baselineData || []).map(i => [i.indicator, i.value]));
  const endMap = Object.fromEntries((endlineData || []).map(i => [i.indicator, i.value]));

  const groups = {};
  data.forEach(item => {
    const info = detail[item.indicator];
    if (!info) return;
    const key = info.variabel;
    if (!groups[key]) groups[key] = [];
    const bVal = baseMap[item.indicator] ?? null;
    const eVal = endMap[item.indicator] ?? null;
    groups[key].push({
      kode: item.indicator,
      indikator: info.indikator,
      deskripsi: info.deskripsi,
      value: item.value,
      baselineValue: bVal,
      endlineValue: eVal,
      delta: bVal !== null && eVal !== null ? eVal - bVal : null
    });
  });

  return [...orderMap.entries()]
    .filter(([kv]) => groups[kv])
    .map(([kv, variabel]) => {
      const scores = [...groups[kv]].sort((a, b) => {
        const numA = parseFloat(a.kode.match(/\d+$/)?.[0] || 0);
        const numB = parseFloat(b.kode.match(/\d+$/)?.[0] || 0);
        return numA - numB;
      });
      const avg = scores.reduce((s, i) => s + i.value, 0) / scores.length;

      const validBase = scores.filter(s => s.baselineValue !== null);
      const validEnd = scores.filter(s => s.endlineValue !== null);
      const baselineAvg = validBase.length > 0
        ? validBase.reduce((s, i) => s + i.baselineValue, 0) / validBase.length
        : null;
      const endlineAvg = validEnd.length > 0
        ? validEnd.reduce((s, i) => s + i.endlineValue, 0) / validEnd.length
        : null;
      const deltaAvg = baselineAvg !== null && endlineAvg !== null ? endlineAvg - baselineAvg : null;

      return {
        kode_variabel: '',
        variabel,
        avg,
        baselineAvg,
        endlineAvg,
        deltaAvg,
        scores
      };
    });
}

const CustomRadarTooltip = ({ active, payload }) => {
  if (!active || !payload?.length) return null;
  const row = payload[0]?.payload;
  if (!row) return null;
  const sType = row.surveyType || 'literasi';
  const maxStr = sType === 'minatbaca' ? '5.00' : '4.00';

  return (
    <div className="bg-slate-900 text-white border border-slate-700 rounded-xl shadow-xl px-3.5 py-2.5 text-xs">
      <p className="font-black text-white mb-1.5">{row.fullLabel}</p>
      {payload.map(entry => (
        <p key={entry.name} className="font-bold flex items-center justify-between gap-4 mt-0.5" style={{ color: entry.color }}>
          <span>{entry.name}:</span>
          <span>{Number(entry.value || 0).toFixed(2)} / {maxStr}</span>
        </p>
      ))}
      {row.baseline !== null && row.endline !== null && (
        <p className="font-black text-[11px] mt-1.5 pt-1.5 border-t border-slate-800 text-slate-300 flex justify-between gap-4">
          <span>Selisih Tren:</span>
          <span className={row.endline - row.baseline >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
            {row.endline - row.baseline >= 0 ? '+' : ''}{(row.endline - row.baseline).toFixed(2)}
          </span>
        </p>
      )}
    </div>
  );
};

export default function IndicatorRadar({
  lingkup,
  surveyType = 'literasi',
  onDataLoaded,
  dateFrom,
  dateTo,
  tbmVisit,
  kabupaten,
  desa,
  sekolah,
  tbm,
  phase = 'all'
}) {
  const [data, setData] = useState([]);
  const [baselineData, setBaselineData] = useState([]);
  const [endlineData, setEndlineData] = useState([]);
  const [compareMode, setCompareMode] = useState(true);
  const [instrumen, setInstrumen] = useState(null);
  const [instrLoading, setInstrLoading] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Fetch instrument once per surveyType
  useEffect(() => {
    setInstrLoading(true);
    const sheet = surveyType === 'minatbaca' ? 'instrumen_minatbaca' : 'instrumen_literasi';
    fetchInstrumen(sheet)
      .then(d => setInstrumen(d))
      .catch(() => setInstrumen(null))
      .finally(() => setInstrLoading(false));
  }, [surveyType]);

  // Fetch per-indicator scores from DB (active phase + baseline + endline for trend overlay)
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    setData([]);

    const baseParams = { dateFrom, dateTo, tbmVisit, kabupaten, desa, sekolah, tbm };

    Promise.all([
      fetchNeonIndicators(surveyType, lingkup, { ...baseParams, phase }),
      fetchNeonIndicators(surveyType, lingkup, { ...baseParams, phase: 'baseline' }),
      fetchNeonIndicators(surveyType, lingkup, { ...baseParams, phase: 'endline' })
    ])
      .then(([activeRes, baseRes, endRes]) => {
        if (!cancelled) {
          const toArr = (d) => Array.isArray(d) ? d : (Array.isArray(d?.data) ? d.data : []);
          setData(toArr(activeRes));
          setBaselineData(toArr(baseRes));
          setEndlineData(toArr(endRes));
        }
      })
      .catch(e => { if (!cancelled) setError(e.response?.data?.error || e.message); })
      .finally(() => { if (!cancelled) setLoading(false); });

    return () => { cancelled = true; };
  }, [lingkup, surveyType, dateFrom, dateTo, tbmVisit, kabupaten, desa, sekolah, tbm, phase]);

  const clusters = useMemo(
    () => buildClusters(data, baselineData, endlineData, instrumen, lingkup),
    [data, baselineData, endlineData, instrumen, lingkup]
  );

  useEffect(() => {
    if (onDataLoaded && clusters) {
      onDataLoaded(clusters);
    }
  }, [clusters, onDataLoaded]);

  if (loading || instrLoading) return (
    <div className="h-64 flex items-center justify-center text-slate-400 font-bold animate-pulse">
      Menghitung Rumpun Indikator...
    </div>
  );

  if (error) return (
    <div className="h-64 flex items-center justify-center">
      <div className="text-center">
        <p className="text-red-500 font-bold text-sm mb-1">Gagal memuat indikator</p>
        <p className="text-slate-400 text-xs font-mono">{error}</p>
      </div>
    </div>
  );

  if (data.length === 0) return (
    <div className="h-64 flex items-center justify-center">
      <p className="text-slate-400 font-bold text-sm">
        Belum ada data untuk lingkup <span className="text-slate-600">{lingkup}</span>
      </p>
    </div>
  );

  if (!clusters || clusters.length === 0) return (
    <div className="h-64 flex items-center justify-center">
      <p className="text-slate-400 font-bold text-sm">Struktur rumpun belum tersedia</p>
    </div>
  );

  const hasBothPhases = baselineData.length > 0 && endlineData.length > 0;

  // Radar uses sheet order (clusters, not sorted) for consistent shape
  const radarData = clusters.map(c => ({
    label:      shortLabel(c.variabel),
    fullLabel:  c.variabel,
    value:      parseFloat(c.avg.toFixed(2)),
    baseline:   c.baselineAvg !== null ? parseFloat(c.baselineAvg.toFixed(2)) : null,
    endline:    c.endlineAvg !== null ? parseFloat(c.endlineAvg.toFixed(2)) : null,
    fullMark:   surveyType === 'minatbaca' ? 5 : 4,
    surveyType: surveyType,
  }));

  const ClusterItem = ({ c, index }) => {
    const [isExpanded, setIsExpanded] = useState(false);
    const cat = catInfo(c.avg, surveyType);
    
    return (
      <div className="bg-slate-50 rounded-2xl border border-slate-100 overflow-hidden transition-all duration-300">
        {/* Cluster header (Clickable) */}
        <div 
          className="flex items-center justify-between p-4 gap-3 cursor-pointer hover:bg-slate-100/50"
          onClick={() => setIsExpanded(!isExpanded)}
        >
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-slate-900 text-white flex items-center justify-center font-black text-sm shrink-0">
              {index + 1}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-slate-800 font-bold text-sm leading-snug">{c.variabel}</p>
              <div className="flex flex-wrap items-center gap-2 mt-1">
                <span className={`text-[9px] font-black px-2 py-0.5 rounded-full inline-block ${cat.cls}`}>
                  {cat.label}
                </span>
                <span className="text-slate-400 text-[10px] font-bold">
                  {c.scores.length} Indikator
                </span>
                {compareMode && c.baselineAvg !== null && c.endlineAvg !== null && (
                  <span className="text-[10px] font-bold text-slate-500">
                    • Baseline <strong className="text-slate-700">{c.baselineAvg.toFixed(2)}</strong> → Endline <strong className="text-sky-600">{c.endlineAvg.toFixed(2)}</strong>
                  </span>
                )}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            {compareMode && c.deltaAvg !== null && (
              <span className={`px-2 py-0.5 rounded-lg text-[10px] font-black ${
                c.deltaAvg > 0
                  ? 'bg-emerald-100 text-emerald-700'
                  : c.deltaAvg < 0
                    ? 'bg-rose-100 text-rose-600'
                    : 'bg-slate-200 text-slate-600'
              }`}>
                {c.deltaAvg > 0 ? '▲ +' : c.deltaAvg < 0 ? '▼ ' : ''}{c.deltaAvg.toFixed(2)}
              </span>
            )}
            <div className="text-right">
              <div className="text-xl font-black text-slate-900">{c.avg.toFixed(2)}</div>
              <div className="text-[10px] text-slate-400 font-bold">/ {surveyType === 'minatbaca' ? '5.00' : '4.00'}</div>
            </div>
            {/* Chevron Icon */}
            <div className={`w-8 h-8 rounded-full bg-slate-200 flex items-center justify-center text-slate-500 transition-transform duration-300 ${isExpanded ? 'rotate-180' : ''}`}>
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M19 9l-7 7-7-7" />
              </svg>
            </div>
          </div>
        </div>

        {/* Individual indicators inside the cluster (Collapsible) */}
        <div 
          className={`border-slate-100 overflow-hidden transition-all duration-300 ease-in-out ${isExpanded ? 'max-h-[1000px] border-t opacity-100' : 'max-h-0 opacity-0'}`}
        >
          {c.scores.map((s, i) => (
            <div
              key={s.kode}
              className={`flex items-start gap-3 px-4 py-2.5 ${i < c.scores.length - 1 ? 'border-b border-slate-100' : ''} bg-white`}
            >
              <span className="text-[10px] font-black bg-slate-200 text-slate-500 px-1.5 py-0.5 rounded shrink-0 mt-0.5">
                {s.kode}
              </span>
              <div className="flex-1 min-w-0">
                <p className="text-slate-600 text-xs font-medium leading-snug">{s.deskripsi || s.indikator}</p>
                {compareMode && s.baselineValue !== null && s.endlineValue !== null && (
                  <p className="text-[10px] font-bold text-slate-400 mt-0.5">
                    Baseline: {s.baselineValue.toFixed(2)} → Endline: {s.endlineValue.toFixed(2)}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-2 shrink-0 mt-0.5">
                {compareMode && s.delta !== null && (
                  <span className={`text-[10px] font-black px-1.5 py-0.5 rounded ${
                    s.delta > 0 ? 'bg-emerald-50 text-emerald-600' : s.delta < 0 ? 'bg-rose-50 text-rose-500' : 'bg-slate-100 text-slate-400'
                  }`}>
                    {s.delta > 0 ? '+' : ''}{s.delta.toFixed(2)}
                  </span>
                )}
                <span className={`text-xs font-black tabular-nums ${
                  s.value >= 3.0 ? 'text-emerald-600' : s.value >= 2.0 ? 'text-amber-600' : 'text-red-500'
                }`}>
                  {s.value.toFixed(2)}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div>
      {hasBothPhases && (
        <div className="flex items-center justify-end mb-4">
          <button
            onClick={() => setCompareMode(prev => !prev)}
            className={`px-3.5 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-widest border transition-all cursor-pointer ${
              compareMode
                ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                : 'bg-slate-50 text-slate-500 border-slate-200 hover:bg-slate-100'
            }`}
          >
            {compareMode ? '✓ Layer Baseline vs Endline Aktif' : 'Tampilkan Layer Baseline vs Endline'}
          </button>
        </div>
      )}

      <div className="flex flex-col xl:flex-row gap-8 items-start">
        {/* Radar Chart — shows cluster averages */}
        <div className="w-full xl:w-[40%] h-[380px] shrink-0">
          <ResponsiveContainer width="100%" height="100%">
            <RadarChart cx="50%" cy="50%" outerRadius="65%" data={radarData}>
              <PolarGrid stroke="#e2e8f0" />
              <PolarAngleAxis
                dataKey="label"
                tick={{ fill: '#64748b', fontSize: 10, fontWeight: 700 }}
              />
              {compareMode && hasBothPhases ? (
                <>
                  <Radar
                    name="Baseline (Mei-Jun)"
                    dataKey="baseline"
                    stroke="#64748b"
                    fill="#94a3b8"
                    fillOpacity={0.25}
                    strokeWidth={2}
                    strokeDasharray="4 3"
                  />
                  <Radar
                    name="Endline (Nov)"
                    dataKey="endline"
                    stroke={surveyType === 'minatbaca' ? '#059669' : '#0284c7'}
                    fill={surveyType === 'minatbaca' ? '#10b981' : '#0ea5e9'}
                    fillOpacity={0.4}
                    strokeWidth={2.5}
                  />
                  <Legend wrapperStyle={{ fontSize: '11px', fontWeight: 800 }} />
                </>
              ) : (
                <Radar
                  name="Rata-rata Rumpun"
                  dataKey="value"
                  stroke="#0284c7"
                  fill="#0ea5e9"
                  fillOpacity={0.4}
                />
              )}
              <Tooltip content={<CustomRadarTooltip />} />
            </RadarChart>
          </ResponsiveContainer>
        </div>

        {/* Cluster detail list */}
        <div className="w-full xl:w-[60%] max-h-[600px] overflow-y-auto pr-1 space-y-3">
          {clusters.map((c, index) => <ClusterItem key={c.variabel} c={c} index={index} />)}
        </div>
      </div>
    </div>
  );
}
