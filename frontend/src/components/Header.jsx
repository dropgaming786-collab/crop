import React from 'react';

export default function Header({
  currentView,
  setCurrentView,
  searchQuery,
  setSearchQuery,
  engineStatus,
  diagnosis,
  satelliteSummary,
  onTriggerUpload,
  onOpenCamera,
  onOpenSatellite,
  onExportDiagnosis,
  onPrintPrescription,
}) {
  const isHealthy = engineStatus?.status === 'ok';
  const isLoading = engineStatus?.status === 'loading';
  const hasDiagnosis = Boolean(diagnosis);

  return (
    <header className="fixed top-0 left-0 right-0 h-16 bg-[#0b1411]/95 backdrop-blur-xl z-40 flex items-center justify-between gap-3 px-3 sm:px-6 border-b border-emerald-500/20 shadow-[0_4px_24px_rgba(0,0,0,0.45)] select-none print:hidden">
      {/* Left: Brand + View Switcher */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={() => setCurrentView('field-scanner')}
          className="flex items-center gap-2.5 text-left shrink-0 group"
        >
          <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-400/40 flex items-center justify-center text-emerald-300 shadow-[0_0_16px_rgba(16,185,129,0.2)] group-hover:bg-emerald-500/25 transition-colors">
            <span className="material-symbols-outlined text-[20px]">eco</span>
          </div>
          <div className="hidden sm:flex flex-col">
            <span className="font-headline-sm text-[15px] text-white font-extrabold tracking-tight leading-tight">
              AgriVision <span className="text-emerald-400">AI</span>
            </span>
            <span className="font-data-mono text-[10px] text-emerald-300/75 uppercase tracking-wider">
              AgriLab Precision Pro
            </span>
          </div>
        </button>

        {/* Compact Navigation Switcher */}
        <div className="flex items-center gap-1 bg-[#111c18] p-1 rounded-xl border border-emerald-500/20">
          <button
            type="button"
            onClick={() => setCurrentView('field-scanner')}
            className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg font-label-sm text-[12px] font-bold transition-all ${
              currentView === 'field-scanner'
                ? 'bg-emerald-500 text-slate-950 shadow-xs'
                : 'text-emerald-100/70 hover:text-white hover:bg-white/5'
            }`}
          >
            <span className="material-symbols-outlined text-[16px]">radar</span>
            <span>HUD Scanner</span>
          </button>
          <button
            type="button"
            onClick={() => setCurrentView('scan-history')}
            className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg font-label-sm text-[12px] font-bold transition-all ${
              currentView === 'scan-history'
                ? 'bg-emerald-500 text-slate-950 shadow-xs'
                : 'text-emerald-100/70 hover:text-white hover:bg-white/5'
            }`}
          >
            <span className="material-symbols-outlined text-[16px]">history</span>
            <span className="hidden xs:inline">History</span>
          </button>
        </div>
      </div>

      {/* Center: Quick Acquisition Pills or History Search */}
      {currentView === 'scan-history' ? (
        <div className="relative flex-1 max-w-md min-w-0">
          <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-emerald-400/70 text-[18px]">
            search
          </span>
          <input
            className="w-full pl-9 pr-8 py-1.5 rounded-xl bg-[#111c18] text-emerald-50 font-body-sm text-[13px] outline-none placeholder:text-emerald-200/40 focus:ring-1 focus:ring-emerald-400 border border-emerald-500/25 transition-all"
            placeholder="Search Scan ID, crop, disease, or sector..."
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-emerald-300/60 hover:text-white"
            >
              <span className="material-symbols-outlined text-[16px]">close</span>
            </button>
          )}
        </div>
      ) : (
        <div className="hidden xl:flex items-center gap-1.5 bg-[#111c18] px-2 py-1 rounded-xl border border-emerald-500/20">
          <button
            type="button"
            onClick={onTriggerUpload}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-200 font-label-sm text-[11px] font-bold transition-colors"
          >
            <span className="material-symbols-outlined text-[15px]">upload_file</span>
            <span>Upload Leaf</span>
          </button>
          <button
            type="button"
            onClick={onOpenCamera}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg hover:bg-white/5 text-emerald-100/80 hover:text-white font-label-sm text-[11px] font-bold transition-colors"
          >
            <span className="material-symbols-outlined text-[15px]">photo_camera</span>
            <span>Camera</span>
          </button>
          <button
            type="button"
            onClick={onOpenSatellite}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg hover:bg-white/5 text-emerald-100/80 hover:text-white font-label-sm text-[11px] font-bold transition-colors"
          >
            <span className="material-symbols-outlined text-[15px] text-sky-400">satellite_alt</span>
            <span>Satellite Area</span>
          </button>
        </div>
      )}

      {/* Right: Live Telemetry Chips + Export Actions */}
      <div className="flex items-center gap-2 shrink-0">
        {/* ONNX Telemetry Badge */}
        <div className="hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#111c18] border border-emerald-500/25 font-data-mono text-[11px]">
          <span
            className={`w-2 h-2 rounded-full shrink-0 ${
              isHealthy ? 'bg-emerald-400 animate-pulse' : isLoading ? 'bg-amber-400 animate-ping' : 'bg-rose-500'
            }`}
          />
          <span className="text-emerald-200 font-bold">
            {hasDiagnosis
              ? `ONNX: ${diagnosis.inference_ms}ms`
              : isHealthy
              ? 'ONNX Ready'
              : isLoading
              ? 'Loading...'
              : 'Error'}
          </span>
        </div>

        {/* Sentinel-2 & Wind Telemetry Pill (if mapped) */}
        {satelliteSummary?.sentinelInfo && (
          <div className="hidden lg:flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#111c18] border border-sky-500/30 font-data-mono text-[11px] text-sky-200">
            <span className="material-symbols-outlined text-[14px] text-sky-400">satellite_alt</span>
            <span>S2: {satelliteSummary.sentinelInfo.cloudCover ?? '—'}% Cloud</span>
          </div>
        )}

        {satelliteSummary?.weatherInfo && (
          <div
            className={`hidden lg:flex items-center gap-1.5 px-2.5 py-1 rounded-lg border font-data-mono text-[11px] ${
              satelliteSummary.weatherInfo.spraySafe
                ? 'bg-emerald-950/60 border-emerald-500/30 text-emerald-200'
                : 'bg-amber-950/60 border-amber-500/40 text-amber-200'
            }`}
          >
            <span className="material-symbols-outlined text-[14px]">air</span>
            <span>
              {satelliteSummary.weatherInfo.windKmh} km/h{' '}
              {satelliteSummary.weatherInfo.spraySafe ? 'Safe' : 'Caution'}
            </span>
          </div>
        )}

        {hasDiagnosis && (
          <>
            <button
              type="button"
              onClick={onPrintPrescription}
              className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg bg-[#111c18] hover:bg-[#192822] text-emerald-100 font-label-md text-[12px] border border-emerald-500/25 transition-colors font-semibold"
              title="Print Spray Parchi"
            >
              <span className="material-symbols-outlined text-[16px] text-emerald-400">print</span>
              <span className="hidden sm:inline">Print</span>
            </button>
            <button
              type="button"
              onClick={onExportDiagnosis}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-label-md text-[12px] shadow-[0_0_15px_rgba(16,185,129,0.25)] transition-colors font-extrabold"
            >
              <span className="material-symbols-outlined text-[16px]">download</span>
              <span className="hidden sm:inline">Export</span>
            </button>
          </>
        )}
      </div>
    </header>
  );
}
