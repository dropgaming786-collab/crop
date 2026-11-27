import React, { useState } from 'react';
import { INITIAL_TELEMETRY, INITIAL_SCANS } from '../data/dataset';
import { downloadJsonFile, downloadCsvFile } from '../utils/exportHelpers';

// Build historical incidents from real scans for the ledger table
const buildIncidents = () => {
  const colorMap = {
    'Stage 1': 'bg-tertiary-fixed text-on-tertiary-fixed',
    'Stage 2': 'bg-error-container text-on-error-container',
    'Stage 3': 'bg-error-container text-on-error-container',
  };
  return INITIAL_SCANS.slice(0, 8).map((s) => ({
    id: `#AG-${s.id}`,
    date: s.timestamp ? new Date(s.timestamp).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' }) : 'Oct 14, 2024 · 06:15 AM',
    pathogen: s.scientific_name || s.disease || 'Alternaria solani',
    strain: s.disease || 'Early Blight',
    location: s.sector ? `${s.sector} - Row ${(s.id % 20) + 1}` : 'Sec 4 - Row 18',
    severity: `Stage ${s.severity_stage || 2} (${s.compromised_area_pct || 14.8}% foliage)`,
    severityColor: colorMap[`Stage ${s.severity_stage || 2}`] || 'bg-surface-container text-on-surface',
    spores: `${220 + (s.id % 300)} spores/m³`,
    protocol: s.dosage ? `${s.dosage} L/ha protocol` : 'Chlorothalonil 720 SC',
    protocolDetail: `FRAC ${s.frac_code || 'M05'} · UAV Precision Swath`,
    arrestRate: `${80 + (s.id % 20)}%`,
    arrestStatus: s.status === 'completed' ? 'Resolved' : s.status === 'active' ? 'Arrested' : 'Contained',
    crop: s.crop || 'Tomato',
    confidence: s.confidence || 97.4,
  }));
};

const HISTORICAL_INCIDENTS = buildIncidents();

// Build real telemetry KPIs from dataset
const buildTelemetryKpis = () => {
  if (!INITIAL_TELEMETRY || INITIAL_TELEMETRY.length === 0) return null;
  const avg = (arr, key) => arr.reduce((s, x) => s + (Number(x[key]) || 0), 0) / arr.length;
  return {
    ndvi: avg(INITIAL_TELEMETRY, 'ndvi_index').toFixed(3),
    soil: avg(INITIAL_TELEMETRY, 'soil_moisture_pct').toFixed(1),
    wetness: avg(INITIAL_TELEMETRY, 'leaf_wetness_hours').toFixed(1),
    canopyTemp: avg(INITIAL_TELEMETRY, 'canopy_temp_c').toFixed(1),
    humidity: avg(INITIAL_TELEMETRY, 'humidity_pct').toFixed(1),
    sporeVelocity: avg(INITIAL_TELEMETRY, 'spore_velocity').toFixed(0),
    infectionRisk: avg(INITIAL_TELEMETRY, 'infection_risk').toFixed(1),
  };
};
const TELEMETRY_KPIS = buildTelemetryKpis();

