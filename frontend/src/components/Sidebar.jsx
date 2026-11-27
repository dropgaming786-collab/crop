import React from 'react';

export default function Sidebar({ currentView, setCurrentView, engineStatus, isMobileOpen, onCloseMobile }) {
  const navItems = [
    { id: 'field-scanner', label: 'Field Scanner & AI', icon: 'radar', badge: 'Live' },
    { id: 'scan-history', label: 'Diagnostic History', icon: 'history', badge: 'Local' },
  ];

  const isHealthy = engineStatus?.status === 'ok';
  const isLoading = engineStatus?.status === 'loading';

  const handleNav = (id) => {
    setCurrentView(id);
    if (onCloseMobile) onCloseMobile();
  };

  return (
    <>
      {/* Mobile Backdrop */}
      {isMobileOpen && (
        <div
          className="fixed inset-0 bg-inverse-surface/60 backdrop-blur-xs z-40 lg:hidden print:hidden"
          onClick={onCloseMobile}
        />
      )}

      <aside
        className={`fixed left-0 top-0 h-full w-72 bg-surface-container-lowest z-50 flex flex-col justify-between shadow-[0_1px_8px_rgba(0,0,0,0.08)] border-r border-surface-container select-none print:hidden transition-transform duration-200 ${
          isMobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="flex flex-col">
          {/* Brand Header */}
          <div className="h-16 px-space-lg flex items-center justify-between border-b border-surface-container/50">
            <div
              onClick={() => handleNav('field-scanner')}
              className="flex items-center gap-space-sm cursor-pointer"
            >
              <div className="w-9 h-9 rounded-lg bg-primary-container flex items-center justify-center text-secondary-fixed shadow-sm">
                <span className="material-symbols-outlined text-[22px]">eco</span>
              </div>
              <div className="flex flex-col">
                <span className="font-headline-sm text-headline-sm text-primary font-bold tracking-tight leading-tight">
                  AgriVision AI
                </span>
                <span className="font-data-mono text-[10px] text-secondary font-semibold uppercase tracking-wider">
                  Edge Pathology • PK Market
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={onCloseMobile}
              className="lg:hidden w-8 h-8 rounded-lg hover:bg-surface-container flex items-center justify-center text-on-surface-variant"
              aria-label="Close navigation menu"
            >
              <span className="material-symbols-outlined text-[20px]">close</span>
            </button>
          </div>

          {/* Navigation Links (Only 100% Working Modules) */}
          <div className="px-space-md pt-space-md pb-2">
            <span className="font-label-sm text-[10px] uppercase tracking-wider text-on-surface-variant font-bold px-space-sm">
              Active Modules
            </span>
          </div>
          <nav className="flex flex-col gap-space-xs px-space-md">
            {navItems.map((item) => {
              const isActive = currentView === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => handleNav(item.id)}
                  className={`flex items-center justify-between px-space-md py-3 rounded-xl font-label-md text-label-md text-left transition-all ${
                    isActive
                      ? 'bg-primary-container text-on-primary font-bold shadow-sm'
                      : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
                  }`}
                >
                  <span className="flex items-center gap-space-sm">
                    <span className={`material-symbols-outlined text-[20px] ${isActive ? 'text-secondary-fixed' : ''}`}>
                      {item.icon}
                    </span>
                    <span>{item.label}</span>
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded font-data-mono text-[10px] font-bold ${
                      isActive
                        ? 'bg-white/15 text-secondary-fixed'
                        : 'bg-surface-container text-on-surface-variant'
                    }`}
                  >
                    {item.badge}
                  </span>
                </button>
              );
            })}
          </nav>

          {/* Quick Capabilities Info Card */}
          <div className="mx-space-md mt-space-lg p-space-md rounded-xl bg-surface-container-low border border-surface-container/80 space-y-2">
            <div className="font-label-sm text-[11px] font-bold text-primary uppercase tracking-wider flex items-center gap-1.5">
              <span className="material-symbols-outlined text-[15px] text-secondary">verified</span>
              Verified Capabilities
            </div>
            <ul className="space-y-1.5 font-body-sm text-[12px] text-on-surface-variant">
              <li className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-secondary"></span>
                Upload Leaf Image (JPG/PNG/WebP)
              </li>
              <li className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-secondary"></span>
                Live Camera &amp; Phone Capture
              </li>
              <li className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-secondary"></span>
                Real ONNX + Grad-CAM Maps
              </li>
              <li className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-secondary"></span>
                Urdu &amp; PK Market Prescriptions
              </li>
            </ul>
          </div>
        </div>

        {/* Live AI Engine Connection Status */}
        <div className="p-space-md border-t border-surface-container/60">
          <div className="p-space-sm rounded-xl bg-surface-container-low border border-surface-container flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-space-xs">
                <span className={`w-2.5 h-2.5 rounded-full ${isHealthy ? 'bg-secondary animate-pulse' : isLoading ? 'bg-amber-400 animate-ping' : 'bg-error'}`}></span>
                <span className="font-label-sm text-label-sm text-on-surface font-bold">
                  {isHealthy ? 'ONNX Edge Ready' : isLoading ? 'Loading WASM AI...' : 'Engine Error'}
                </span>
              </div>
              {engineStatus?.gradcam_ready && (
                <span className="px-1.5 py-0.5 rounded bg-secondary-container text-on-secondary-container font-data-mono text-[10px] font-bold">
                  Grad-CAM
                </span>
              )}
            </div>
            <div className="font-data-mono text-[11px] text-on-surface-variant truncate">
              {engineStatus ? `${engineStatus.model_path} • ${engineStatus.provider}` : 'Client-side ONNX Runtime'}
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}
