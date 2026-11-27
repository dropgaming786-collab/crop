import React from 'react';

export default function Header({
  currentView,
  searchQuery,
  setSearchQuery,
  engineStatus,
  hasDiagnosis,
  onExportDiagnosis,
  onPrintPrescription,
  onOpenMobileMenu,
}) {
  const isHealthy = engineStatus?.status === 'ok';
  const isLoading = engineStatus?.status === 'loading';

  return (
    <header className="fixed top-0 left-0 lg:left-72 right-0 h-16 bg-surface/90 backdrop-blur-xl shadow-[0_1px_8px_rgba(0,0,0,0.04)] z-40 flex items-center justify-between px-3 sm:px-gutter-desktop border-b border-surface-container/60 select-none print:hidden">
      {/* Left: Mobile Menu Button + Search or Live Pipeline Context */}
      <div className="flex items-center gap-2 sm:gap-space-md flex-1 max-w-xl min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="lg:hidden w-9 h-9 rounded-lg bg-surface-container-low hover:bg-surface-container border border-surface-container flex items-center justify-center text-primary shrink-0"
          aria-label="Open menu"
        >
          <span className="material-symbols-outlined text-[22px]">menu</span>
        </button>

        {currentView === 'scan-history' ? (
          <div className="relative w-full">
            <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-outline text-[20px]">
              search
            </span>
            <input
              className="w-full pl-10 pr-8 py-1.5 rounded-lg bg-surface-container-lowest text-on-surface font-body-sm text-body-sm outline-none placeholder:text-outline-variant focus:ring-1 focus:ring-secondary border border-surface-container transition-all"
              placeholder="Search Specimen ID, crop, disease, or sector..."
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-outline hover:text-on-surface"
              >
                <span className="material-symbols-outlined text-[16px]">close</span>
              </button>
            )}
          </div>
        ) : (
          <div className="flex items-center gap-2 text-on-surface-variant font-label-sm min-w-0">
            <span className="px-2.5 py-1 rounded-md bg-secondary-container/60 text-on-secondary-fixed-variant font-bold flex items-center gap-1.5 truncate">
              <span className={`w-2 h-2 rounded-full shrink-0 ${isHealthy ? 'bg-secondary animate-pulse' : isLoading ? 'bg-amber-400 animate-ping' : 'bg-error'}`}></span>
              <span className="truncate">
                {isHealthy ? 'ONNX Edge Ready' : isLoading ? 'Loading AI Model...' : 'Engine Error'}
              </span>
            </span>
            <span className="hidden md:inline text-outline">•</span>
            <span className="hidden md:inline font-medium">38 PlantVillage Classes • Bilingual EN/UR Output</span>
          </div>
        )}
      </div>

      {/* Right: Working Actions when Diagnosis is Loaded */}
      <div className="flex items-center gap-space-sm shrink-0">
        {hasDiagnosis && (
          <>
            <button
              onClick={onPrintPrescription}
              className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg bg-surface-container-lowest hover:bg-surface-container text-on-surface font-label-md text-label-sm border border-surface-container shadow-xs transition-colors font-semibold"
            >
              <span className="material-symbols-outlined text-[17px] text-primary">print</span>
              <span className="hidden sm:inline">Print</span>
            </button>
            <button
              onClick={onExportDiagnosis}
              className="flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 rounded-lg bg-primary text-on-primary hover:bg-primary-container font-label-md text-label-sm shadow-sm transition-colors font-bold"
            >
              <span className="material-symbols-outlined text-[17px]">download</span>
              <span className="hidden sm:inline">Export JSON</span>
            </button>
          </>
        )}
      </div>
    </header>
  );
}