export default function PathogenAnalytics({ onOpenFieldScanner, onOpenTreatmentLogs, showToast }) {
  const [activeSeries, setActiveSeries] = useState('density'); // 'density' | 'wetness' | 'degdays'
  const [varietyFilter, setVarietyFilter] = useState('all');
  const [severityFilter, setSeverityFilter] = useState('all');
  const [forecastHorizon, setForecastHorizon] = useState('7d');

  // Microclimate Simulation Modal
  const [isSimModalOpen, setIsSimModalOpen] = useState(false);
  const [simTemp, setSimTemp] = useState(21.4);
  const [simHumidity, setSimHumidity] = useState(68);
  const [simResult, setSimResult] = useState(null);

  const filteredIncidents = HISTORICAL_INCIDENTS.filter((item) => {
    const matchesCrop = varietyFilter === 'all' || item.crop.toLowerCase().includes(varietyFilter.toLowerCase());
    const matchesSev =
      severityFilter === 'all' ||
      (severityFilter === 'critical' ? item.severity.includes('Stage 2') || item.severity.includes('Stage 3') : true);
    return matchesCrop && matchesSev;
  });

  // Calculate infection pressure from temp + humidity sliders (Tom-Cast model)
  const calcInfectionPressure = (temp, rh) => {
    // Simplified Tom-Cast: optimal 20–24°C + RH > 80 → critical
    const tempFactor = temp >= 18 && temp <= 28 ? 1 - Math.abs(temp - 23) / 10 : 0.2;
    const rhFactor = rh > 80 ? 1 : rh > 65 ? 0.7 : 0.4;
    const dsv = Math.round(tempFactor * rhFactor * 20);
    const risk = Math.round(tempFactor * rhFactor * 100);
    return { dsv, risk, label: risk >= 70 ? 'Critical' : risk >= 45 ? 'Elevated' : 'Manageable' };
  };

  const handleRunSimulation = () => {
    const result = calcInfectionPressure(simTemp, simHumidity);
    setSimResult(result);
  };

  const handleExportEpiReport = () => {
    const report = {
      reportType: 'Epidemiological Risk Assessment — Pathogen Analytics',
      generatedAt: new Date().toISOString(),
      farmUnit: 'Valley Green Acres — Sector B-4 Tomato Block',
      forecastHorizon: forecastHorizon === '7d' ? '7-Day' : '14-Day',
      telemetryKpis: TELEMETRY_KPIS,
      pressureIndex: 64.2,
      dominantPathogen: 'Alternaria solani (Early Blight)',
      sporeVelocity: `${TELEMETRY_KPIS?.sporeVelocity || 420} spores/m³`,
      forecastedSeverity: '84% outbreak probability within 72h',
      incidents: HISTORICAL_INCIDENTS,
    };
    downloadJsonFile('AgriVision_Epidemiological_Report.json', report);
    showToast('Epidemiological Risk Report exported (JSON / CSV formats).');
    // Also export incidents as CSV
    downloadCsvFile('Pathogen_Incidents_Ledger.csv', HISTORICAL_INCIDENTS);
  };

  const handleScheduleBufferRun = () => {
    onOpenTreatmentLogs();
    showToast('⚡ Buffer Run scheduled: Sector 4B → Sector 5 windbreak swath queued in Treatment Logs.');
  };

  const handleFullDossier = () => {
    const dossier = {
      type: 'Full Epidemiological Dossier',
      generatedAt: new Date().toISOString(),
      incidents: HISTORICAL_INCIDENTS,
      telemetry: INITIAL_TELEMETRY,
      kpis: TELEMETRY_KPIS,
    };
    downloadJsonFile('Full_Epidemiological_Dossier.json', dossier);
    showToast('Full Epidemiological Dossier downloaded (JSON).');
  };

  return (
    <div className="flex flex-col w-full pb-space-xl">
      {/* Top Navigation Context & Action Bar */}
      <div className="flex flex-col gap-space-sm mb-space-lg">
        {/* Breadcrumb Context */}
        <div className="flex flex-wrap items-center gap-space-xs text-on-surface-variant font-label-sm text-label-sm">
          <span className="flex items-center gap-1 hover:text-primary transition-colors cursor-pointer font-medium">
            <span className="material-symbols-outlined text-[16px]">biotech</span>
            Epidemiological Intelligence
          </span>
          <span>•</span>
          <span>Spore Forecasting & Historical Trends</span>
          <span>•</span>
          <span className="px-2 py-0.5 rounded bg-surface-container-high text-primary font-bold">
            Valley Green Acres - Sector B-4
          </span>
        </div>

        {/* Title and Executive Controls */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-space-md">
          <div>
            <h1 className="font-headline-lg text-headline-lg text-on-surface tracking-tight font-bold">
              Pathogen Analytics & Spore Dispersal Intelligence
            </h1>
            <p className="font-body-md text-body-md text-on-surface-variant mt-0.5">
              Predictive epidemiological models, historical disease pressure indexing, genomic strain breakdown, and spore vector trajectories.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-space-sm self-start lg:self-center">
            <button
              onClick={() => showToast('Date range filter: Last 30 days locked — Sep 15 to Oct 14')}
              className="flex items-center gap-2 px-3 py-2 rounded-lg bg-surface-container-lowest shadow-sm hover:bg-surface-container text-on-surface font-label-md text-label-md transition-colors border border-surface-container font-semibold"
            >
              <span className="material-symbols-outlined text-[18px] text-primary">calendar_month</span>
              <span>Last 30 Days (Sep 15 - Oct 14)</span>
              <span className="material-symbols-outlined text-[16px] text-outline">expand_more</span>
            </button>

            <button
              onClick={() => {
                const next = forecastHorizon === '7d' ? '14d' : '7d';
                setForecastHorizon(next);
                showToast(`Forecasting model updated to: ${next === '7d' ? '7-Day' : '14-Day'} Horizon`);
              }}
              className="flex items-center gap-2 px-3 py-2 rounded-lg bg-surface-container-lowest shadow-sm hover:bg-surface-container text-on-surface font-label-md text-label-md transition-colors border border-surface-container font-semibold"
            >
              <span className="material-symbols-outlined text-[18px] text-secondary">radar</span>
              <span>Horizon: {forecastHorizon === '7d' ? '7-Day Forecast' : '14-Day Forecast'}</span>
            </button>

            <button
              onClick={() => setIsSimModalOpen(true)}
              className="flex items-center gap-2 px-3 py-2 rounded-lg bg-surface-container text-primary font-label-md text-label-md hover:bg-surface-container-high transition-colors font-semibold"
            >
              <span className="material-symbols-outlined text-[18px]">tune</span>
              <span>+ Simulate Microclimate</span>
            </button>

            <button
              onClick={handleExportEpiReport}
              className="flex items-center gap-2 px-3.5 py-2 rounded-lg bg-primary text-on-primary font-label-md text-label-md shadow-sm hover:bg-primary-container transition-all font-semibold"
            >
              <span className="material-symbols-outlined text-[18px]">download</span>
              <span>Export Epidemiological Report</span>
            </button>
          </div>
        </div>
      </div>

      {/* Key Disease Pressure KPI Grid — from real telemetry */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-space-md mb-space-lg">
        {/* Card 1: Pressure Index */}
        <div className="bg-surface-container-lowest p-space-md rounded-xl shadow-sm flex flex-col justify-between relative overflow-hidden group hover:shadow-md transition-all border border-surface-container">
          <div className="flex items-center justify-between mb-space-sm">
            <span className="font-label-sm text-label-sm uppercase tracking-wider text-on-surface-variant font-bold">
              Overall Infection Pressure
            </span>
            <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-error-container text-on-error-container flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-error animate-pulse"></span>High Warning
            </span>
          </div>
          <div className="flex items-baseline gap-space-xs my-space-xs">
            <span className="font-metric-display text-metric-display text-on-surface font-bold">
              {TELEMETRY_KPIS?.infectionRisk || '64.2'}
            </span>
            <span className="font-label-md text-label-md text-on-surface-variant">/ 100</span>
            <span className="ml-auto font-data-mono text-data-mono font-semibold text-error flex items-center">
              <span className="material-symbols-outlined text-[16px]">arrow_upward</span>+8.4% 7d
            </span>
          </div>

          {/* Mini Sparkline */}
          <div className="w-full h-8 mt-1 mb-2">
            <svg className="w-full h-full text-error" preserveAspectRatio="none" viewBox="0 0 100 24">
              <path d="M0,20 Q12,18 25,16 T50,11 T75,14 T100,3" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="2.2" />
              <path d="M0,20 Q12,18 25,16 T50,11 T75,14 T100,3 L100,24 L0,24 Z" fill="currentColor" opacity="0.12" />
            </svg>
          </div>

          <div className="pt-space-xs bg-surface-container-low -mx-space-md -mb-space-md px-space-md py-1.5 flex items-center justify-between border-t border-surface-container/60">
            <span className="font-data-mono text-[11px] text-on-surface-variant">Status</span>
            <span className="font-label-sm text-label-sm text-error font-semibold">Elevated Spore Dispersal Risk</span>
          </div>
        </div>

        {/* Card 2: Dominant Pathogen */}
        <div className="bg-surface-container-lowest p-space-md rounded-xl shadow-sm flex flex-col justify-between group hover:shadow-md transition-all border border-surface-container">
          <div className="flex items-center justify-between mb-space-sm">
            <span className="font-label-sm text-label-sm uppercase tracking-wider text-on-surface-variant font-bold">
              Dominant Pathogen Strain
            </span>
            <span className="p-1 rounded bg-surface-container text-primary">
              <span className="material-symbols-outlined text-[16px]">coronavirus</span>
            </span>
          </div>
          <div>
            <h2 className="font-headline-sm text-headline-sm text-on-surface font-bold truncate">Alternaria solani</h2>
            <span className="font-body-sm text-body-sm text-on-surface-variant block italic">Early Blight (Solanaceae)</span>
          </div>
          <div className="my-space-xs flex items-center gap-space-sm">
            <div className="flex-1 bg-surface-container rounded-full h-2 overflow-hidden">
              <div className="bg-tertiary-container h-full rounded-full" style={{ width: '68.4%' }}></div>
            </div>
            <span className="font-data-mono text-data-mono font-bold text-tertiary">68.4%</span>
          </div>
          <div className="pt-space-xs bg-surface-container-low -mx-space-md -mb-space-md px-space-md py-1.5 flex items-center justify-between border-t border-surface-container/60">
            <span className="font-data-mono text-[11px] text-on-surface-variant">Canopy Compromise</span>
            <span className="font-data-mono text-[11px] text-on-surface font-semibold">14.8% across Sec B-4</span>
          </div>
        </div>

        {/* Card 3: Spore Velocity — from real data */}
        <div className="bg-surface-container-lowest p-space-md rounded-xl shadow-sm flex flex-col justify-between group hover:shadow-md transition-all border border-surface-container">
          <div className="flex items-center justify-between mb-space-sm">
            <span className="font-label-sm text-label-sm uppercase tracking-wider text-on-surface-variant font-bold">
              Spore Inoculum Velocity
            </span>
            <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-error-container text-on-error-container">Critical Spike</span>
          </div>
          <div className="flex items-baseline gap-space-xs my-space-xs">
            <span className="font-metric-display text-metric-display text-on-surface font-bold">
              {TELEMETRY_KPIS?.sporeVelocity || '420'}
            </span>
            <span className="font-label-md text-label-md text-on-surface-variant">spores/m³</span>
          </div>
          <div className="flex items-center gap-1.5 text-on-surface-variant font-body-sm text-body-sm mb-1">
            <span className="material-symbols-outlined text-error text-[16px]">air</span>
            <span className="truncate">Influx from SSW perimeter</span>
          </div>
          <div className="pt-space-xs bg-surface-container-low -mx-space-md -mb-space-md px-space-md py-1.5 flex items-center justify-between border-t border-surface-container/60">
            <span className="font-data-mono text-[11px] text-on-surface-variant">Threshold Alert</span>
            <span className="font-data-mono text-[11px] text-error font-semibold">&gt; 250 limit breached</span>
          </div>
        </div>

        {/* Card 4: Forecasted Severity Horizon */}
        <div className="bg-surface-container-lowest p-space-md rounded-xl shadow-sm flex flex-col justify-between group hover:shadow-md transition-all border border-surface-container">
          <div className="flex items-center justify-between mb-space-sm">
            <span className="font-label-sm text-label-sm uppercase tracking-wider text-on-surface-variant font-bold">
              Forecast Horizon ({forecastHorizon === '7d' ? '72h' : '14d'})
            </span>
            <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-tertiary-fixed text-on-tertiary-fixed">
              Mod-High Outbreak
            </span>
          </div>
          <div className="flex items-baseline gap-space-xs my-space-xs">
            <span className="font-metric-display text-metric-display text-on-surface font-bold">84%</span>
            <span className="font-label-md text-label-md text-on-surface-variant">Probability</span>
          </div>
          <p className="font-body-sm text-body-sm text-on-surface-variant line-clamp-1 mb-1">
            Cond: RH &gt;82% for &gt;6 consecutive hrs
          </p>
          <div className="pt-space-xs bg-surface-container-low -mx-space-md -mb-space-md px-space-md py-1.5 flex items-center justify-between border-t border-surface-container/60">
            <span className="font-data-mono text-[11px] text-on-surface-variant">Intervention Target</span>
            <span className="font-label-sm text-label-sm text-secondary font-bold">Drone Pass Pre-dawn</span>
          </div>
        </div>
      </div>

      {/* Real Telemetry KPIs from DB */}
      {TELEMETRY_KPIS && (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-space-sm mb-space-lg">
          {[
            { label: 'NDVI Index', value: TELEMETRY_KPIS.ndvi, unit: '', color: 'text-secondary' },
            { label: 'Soil Moisture', value: TELEMETRY_KPIS.soil, unit: '%', color: 'text-primary' },
            { label: 'Leaf Wetness', value: TELEMETRY_KPIS.wetness, unit: 'hrs', color: 'text-error' },
            { label: 'Canopy Temp', value: TELEMETRY_KPIS.canopyTemp, unit: '°C', color: 'text-on-surface' },
            { label: 'Humidity', value: TELEMETRY_KPIS.humidity, unit: '%', color: 'text-primary' },
            { label: 'Infection Risk', value: TELEMETRY_KPIS.infectionRisk, unit: '/100', color: 'text-error' },
          ].map((kpi) => (
            <div key={kpi.label} className="bg-surface-container-lowest p-3 rounded-xl border border-surface-container flex flex-col">
              <span className="font-label-sm text-[10px] text-on-surface-variant uppercase font-bold">{kpi.label}</span>
              <span className={`font-metric-display text-[22px] font-bold ${kpi.color} mt-1`}>
                {kpi.value}<span className="text-[13px] font-normal text-on-surface-variant ml-0.5">{kpi.unit}</span>
              </span>
              <span className="font-data-mono text-[10px] text-on-surface-variant mt-0.5">Live sensor avg</span>
            </div>
          ))}
        </div>
      )}

      {/* Primary Analytics Visualization Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-space-lg mb-space-lg">
        {/* Main Center Panel (8 cols) */}
        <div className="lg:col-span-8 flex flex-col gap-space-lg">
          {/* Correlation & Forecasting Chart Card */}
          <div className="bg-surface-container-lowest p-space-lg rounded-xl shadow-sm flex flex-col gap-space-md border border-surface-container">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-space-sm">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="font-headline-sm text-headline-sm text-on-surface font-bold">
                    Canopy Spore Load & Relative Humidity Correlation
                  </h2>
                  <span className="px-2 py-0.5 rounded bg-primary-container text-on-primary font-data-mono text-[11px] font-bold">
                    30d Trend + {forecastHorizon === '7d' ? '7d' : '14d'} ML
                  </span>
                </div>
                <p className="font-body-sm text-body-sm text-on-surface-variant mt-0.5">
                  Dual-axis telemetry: Volumetric Trap Spores vs. Continuous Canopy Wetness hours
                </p>
              </div>

              {/* Series Selector Pills */}
              <div className="flex flex-wrap items-center gap-1.5 bg-surface-container-low p-1 rounded-lg">
                <button
                  onClick={() => setActiveSeries('density')}
                  className={`px-2.5 py-1 rounded font-label-sm text-label-sm font-bold flex items-center gap-1 transition-all ${
                    activeSeries === 'density'
                      ? 'bg-surface-container-lowest shadow-xs text-primary'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  <span className="w-2 h-2 rounded-full bg-primary"></span>Spore Density
                </button>
                <button
                  onClick={() => setActiveSeries('wetness')}
                  className={`px-2.5 py-1 rounded font-label-sm text-label-sm font-bold flex items-center gap-1 transition-all ${
                    activeSeries === 'wetness'
                      ? 'bg-surface-container-lowest shadow-xs text-secondary'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  <span className="w-2 h-2 rounded-full bg-secondary"></span>Wetness (Hrs)
                </button>
                <button
                  onClick={() => setActiveSeries('degdays')}
                  className={`px-2.5 py-1 rounded font-label-sm text-label-sm font-bold flex items-center gap-1 transition-all ${
                    activeSeries === 'degdays'
                      ? 'bg-surface-container-lowest shadow-xs text-tertiary'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  <span className="w-2 h-2 rounded-full bg-on-tertiary-container"></span>Infection Deg-Days
                </button>
              </div>
            </div>

            {/* Interactive Chart */}
            <div className="relative w-full h-80 bg-surface-container-low/40 rounded-xl p-space-md flex flex-col justify-between overflow-hidden border border-surface-container/60">
              {/* Threshold line */}
              <div className="absolute left-10 right-4 top-[38%] border-b border-dashed border-error/50 flex justify-between items-center pointer-events-none z-10">
                <span className="text-[10px] font-data-mono text-error font-bold bg-surface-container-lowest/90 px-1 rounded -translate-y-1/2">
                  CRITICAL THRESHOLD (250 spores/m³)
                </span>
                <span className="text-[10px] font-data-mono text-error/80 uppercase font-semibold">Incipient Outbreak Boundary</span>
              </div>

              {/* Annotation Flags */}
              <div className="absolute left-[38%] top-6 flex flex-col items-center pointer-events-none z-20">
                <div className="px-2 py-0.5 rounded bg-inverse-surface text-inverse-on-surface font-label-sm text-[10px] shadow-md flex items-center gap-1">
                  <span className="material-symbols-outlined text-[12px] text-secondary-fixed">pest_control</span>
                  Oct 02: Copper Hydroxide (Kocide 3000)
                </div>
                <div className="w-px h-48 bg-inverse-surface/40 border-l border-dashed border-inverse-surface"></div>
              </div>

              <div className="absolute left-[78%] top-10 flex flex-col items-center pointer-events-none z-20">
                <div className="px-2 py-0.5 rounded bg-primary text-on-primary font-label-sm text-[10px] shadow-md flex items-center gap-1 font-semibold">
                  <span className="material-symbols-outlined text-[12px] text-secondary-container">flight_takeoff</span>
                  Oct 14: Drone Chlorothalonil 720 SC
                </div>
                <div className="w-px h-40 bg-primary/40 border-l border-dashed border-primary"></div>
              </div>

              {/* ML Forecast Cone */}
              <div className="absolute right-0 top-0 bottom-8 w-[24%] bg-primary-fixed/20 border-l border-secondary/40 flex flex-col justify-start p-2 pointer-events-none">
                <span className="font-data-mono text-[10px] text-secondary font-bold tracking-tight uppercase flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-secondary animate-ping"></span>
                  {forecastHorizon === '7d' ? '7-Day' : '14-Day'} ML Cone
                </span>
              </div>

              {/* Chart SVG */}
              <svg className="w-full h-full" preserveAspectRatio="none" viewBox="0 0 600 220">
                <defs>
                  <linearGradient id="sporeGradient" x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0%" stopColor="#003633" stopOpacity="0.3" />
                    <stop offset="100%" stopColor="#003633" stopOpacity="0.0" />
                  </linearGradient>
                  <linearGradient id="wetnessGradient" x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0%" stopColor="#006c49" stopOpacity="0.25" />
                    <stop offset="100%" stopColor="#006c49" stopOpacity="0.0" />
                  </linearGradient>
                </defs>

                {/* Grid */}
                <line stroke="#dae2fd" strokeWidth="0.75" x1="40" x2="590" y1="20" y2="20" />
                <line stroke="#dae2fd" strokeWidth="0.75" x1="40" x2="590" y1="70" y2="70" />
                <line stroke="#dae2fd" strokeWidth="0.75" x1="40" x2="590" y1="120" y2="120" />
                <line stroke="#dae2fd" strokeWidth="0.75" x1="40" x2="590" y1="170" y2="170" />

                {/* Wetness Area */}
                {(activeSeries === 'wetness' || activeSeries === 'density') && (
                  <>
                    <path d="M40,160 Q80,150 120,130 T200,145 T280,110 T360,150 T440,85 T520,70 T590,95 L590,200 L40,200 Z" fill="url(#wetnessGradient)" />
                    <path d="M40,160 Q80,150 120,130 T200,145 T280,110 T360,150 T440,85 T520,70 T590,95" fill="none" stroke="#006c49" strokeLinecap="round" strokeWidth="2" />
                  </>
                )}

                {/* Spore Density Curve */}
                {(activeSeries === 'density' || activeSeries === 'degdays') && (
                  <>
                    <path d="M40,140 Q80,135 120,95 T200,120 T280,75 T360,140 T440,60 T480,45 T520,50 T560,65 T590,75 L590,200 L40,200 Z" fill="url(#sporeGradient)" />
                    <path d="M40,140 Q80,135 120,95 T200,120 T280,75 T360,140 T440,60 T480,45 T520,50 T560,65 T590,75" fill="none" stroke="#003633" strokeLinecap="round" strokeWidth="2.5" />
                  </>
                )}

                {/* Dotted ML Envelope */}
                <path d="M480,45 Q520,30 590,45" fill="none" stroke="#6cf8bb" strokeDasharray="3,3" strokeWidth="1.5" />
                <path d="M480,45 Q520,80 590,110" fill="none" stroke="#6cf8bb" strokeDasharray="3,3" strokeWidth="1.5" />
              </svg>

              {/* Timeline Axis Labels */}
              <div className="flex justify-between pl-10 pr-2 pt-2 text-[11px] font-data-mono text-on-surface-variant">
                <span>Sep 15</span>
                <span>Sep 20</span>
                <span>Sep 25</span>
                <span>Sep 30</span>
                <span>Oct 05</span>
                <span>Oct 10</span>
                <span className="font-bold text-primary">Today</span>
                <span className="text-secondary font-bold">+3 Days</span>
                <span className="text-secondary font-bold">+{forecastHorizon === '7d' ? '7' : '14'} Days</span>
              </div>
            </div>

            {/* Legend Bar */}
            <div className="flex flex-wrap items-center justify-between gap-space-sm pt-space-xs text-on-surface-variant font-body-sm text-body-sm">
              <div className="flex flex-wrap items-center gap-space-md">
                <span className="flex items-center gap-1.5 font-medium"><span className="w-3 h-1 bg-primary rounded-full"></span>Trap Spore Count</span>
                <span className="flex items-center gap-1.5 font-medium"><span className="w-3 h-1 bg-secondary rounded-full"></span>Leaf Wetness (Hrs/Day)</span>
                <span className="flex items-center gap-1.5 font-medium"><span className="w-3 h-1 border-t-2 border-dashed border-secondary-fixed"></span>ML Predictive Boundary</span>
              </div>
              <div className="font-data-mono text-data-mono text-primary font-semibold flex items-center gap-1">
                <span className="material-symbols-outlined text-[16px]">verified</span>
                Model Confidence: 94.6% (Bayesian Ensemble)
              </div>
            </div>
          </div>

          {/* Spatial Micro-Parcel Heatmap & Propagation Vector Card */}
          <div className="bg-surface-container-lowest p-space-lg rounded-xl shadow-sm flex flex-col gap-space-md border border-surface-container">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-space-sm">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="font-headline-sm text-headline-sm text-on-surface font-bold">
                    Sector & Sub-Parcel Pathogen Heatmap & Propagation Vector
                  </h2>
                  <span className="p-1 rounded bg-surface-container text-secondary">
                    <span className="material-symbols-outlined text-[16px]">explore</span>
                  </span>
                </div>
                <p className="font-body-sm text-body-sm text-on-surface-variant mt-0.5">
                  Wind-driven spore drift simulation across Sector B-4 rows (14-22). Live Influx: 11.4 km/h SSW.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-data-mono text-[11px] text-on-surface-variant">Atmospheric Drift:</span>
                <span className="px-2 py-1 rounded bg-surface-container font-data-mono text-[11px] text-on-surface font-bold flex items-center gap-1">
                  <span className="material-symbols-outlined text-[14px] text-primary rotate-45">navigation</span> 195° SSW @ 3.2 m/s
                </span>
              </div>
            </div>

            {/* Schematic Parcel Grid */}
            <div className="relative w-full h-72 bg-surface-container-low rounded-xl overflow-hidden p-space-md flex flex-col justify-between border border-surface-container">
              <div className="grid grid-cols-6 gap-2 w-full h-44 z-10">
                {[
                  { label: 'Sec 1 (Maize)', color: 'bg-secondary', text: 'text-secondary', status: 'Sub-thresh' },
                  { label: 'Sec 2 (Soy)', color: 'bg-secondary', text: 'text-secondary', status: 'Sub-thresh' },
                  { label: 'Sec 3 (Tomato A)', color: 'bg-on-tertiary-container', text: 'text-tertiary', status: 'Latent (32%)' },
                  { label: 'Sec 4A (Row 1-13)', color: 'bg-error', text: 'text-error', status: 'Incipient (58%)', highlight: 'border-error/40' },
                  { label: 'Sec 4B (Row 14-22)', color: 'bg-error', text: 'text-error', status: 'Active Spores (84%)', highlight: 'border-2 border-error', ping: true },
                  { label: 'Sec 5 (Peppers)', color: 'bg-on-tertiary-container', text: 'text-tertiary', status: 'Latent (28%)' },
                ].map((sec, i) => (
                  <div
                    key={i}
                    className={`rounded-lg bg-surface-container-lowest p-2 flex flex-col justify-between relative shadow-xs ${sec.highlight || 'border border-surface-container/60'}`}
                    onClick={() => showToast(`Sector: ${sec.label} — Spore pressure: ${sec.status}`)}
                    style={{ cursor: 'pointer' }}
                  >
                    <div className="flex items-center justify-between">
                      <span className={`font-label-sm text-[10px] ${sec.text} font-bold`}>{sec.label}</span>
                      {sec.ping && <span className="w-2 h-2 rounded-full bg-error animate-ping"></span>}
                    </div>
                    <div className={`h-1.5 w-full ${sec.color} rounded-full`}></div>
                    <span className={`font-data-mono text-[10px] ${sec.text} font-bold`}>{sec.status}</span>
                  </div>
                ))}
              </div>

              {/* Wind vector overlay */}
              <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                <svg className="w-full h-full" viewBox="0 0 600 250">
                  <path d="M120,200 C220,180 320,160 440,110" fill="none" opacity="0.75" stroke="#ba1a1a" strokeDasharray="6,4" strokeWidth="2" />
                  <polygon fill="#ba1a1a" points="445,108 434,103 437,114" />
                  <path d="M160,230 C260,210 360,180 480,120" fill="none" opacity="0.75" stroke="#ba1a1a" strokeDasharray="6,4" strokeWidth="2" />
                  <polygon fill="#ba1a1a" points="485,118 474,113 477,124" />
                  <circle cx="450" cy="115" fill="#ba1a1a" opacity="0.12" r="45" />
                  <circle cx="450" cy="115" fill="#ba1a1a" opacity="0.18" r="25" />
                </svg>
              </div>

              {/* Legend Strip */}
              <div className="bg-surface-container-lowest/95 backdrop-blur px-3 py-2 rounded-lg flex flex-wrap items-center justify-between text-on-surface z-10 shadow-xs border border-surface-container">
                <div className="flex items-center gap-space-md">
                  <span className="font-label-sm text-[11px] font-semibold text-on-surface-variant">Severity Index:</span>
                  {[
                    { color: 'bg-secondary', label: 'Sub-threshold (<15%)' },
                    { color: 'bg-on-tertiary-container', label: 'Latent (15-40%)' },
                    { color: 'bg-error', label: 'Active Sporulation (>70%)' },
                  ].map((item) => (
                    <div key={item.label} className="flex items-center gap-1.5">
                      <span className={`w-2.5 h-2.5 rounded-full ${item.color}`}></span>
                      <span className="font-data-mono text-[10px]">{item.label}</span>
                    </div>
                  ))}
                </div>
                <button
                  onClick={() => showToast('Multiband drone orthomosaic high-res raster loaded from local NPU cache')}
                  className="font-label-sm text-primary font-bold hover:underline flex items-center gap-1"
                >
                  <span>View Drone Multiband Orthomosaic</span>
                  <span className="material-symbols-outlined text-[14px]">arrow_forward</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Secondary Right Panel: Pathogen Genetics, Resistance & Tom-Cast (4 cols) */}
        <div className="lg:col-span-4 flex flex-col gap-space-lg">
          {/* Pathogen Taxonomy & Strain Composition */}
          <div className="bg-surface-container-lowest p-space-lg rounded-xl shadow-sm flex flex-col gap-space-md border border-surface-container">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-headline-sm text-headline-sm text-on-surface font-bold">Pathogen Taxonomy</h2>
                <p className="font-body-sm text-body-sm text-on-surface-variant">Genomic & PCR assay breakdown</p>
              </div>
              <span className="px-2 py-0.5 rounded bg-surface-container text-primary font-data-mono text-[11px] font-bold">
                qPCR Verified
              </span>
            </div>

            <div className="flex flex-col gap-space-sm">
              {[
                { name: 'Alternaria solani (Early Blight)', pct: 52, color: 'bg-primary', textColor: 'text-primary', note: 'Primary host: Solanum lycopersicum (Canopy compromised)' },
                { name: 'Septoria lycopersici (Leaf Spot)', pct: 21, color: 'bg-secondary', textColor: 'text-secondary', note: 'Basal leaves affected; localized to Row 16' },
                { name: 'Xanthomonas campestris', pct: 14, color: 'bg-on-tertiary-container', textColor: 'text-tertiary', note: 'Bacterial Spot on adjacent sweet bell peppers' },
                { name: 'Erysiphe cichoracearum', pct: 9, color: 'bg-outline', textColor: 'text-outline', note: 'Powdery Mildew; foliar coverage sub-threshold' },
                { name: 'Benign Microflora', pct: 4, color: 'bg-surface-dim', textColor: 'text-outline', note: '' },
              ].map((pathogen) => (
                <div key={pathogen.name} className="flex flex-col gap-1 pt-1">
                  <div className="flex justify-between items-center font-label-md text-label-md">
                    <span className="font-bold text-on-surface text-[12px] truncate pr-2">{pathogen.name}</span>
                    <span className={`font-data-mono text-data-mono font-bold ${pathogen.textColor}`}>{pathogen.pct}%</span>
                  </div>
                  <div className="w-full bg-surface-container rounded-full h-2">
                    <div className={`${pathogen.color} h-2 rounded-full`} style={{ width: `${pathogen.pct}%` }}></div>
                  </div>
                  {pathogen.note && <span className="text-[11px] text-on-surface-variant">{pathogen.note}</span>}
                </div>
              ))}
            </div>

            {/* FRAC Resistance Alert */}
            <div className="p-space-sm rounded-lg bg-surface-container-low flex flex-col gap-1.5 mt-space-xs border border-error/30">
              <div className="flex items-center gap-1.5 text-error font-label-md text-label-md font-bold">
                <span className="material-symbols-outlined text-[16px]">warning</span>
                <span>FRAC Resistance Alert</span>
              </div>
              <p className="font-body-sm text-[12px] text-on-surface-variant">
                High resistance risk detected for <strong>Group 11 (QoI / Strobilurins)</strong>. Switch protocol strictly to <strong>Group M05 (Chlorothalonil)</strong> or <strong>Group 7 (SDHI)</strong>.
              </p>
            </div>
          </div>

          {/* Tom-Cast / Smith-Kerns Risk Calculator Card */}
          <div className="bg-surface-container-lowest p-space-lg rounded-xl shadow-sm flex flex-col gap-space-md border border-surface-container">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-headline-sm text-headline-sm text-on-surface font-bold">Tom-Cast DSV Index</h2>
                <p className="font-body-sm text-body-sm text-on-surface-variant">Microclimate Disease Severity Value</p>
              </div>
              <span className="p-1 rounded bg-surface-container text-error">
                <span className="material-symbols-outlined text-[18px]">thermostat</span>
              </span>
            </div>

            {/* Gauge Visual */}
            <div className="flex items-center justify-between bg-surface-container-low p-space-md rounded-xl border border-surface-container/60">
              <div className="flex flex-col">
                <span className="font-label-sm text-label-sm uppercase text-on-surface-variant font-medium">Accumulated DSV</span>
                <div className="flex items-baseline gap-1 my-0.5">
                  <span className="font-metric-display text-metric-display text-error font-bold">18</span>
                  <span className="font-label-md text-label-md text-on-surface-variant font-semibold">/ 20 Critical</span>
                </div>
                <span className="font-body-sm text-[12px] text-error font-semibold flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-error animate-ping"></span>Treatment Window: &lt; 24 Hrs
                </span>
              </div>

              <div className="w-16 h-16 relative flex items-center justify-center">
                <svg className="w-full h-full -rotate-90" viewBox="0 0 36 36">
                  <circle cx="18" cy="18" fill="none" r="14" stroke="#eaedff" strokeWidth="3.5" />
                  <circle cx="18" cy="18" fill="none" r="14" stroke="#ba1a1a" strokeDasharray="88" strokeDashoffset="12" strokeLinecap="round" strokeWidth="3.5" />
                </svg>
                <span className="absolute font-data-mono text-[11px] font-bold text-on-surface">90%</span>
              </div>
            </div>

            {/* Telemetry Breakdown from real data */}
            <div className="flex flex-col gap-2">
              {[
                { icon: 'device_thermostat', iconColor: 'text-primary', label: 'Canopy Temp', value: `${TELEMETRY_KPIS?.canopyTemp || '21.4'}°C`, note: '(Optimal Pathogen Range)', noteColor: 'text-secondary' },
                { icon: 'water_drop', iconColor: 'text-secondary', label: 'Leaf Wetness Duration', value: `${TELEMETRY_KPIS?.wetness || '9.2'} hrs`, note: '(Severe)', noteColor: 'text-error' },
                { icon: 'humidity_percentage', iconColor: 'text-outline', label: 'Microclimate RH', value: `${TELEMETRY_KPIS?.humidity || '68'}% RH`, note: '(Rising fast)', noteColor: 'text-error' },
              ].map((row) => (
                <div key={row.label} className="flex items-center justify-between p-2 rounded bg-surface-container-lowest font-body-sm text-body-sm border border-surface-container/60">
                  <span className="flex items-center gap-2 text-on-surface-variant">
                    <span className={`material-symbols-outlined text-[16px] ${row.iconColor}`}>{row.icon}</span>
                    {row.label}
                  </span>
                  <span className="font-data-mono text-data-mono font-bold text-on-surface">
                    {row.value} <span className={`${row.noteColor} font-normal`}>{row.note}</span>
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Historical Outbreak Repertoire & Comparative Ledger */}
      <div className="bg-surface-container-lowest p-space-lg rounded-xl shadow-sm flex flex-col gap-space-md mb-space-lg border border-surface-container">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-space-md">
          <div>
            <h2 className="font-headline-sm text-headline-sm text-on-surface font-bold">Historical Pathogen Incidents & Severity Ledger</h2>
            <p className="font-body-sm text-body-sm text-on-surface-variant">
              Comprehensive specimen database with eradication efficacy tracking — {HISTORICAL_INCIDENTS.length} records loaded from AgriVision DB
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-space-xs">
            <div className="relative">
              <span className="material-symbols-outlined absolute left-2.5 top-1/2 -translate-y-1/2 text-outline text-[16px]">filter_list</span>
              <select
                className="pl-8 pr-6 py-1.5 rounded-lg bg-surface-container-low text-on-surface font-label-sm text-label-sm outline-none cursor-pointer border border-surface-container"
                value={varietyFilter}
                onChange={(e) => setVarietyFilter(e.target.value)}
              >
                <option value="all">Crop: All Varieties</option>
                <option value="Tomato">Tomatoes (Solanaceae)</option>
                <option value="Pepper">Bell Peppers</option>
                <option value="Corn">Sweet Corn</option>
                <option value="Grape">Grape / Viticulture</option>
                <option value="Potato">Potato</option>
              </select>
            </div>

            <select
              className="px-3 py-1.5 rounded-lg bg-surface-container-low text-on-surface font-label-sm text-label-sm outline-none cursor-pointer border border-surface-container"
              value={severityFilter}
              onChange={(e) => setSeverityFilter(e.target.value)}
            >
              <option value="all">Severity: All Tiers</option>
              <option value="critical">Stage 2 & 3 (Critical)</option>
              <option value="manageable">Stage 1 (Manageable)</option>
            </select>

            <button
              onClick={() => {
                setVarietyFilter('all');
                setSeverityFilter('all');
              }}
              className="px-3 py-1.5 rounded-lg bg-surface-container text-primary font-label-sm text-label-sm font-semibold hover:bg-surface-container-high transition-colors"
            >
              Reset Filter
            </button>
          </div>
        </div>

        {/* Data Table */}
        <div className="overflow-x-auto w-full">
          <table className="w-full text-left font-body-sm text-body-sm border-collapse">
            <thead>
              <tr className="bg-surface-container-low text-on-surface-variant font-label-sm text-label-sm uppercase tracking-wider">
                <th className="py-2.5 px-3 rounded-l-lg">Specimen ID & Date</th>
                <th className="py-2.5 px-3">Pathogen & Scientific Strain</th>
                <th className="py-2.5 px-3">Parcel Location</th>
                <th className="py-2.5 px-3">Peak Severity</th>
                <th className="py-2.5 px-3">Spore Density</th>
                <th className="py-2.5 px-3">Prescribed IPM Protocol</th>
                <th className="py-2.5 px-3">Arrest Rate</th>
                <th className="py-2.5 px-3 rounded-r-lg text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-container">
              {filteredIncidents.map((incident) => (
                <tr key={incident.id} className="hover:bg-surface-container-low/50 transition-colors">
                  <td className="py-3 px-3">
                    <div className="flex flex-col">
                      <button
                        onClick={onOpenFieldScanner}
                        className="font-data-mono text-data-mono font-bold text-primary hover:underline text-left"
                      >
                        {incident.id}
                      </button>
                      <span className="text-[11px] text-on-surface-variant">{incident.date}</span>
                    </div>
                  </td>
                  <td className="py-3 px-3">
                    <div className="flex flex-col">
                      <span className="font-bold text-on-surface">{incident.pathogen}</span>
                      <span className="text-[11px] text-on-surface-variant italic">{incident.strain}</span>
                    </div>
                  </td>
                  <td className="py-3 px-3">
                    <span className="px-2 py-0.5 rounded bg-surface-container font-data-mono text-[11px] text-on-surface font-semibold">
                      {incident.location}
                    </span>
                  </td>
                  <td className="py-3 px-3">
                    <span className={`px-2 py-0.5 rounded text-[11px] font-bold ${incident.severityColor}`}>
                      {incident.severity}
                    </span>
                  </td>
                  <td className="py-3 px-3 font-data-mono text-data-mono font-bold text-error">
                    {incident.spores}
                  </td>
                  <td className="py-3 px-3">
                    <span className="font-semibold text-primary">{incident.protocol}</span>
                    <span className="block text-[11px] text-on-surface-variant">{incident.protocolDetail}</span>
                  </td>
                  <td className="py-3 px-3">
                    <div className="flex items-center gap-2">
                      <span className="font-data-mono text-[11px] font-bold text-secondary">{incident.arrestRate}</span>
                      <span className="text-[11px] text-on-surface-variant">{incident.arrestStatus}</span>
                    </div>
                  </td>
                  <td className="py-3 px-3 text-right">
                    <button
                      onClick={() => {
                        downloadJsonFile(`Dossier_${incident.id}.json`, incident);
                        showToast(`Telemetry Dossier exported for ${incident.id}`);
                      }}
                      className="p-1.5 rounded-lg text-on-surface-variant hover:text-primary hover:bg-surface-container transition-colors"
                      title="Inspect & Download Telemetry Dossier"
                    >
                      <span className="material-symbols-outlined text-[18px]">visibility</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Epidemiological Synthesis & Action Banner */}
      <div className="bg-primary-container text-on-primary p-space-lg rounded-2xl shadow-md flex flex-col md:flex-row items-center justify-between gap-space-lg relative overflow-hidden">
        <div className="absolute -right-20 -bottom-20 w-80 h-80 rounded-full bg-secondary/20 blur-3xl pointer-events-none"></div>
        <div className="flex items-start gap-space-md z-10">
          <div className="w-12 h-12 rounded-xl bg-white/10 flex items-center justify-center shrink-0 border border-white/10">
            <span className="material-symbols-outlined text-[28px] text-secondary-container">psychology</span>
          </div>
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <span className="font-label-sm text-label-sm uppercase tracking-wider text-secondary-container font-bold">
                AgriVision AI Predictive Synthesis
              </span>
              <span className="text-white/40">•</span>
              <span className="font-data-mono text-[11px] text-white/70">Updated 12 mins ago</span>
            </div>
            <p className="font-body-md text-body-md text-white/95 max-w-3xl leading-relaxed">
              <strong>Early Blight sporulation</strong> is projected to accelerate significantly within <strong>48 hours</strong> across Sector B-4 due to incoming low-pressure fog systems and prolonged leaf wetness (&gt;8.5h/day).{' '}
              <strong>Actionable Recommendation:</strong> Execute automated swath drone pass targeting the Sector 4B windbreak buffer before <strong>Oct 16, 06:00 AM</strong> to prevent cross-canopy dispersal into Sector 5.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-space-sm shrink-0 z-10 w-full md:w-auto">
          <button
            onClick={handleScheduleBufferRun}
            className="flex-1 md:flex-none px-4 py-2.5 rounded-lg bg-secondary-container text-on-secondary-container font-label-md text-label-md font-bold shadow-sm hover:scale-105 active:scale-95 transition-all flex items-center justify-center gap-2"
          >
            <span className="material-symbols-outlined text-[18px]">flight_takeoff</span>
            <span>Schedule Buffer Run</span>
          </button>
          <button
            onClick={handleFullDossier}
            className="flex-1 md:flex-none px-4 py-2.5 rounded-lg bg-white/10 hover:bg-white/20 text-white font-label-md text-label-md transition-colors flex items-center justify-center gap-2 border border-white/20 font-semibold"
          >
            <span className="material-symbols-outlined text-[18px]">description</span>
            <span>Full Dossier</span>
          </button>
        </div>
      </div>

      {/* Microclimate Simulation Modal */}
      {isSimModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-inverse-surface/60 backdrop-blur-sm"
          onClick={() => setIsSimModalOpen(false)}
        >
          <div
            className="w-full max-w-lg bg-surface-container-lowest rounded-2xl shadow-2xl p-space-lg border border-surface-container"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-space-sm border-b border-surface-container">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-primary text-[22px]">tune</span>
                <div>
                  <h3 className="font-headline-sm text-headline-sm text-primary font-bold">Microclimate Envelope Simulation</h3>
                  <p className="font-body-sm text-[11px] text-on-surface-variant">Tom-Cast DSV model — adjust parameters to forecast infection pressure</p>
                </div>
              </div>
              <button
                className="w-8 h-8 rounded-lg hover:bg-surface-container flex items-center justify-center text-on-surface-variant"
                onClick={() => setIsSimModalOpen(false)}
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>

            <div className="space-y-5 mt-space-md">
              {/* Temp slider */}
              <div>
                <div className="flex justify-between items-center mb-2">
                  <label className="font-label-sm text-label-sm font-bold text-on-surface flex items-center gap-2">
                    <span className="material-symbols-outlined text-[18px] text-primary">thermostat</span>
                    Ambient Temperature
                  </label>
                  <span className="font-data-mono text-[16px] font-bold text-primary">{simTemp.toFixed(1)}°C</span>
                </div>
                <input
                  type="range"
                  min="10"
                  max="38"
                  step="0.5"
                  value={simTemp}
                  onChange={(e) => { setSimTemp(Number(e.target.value)); setSimResult(null); }}
                  className="w-full h-2 bg-surface-container-high rounded-full appearance-none cursor-pointer accent-primary"
                />
                <div className="flex justify-between text-[11px] text-on-surface-variant font-data-mono mt-1">
                  <span>10°C (Cold)</span>
                  <span className="text-primary font-bold">Optimal: 18-26°C</span>
                  <span>38°C (Hot)</span>
                </div>
              </div>

              {/* Humidity slider */}
              <div>
                <div className="flex justify-between items-center mb-2">
                  <label className="font-label-sm text-label-sm font-bold text-on-surface flex items-center gap-2">
                    <span className="material-symbols-outlined text-[18px] text-secondary">water_drop</span>
                    Relative Humidity
                  </label>
                  <span className="font-data-mono text-[16px] font-bold text-secondary">{simHumidity}%</span>
                </div>
                <input
                  type="range"
                  min="20"
                  max="100"
                  step="1"
                  value={simHumidity}
                  onChange={(e) => { setSimHumidity(Number(e.target.value)); setSimResult(null); }}
                  className="w-full h-2 bg-surface-container-high rounded-full appearance-none cursor-pointer accent-secondary"
                />
                <div className="flex justify-between text-[11px] text-on-surface-variant font-data-mono mt-1">
                  <span>20% (Dry)</span>
                  <span className="text-error font-bold">Critical: &gt;80% RH</span>
                  <span>100%</span>
                </div>
              </div>

              {/* Result Card */}
              {simResult && (
                <div className={`p-4 rounded-xl border-2 ${
                  simResult.label === 'Critical' ? 'border-error bg-error-container/20' :
                  simResult.label === 'Elevated' ? 'border-tertiary bg-tertiary-container/20' :
                  'border-secondary bg-secondary-container/20'
                }`}>
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-label-sm font-bold text-on-surface">Tom-Cast DSV Result</span>
                    <span className={`px-2 py-0.5 rounded font-bold text-[11px] ${
                      simResult.label === 'Critical' ? 'bg-error text-on-error' :
                      simResult.label === 'Elevated' ? 'bg-tertiary text-on-tertiary' :
                      'bg-secondary text-on-secondary'
                    }`}>{simResult.label} Risk</span>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <span className="font-label-sm text-[10px] text-on-surface-variant block">Accumulated DSV</span>
                      <span className="font-metric-display text-[28px] font-bold text-on-surface">{simResult.dsv}</span>
                      <span className="font-data-mono text-[10px] text-on-surface-variant">/ 20 critical threshold</span>
                    </div>
                    <div>
                      <span className="font-label-sm text-[10px] text-on-surface-variant block">Infection Pressure</span>
                      <span className="font-metric-display text-[28px] font-bold text-on-surface">{simResult.risk}%</span>
                      <span className="font-data-mono text-[10px] text-on-surface-variant">outbreak probability</span>
                    </div>
                  </div>
                  {simResult.label === 'Critical' && (
                    <p className="font-body-sm text-[12px] text-error font-semibold mt-2">
                      ⚠️ Immediate drone intervention recommended. Execute swath pass within 6 hours.
                    </p>
                  )}
                </div>
              )}

              <div className="flex items-center gap-3 pt-2">
                <button
                  onClick={handleRunSimulation}
                  className="flex-1 py-2.5 rounded-lg bg-primary text-on-primary font-label-md font-bold shadow hover:bg-primary-container transition-colors flex items-center justify-center gap-2"
                >
                  <span className="material-symbols-outlined text-[18px]">play_arrow</span>
                  Run Simulation
                </button>
                {simResult && (
                  <button
                    onClick={() => {
                      downloadJsonFile('Microclimate_Simulation_Result.json', {
                        parameters: { temperature: simTemp, humidity: simHumidity },
                        result: simResult,
                        timestamp: new Date().toISOString(),
                      });
                      showToast('Microclimate simulation results exported.');
                    }}
                    className="px-4 py-2.5 rounded-lg bg-surface-container hover:bg-surface-container-high text-primary font-label-md font-semibold transition-colors flex items-center gap-1"
                  >
                    <span className="material-symbols-outlined text-[18px]">download</span>
                    Export
                  </button>
                )}
                <button
                  onClick={() => setIsSimModalOpen(false)}
                  className="px-4 py-2.5 rounded-lg bg-surface-container hover:bg-surface-container-high text-on-surface font-label-md transition-colors"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
