import React, { useState, useEffect } from 'react';
import { INITIAL_TREATMENTS, INITIAL_INVENTORY } from '../data/dataset';
import { downloadJsonFile, downloadCsvFile } from '../utils/exportHelpers';

export default function TreatmentLogs({
  onOpenFieldScanner,
  showToast,
  treatments: propTreatments,
  onAddTreatment: propAddTreatment,
}) {
  // Format initial treatments from dataset
  const formattedInitialTreatments = (propTreatments || INITIAL_TREATMENTS).map((t, idx) => ({
    id: t.id || `#TRT-2024-09${10 + idx}`,
    time: t.timestamp || 'Today • 08:30 AM',
    crop: t.crop || (t.sector ? `${t.sector} Plot` : 'Tomato Parcel 4D'),
    subArea: t.sector ? `${t.sector} (8.4 ha)` : 'Rows 14–22 (8.4 ha)',
    pathogen: t.pathogen || 'Alternaria solani (Early Blight)',
    specimenRef: t.specimenRef || t.scan_id || '#AG-88294',
    agent: t.product || t.agent || 'Chlorothalonil 720 SC',
    frac: t.frac_code || t.frac || 'FRAC M05',
    rate: t.dosage ? `${t.dosage} • Carrier: ${t.water_volume || '400 L/ha'}` : '2.0 L/ha • Carrier: 400 L/ha',
    method: t.method || 'DJI Agras T40 #DR-02',
    nozzle: '120µm Centrifugal Atomizer',
    rei: `${t.rei_hours || 12} Hours REI`,
    reiDetail: `Quarantined for ${t.rei_hours || 12} hours`,
    agronomist: t.operator || 'Dr. Evelyn Vance',
    status: t.status || (idx === 0 ? 'In Progress' : 'Completed'),
    category: (t.method && t.method.toLowerCase().includes('drone')) ? 'drone' : (t.method && t.method.toLowerCase().includes('tractor')) ? 'tractor' : 'drone',
  }));

  const [logs, setLogs] = useState(formattedInitialTreatments);
  const [inventoryList, setInventoryList] = useState(INITIAL_INVENTORY);
  const [activeTab, setActiveTab] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [chemicalFilter, setChemicalFilter] = useState('');
  const [activeDrawerLog, setActiveDrawerLog] = useState(null);
  const [isManualModalOpen, setIsManualModalOpen] = useState(false);
  const [droneFlightStatus, setDroneFlightStatus] = useState('In Flight (Swath Active)');
  const [dronePayload, setDronePayload] = useState(84);

  // Live REI countdown
  const [countdownSeconds, setCountdownSeconds] = useState(9 * 3600 + 41 * 60 + 20);

  useEffect(() => {
    const timer = setInterval(() => {
      setCountdownSeconds((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const formatTimer = (totalSec) => {
    const h = String(Math.floor(totalSec / 3600)).padStart(2, '0');
    const m = String(Math.floor((totalSec % 3600) / 60)).padStart(2, '0');
    const s = String(totalSec % 60).padStart(2, '0');
    return `${h}:${m}:${s}`;
  };

  const filteredLogs = logs.filter((log) => {
    const matchesCategory = activeTab === 'all' || log.category === activeTab;
    const query = searchQuery.toLowerCase();
    const matchesSearch =
      !query ||
      log.id.toLowerCase().includes(query) ||
      log.crop.toLowerCase().includes(query) ||
      log.agent.toLowerCase().includes(query) ||
      log.pathogen.toLowerCase().includes(query) ||
      log.agronomist.toLowerCase().includes(query);
    const matchesChemical =
      !chemicalFilter || log.agent.toLowerCase().includes(chemicalFilter.toLowerCase());
    return matchesCategory && matchesSearch && matchesChemical;
  });

  const handleManualSubmit = (e) => {
    e.preventDefault();
    const formData = new FormData(e.target);
    const newLog = {
      id: `#TRT-2024-09${Math.floor(Math.random() * 80 + 20)}`,
      time: 'Just now',
      crop: formData.get('sector') || 'Sector B-4 (Valley Greens)',
      subArea: 'Custom Field Area (4.5 ha)',
      pathogen: formData.get('pathogen') || 'Early Blight',
      specimenRef: '#AG-88294',
      agent: formData.get('chemical') || 'Copper Octanoate',
      frac: 'FRAC M01',
      rate: `${formData.get('rate') || 2.0} L/ha • Carrier: 350 L/ha`,
      method: formData.get('hardware') || 'Manual Solo Backpack Sprayer',
      nozzle: '120µm Atomizer',
      rei: `${formData.get('rei') || 12} Hours REI`,
      reiDetail: 'Quarantined from entry',
      agronomist: 'Dr. Evelyn Vance',
      status: 'In Progress',
      category: formData.get('hardware')?.toLowerCase().includes('tractor') ? 'tractor' : formData.get('hardware')?.toLowerCase().includes('drone') ? 'drone' : 'manual',
    };
    setLogs([newLog, ...logs]);
    if (propAddTreatment) {
      propAddTreatment(newLog);
    }
    setIsManualModalOpen(false);
    showToast('Treatment log verified and synchronized with EPA Farm Compliance database.');
  };

  const dispatchQuickDrone = () => {
    setDroneFlightStatus('Dispatched & Calibrating RTK Lock');
    setDronePayload(100);
    setCountdownSeconds(12 * 3600);
    showToast('⚡ Autonomous Drone Alpha-4 dispatched: Waypoints locked, centrifugal atomizer primed.');
    setTimeout(() => {
      setDroneFlightStatus('Active Swath Running (3.2m ALT)');
    }, 2000);
  };

  const handleExportEpaReport = () => {
    const epaReportData = {
      reportType: 'EPA Form 104-B Chemigation & Restricted-Entry Compliance',
      farmName: 'Valley Green Acres Precision Orchard & Field Block',
      generatedAt: new Date().toISOString(),
      applicator: 'Dr. Evelyn Vance (Cert #AGR-99214)',
      summary: {
        totalApplications: logs.length,
        driftCompliance: '100% On-Target (<0.01 µg/m³ drift threshold)',
        quarantineZonesActive: 2,
      },
      records: logs,
    };
    downloadJsonFile('EPA_Chemigation_Compliance_Form_104B.json', epaReportData);
    showToast('EPA Compliance Form 104-B exported successfully (JSON format).');
  };

  const handleRestockOrder = (item) => {
    setInventoryList((prev) =>
      prev.map((inv) =>
        inv.id === item.id ? { ...inv, stock_liters: (inv.stock_liters || 0) + 100 } : inv
      )
    );
    showToast(`Restock PO Generated: +100L ordered for ${item.name}. Warehouse stock updated.`);
  };

  const handleDownloadMsds = (name, epaReg) => {
    const msdsDoc = {
      document: 'Safety Data Sheet (MSDS) & Handling Protocol',
      productName: name,
      epaRegistrationNumber: epaReg,
      hazardClassification: 'Category 2 / Caution - Eye & Foliar Irritant',
      protectiveEquipment: ['Nitrile gloves', 'Chemical goggles', 'Organic vapor respirator'],
      emergencyContact: 'CHEMTREC 1-800-424-9300 (24/7 Hotline)',
      reentryInterval: '12 - 24 Hours according to crop stage',
      issuedDate: '2026-11-20',
    };
    downloadJsonFile(`MSDS_${name.replace(/\s+/g, '_')}.json`, msdsDoc);
    showToast(`Downloaded official MSDS Sheet: ${name}`);
  };

  return (
    <div className="flex flex-col w-full pb-space-xl">
      {/* Top Bar / Mission Header */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-space-md py-space-md border-b border-surface-container/60 mb-space-md">
        <div className="flex flex-col">
          <div className="flex items-center gap-space-xs mb-1">
            <span className="font-data-mono text-label-sm text-secondary uppercase font-bold tracking-wider">
              Mission Operations • EPA Tracked
            </span>
            <span className="w-1.5 h-1.5 rounded-full bg-secondary"></span>
            <span className="font-data-mono text-label-sm text-on-surface-variant font-medium">Valley Green Acres • Sector B-4</span>
          </div>
          <h1 className="font-headline-lg text-headline-lg text-primary tracking-tight font-bold">
            Treatment & Spray Operations Log
          </h1>
          <p className="font-body-md text-body-md text-on-surface-variant mt-0.5">
            Autonomous spray drone dispatch, tractor boom telemetry, and chemical compliance records.
          </p>
        </div>

        {/* Quick Actions Group */}
        <div className="flex flex-wrap items-center gap-space-sm">
          <button
            onClick={handleExportEpaReport}
            className="flex items-center gap-space-xs px-space-md py-2 rounded-lg bg-surface-container-lowest text-on-surface font-label-md text-label-md shadow-sm hover:bg-surface-container transition-all border border-surface-container font-semibold"
          >
            <span className="material-symbols-outlined text-[18px] text-on-surface-variant">picture_as_pdf</span>
            <span>Export EPA Report</span>
          </button>
          <button
            onClick={() => setIsManualModalOpen(true)}
            className="flex items-center gap-space-xs px-space-md py-2 rounded-lg bg-surface-container-lowest text-on-surface font-label-md text-label-md shadow-sm hover:bg-surface-container transition-all border border-surface-container font-semibold"
          >
            <span className="material-symbols-outlined text-[18px] text-secondary">add_circle</span>
            <span>+ Log Manual Application</span>
          </button>
          <button
            onClick={dispatchQuickDrone}
            className="flex items-center gap-space-xs px-space-md py-2 rounded-lg bg-primary-container text-on-primary font-label-md text-label-md shadow-md hover:bg-primary transition-all font-bold"
          >
            <span className="material-symbols-outlined text-[18px] text-secondary-fixed">bolt</span>
            <span>⚡ Quick Dispatch Drone Run</span>
          </button>
        </div>
      </div>

      {/* Realtime Tactical Telemetry KPI Cluster */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-space-md my-space-sm">
        {/* Active Drone Telemetry Pill */}
        <div className="bg-surface-container-lowest p-space-md rounded-xl shadow-sm flex flex-col justify-between relative overflow-hidden group hover:shadow-md transition-shadow border border-surface-container">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-space-xs">
              <span className="w-2.5 h-2.5 rounded-full bg-secondary animate-ping"></span>
              <span className="font-label-sm text-label-sm uppercase tracking-wider text-secondary font-bold">
                {droneFlightStatus}
              </span>
            </div>
            <span className="px-2 py-0.5 rounded bg-surface-container font-data-mono text-label-sm text-primary font-semibold">
              Drone Alpha-4
            </span>
          </div>

          <div className="mt-space-sm">
            <div className="font-headline-sm text-headline-sm text-on-surface flex items-baseline gap-2 font-bold">
              <span>Sector B-4</span>
              <span className="font-data-mono text-label-md text-on-surface-variant font-normal">Row 14-22 • Swath B</span>
            </div>
            <div className="grid grid-cols-2 gap-space-sm mt-space-sm pt-space-xs">
              <div className="bg-surface-container-low p-2 rounded-lg border border-surface-container/60">
                <span className="font-label-sm text-[10px] text-on-surface-variant block uppercase font-medium">Liquid Payload</span>
                <div className="flex items-baseline gap-1 mt-0.5">
                  <span className="font-metric-display text-[22px] leading-tight text-primary font-bold">{dronePayload}%</span>
                  <span className="font-data-mono text-[11px] text-on-surface-variant">{(dronePayload * 0.4).toFixed(1)} / 40 L</span>
                </div>
                <div className="w-full bg-surface-container-high h-1.5 rounded-full mt-1.5 overflow-hidden">
                  <div className="bg-secondary h-full rounded-full transition-all duration-500" style={{ width: `${dronePayload}%` }}></div>
                </div>
              </div>
              <div className="bg-surface-container-low p-2 rounded-lg border border-surface-container/60">
                <span className="font-label-sm text-[10px] text-on-surface-variant block uppercase font-medium">Flight Autonomy</span>
                <div className="flex items-baseline gap-1 mt-0.5">
                  <span className="font-metric-display text-[22px] leading-tight text-on-surface font-bold">28</span>
                  <span className="font-data-mono text-[11px] text-on-surface-variant">min rem.</span>
                </div>
                <div className="w-full bg-surface-container-high h-1.5 rounded-full mt-1.5 overflow-hidden">
                  <div className="bg-primary-container h-full rounded-full" style={{ width: '72%' }}></div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Re-entry Safety Clock (REI) */}
        <div className="bg-surface-container-lowest p-space-md rounded-xl shadow-sm flex flex-col justify-between relative overflow-hidden group hover:shadow-md transition-shadow border border-surface-container">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-space-xs">
              <span className="material-symbols-outlined text-error text-[18px]">lock_clock</span>
              <span className="font-label-sm text-label-sm uppercase tracking-wider text-error font-bold">
                REI Quarantine Lockout
              </span>
            </div>
            <span className="px-2 py-0.5 rounded bg-error-container text-on-error-container font-data-mono text-label-sm font-semibold">
              2 Active Zones
            </span>
          </div>

          <div className="mt-space-sm">
            <div className="flex items-baseline gap-2">
              <span className="font-metric-display text-metric-display text-on-surface tracking-tight font-bold">
                {formatTimer(countdownSeconds)}
              </span>
              <span className="font-label-md text-label-md text-on-surface-variant">until Sector B-4 re-entry</span>
            </div>
            <div className="mt-space-xs bg-surface-container-low p-2 rounded-lg flex items-center justify-between text-body-sm text-on-surface-variant border border-surface-container/60">
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-error"></span>
                <span className="font-data-mono text-[11px] text-on-surface font-medium">Chlorothalonil 720 SC</span>
              </div>
              <span className="font-data-mono text-[11px] text-error font-semibold">Safe: 20:30 Tonight</span>
            </div>
          </div>

          <div className="text-[11px] font-body-sm text-outline mt-2 flex items-center gap-1">
            <span className="material-symbols-outlined text-[14px]">shield_with_house</span>
            <span>Field worker wristbands locked at perimeter geofences</span>
          </div>
        </div>

        {/* EPA / IPM Compliance & Drift Guard */}
        <div className="bg-surface-container-lowest p-space-md rounded-xl shadow-sm flex flex-col justify-between relative overflow-hidden group hover:shadow-md transition-shadow border border-surface-container">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-space-xs">
              <span className="material-symbols-outlined text-secondary text-[18px]">verified</span>
              <span className="font-label-sm text-label-sm uppercase tracking-wider text-secondary font-bold">
                EPA / IPM Drift Compliance
              </span>
            </div>
            <span className="px-2 py-0.5 rounded bg-secondary-container text-on-secondary-container font-data-mono text-label-sm font-bold">
              100% On-Target
            </span>
          </div>

          <div className="mt-space-sm">
            <div className="flex items-baseline gap-2">
              <span className="font-metric-display text-metric-display text-primary font-bold">0.00</span>
              <span className="font-label-md text-label-md text-on-surface-variant font-medium">µg/m³ Off-Target Drift</span>
            </div>
            <div className="grid grid-cols-2 gap-space-xs mt-space-xs">
              <div className="bg-surface-container-low px-2 py-1.5 rounded flex items-center justify-between border border-surface-container/60">
                <span className="font-body-sm text-[11px] text-on-surface-variant font-medium">Wind Vector</span>
                <span className="font-data-mono text-[11px] text-secondary font-bold">4.2 km/h SSW</span>
              </div>
              <div className="bg-surface-container-low px-2 py-1.5 rounded flex items-center justify-between border border-surface-container/60">
                <span className="font-body-sm text-[11px] text-on-surface-variant font-medium">Delta T Score</span>
                <span className="font-data-mono text-[11px] text-secondary font-bold">2.8 (Optimal)</span>
              </div>
            </div>
          </div>

          <div className="text-[11px] font-body-sm text-outline mt-2 flex items-center gap-1">
            <span className="material-symbols-outlined text-[14px]">verified_user</span>
            <span>Automatic shutoff engaged if gusts exceed 12 km/h</span>
          </div>
        </div>
      </div>

      {/* Operational Core: Weather Envelope & Parcel Swath Map */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-space-md mt-space-md">
        {/* Microclimate Envelope Card (4 cols) */}
        <div className="lg:col-span-4 bg-surface-container-lowest rounded-xl shadow-sm p-space-md flex flex-col justify-between border border-surface-container">
          <div>
            <div className="flex items-center justify-between pb-space-sm border-b border-surface-container">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-primary-container text-[20px]">air</span>
                <span className="font-headline-sm text-headline-sm text-primary font-bold">Microclimate Envelope</span>
              </div>
              <span className="px-2 py-0.5 rounded-full bg-secondary-container text-on-secondary-container font-label-sm text-[10px] font-bold">
                GO FOR FLIGHT
              </span>
            </div>

            <div className="mt-space-md space-y-3">
              <div className="p-2.5 rounded-lg bg-surface-container-low flex items-center justify-between border border-surface-container/60">
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-secondary text-[20px]">cyclone</span>
                  <div>
                    <span className="font-label-md text-label-md text-on-surface block leading-tight font-semibold">Wind Velocity</span>
                    <span className="font-body-sm text-[11px] text-on-surface-variant">Threshold: &lt; 14.0 km/h</span>
                  </div>
                </div>
                <div className="text-right">
                  <span className="font-data-mono text-label-md font-bold text-secondary">4.2 km/h</span>
                  <span className="block font-data-mono text-[10px] text-on-surface-variant">210° SSW</span>
                </div>
              </div>

              <div className="p-2.5 rounded-lg bg-surface-container-low flex items-center justify-between border border-surface-container/60">
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-primary text-[20px]">thermostat</span>
                  <div>
                    <span className="font-label-md text-label-md text-on-surface block leading-tight font-semibold">Ambient Temperature</span>
                    <span className="font-body-sm text-[11px] text-on-surface-variant">No volatilization risk</span>
                  </div>
                </div>
                <div className="text-right">
                  <span className="font-data-mono text-label-md font-bold text-on-surface">21.4°C</span>
                  <span className="block font-data-mono text-[10px] text-secondary font-semibold">Optimal range</span>
                </div>
              </div>

              <div className="p-2.5 rounded-lg bg-surface-container-low flex items-center justify-between border border-surface-container/60">
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-primary-container text-[20px]">water_drop</span>
                  <div>
                    <span className="font-label-md text-label-md text-on-surface block leading-tight font-semibold">Canopy Humidity</span>
                    <span className="font-body-sm text-[11px] text-on-surface-variant">Surface evaporation delay</span>
                  </div>
                </div>
                <div className="text-right">
                  <span className="font-data-mono text-label-md font-bold text-on-surface">68% RH</span>
                  <span className="block font-data-mono text-[10px] text-secondary font-semibold">Dew point +4.1°C</span>
                </div>
              </div>

              <div className="p-2.5 rounded-lg bg-surface-container-low flex items-center justify-between border border-surface-container/60">
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-secondary text-[20px]">speed</span>
                  <div>
                    <span className="font-label-md text-label-md text-on-surface block leading-tight font-semibold">Delta T Index</span>
                    <span className="font-body-sm text-[11px] text-on-surface-variant">Target range 2.0 - 8.0</span>
                  </div>
                </div>
                <div className="text-right">
                  <span className="font-data-mono text-label-md font-bold text-secondary">2.8 ΔT</span>
                  <span className="block font-data-mono text-[10px] text-secondary font-semibold">Rapid cuticle intake</span>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-space-md pt-space-sm border-t border-surface-container flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-on-surface-variant text-[18px]">science</span>
              <span className="font-body-sm text-body-sm text-on-surface-variant">FRAC Resistance Rotation:</span>
            </div>
            <span className="font-data-mono text-label-sm bg-primary/10 text-primary px-2 py-0.5 rounded font-bold">
              Group M05 • Active
            </span>
          </div>
        </div>

        {/* Live Spray Swath & Parcel Tactical Matrix (8 cols) */}
        <div className="lg:col-span-8 bg-surface-container-lowest rounded-xl shadow-sm p-space-md flex flex-col justify-between border border-surface-container">
          <div className="flex flex-wrap items-center justify-between gap-space-sm pb-space-sm border-b border-surface-container">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-secondary text-[22px]">radar</span>
              <div>
                <h2 className="font-headline-sm text-headline-sm text-primary font-bold">Sector B-4 Autonomous Swath Tracking</h2>
                <p className="font-body-sm text-[11px] text-on-surface-variant">Real-time RTK Centimeter Precision Drone Flight Path</p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="flex items-center gap-1 font-label-sm text-[11px] text-on-surface-variant">
                <span className="w-2.5 h-2.5 rounded bg-secondary"></span> Completed (84 ha)
              </span>
              <span className="flex items-center gap-1 font-label-sm text-[11px] text-on-surface-variant">
                <span className="w-2.5 h-2.5 rounded bg-secondary-fixed animate-pulse"></span> Active Swath (Alpha-4)
              </span>
              <span className="flex items-center gap-1 font-label-sm text-[11px] text-on-surface-variant">
                <span className="w-2.5 h-2.5 rounded bg-error"></span> REI Quarantined
              </span>
            </div>
          </div>

          {/* Tactical SVG Parcel Schematic */}
          <div className="relative w-full h-64 my-space-sm rounded-lg bg-surface-container-low overflow-hidden border border-surface-container">
            <div className="absolute inset-0 opacity-20 bg-cover bg-center pointer-events-none" style={{ backgroundImage: "radial-gradient(#006c49 1px, transparent 1px)", backgroundSize: "16px 16px" }}></div>

            {/* SVG Flight Vectors */}
            <svg className="absolute inset-0 w-full h-full" preserveAspectRatio="none" viewBox="0 0 800 240">
              <defs>
                <pattern height="20" id="hatch-quarantine" patternTransform="rotate(45 0 0)" patternUnits="userSpaceOnUse" width="10">
                  <line stroke="#ba1a1a" strokeWidth="1.5" x1="0" x2="0" y1="0" y2="20" />
                </pattern>
                <linearGradient id="swath-glow" x1="0" x2="1" y1="0" y2="0">
                  <stop offset="0%" stopColor="#006c49" stopOpacity="0.2" />
                  <stop offset="80%" stopColor="#006c49" stopOpacity="0.8" />
                  <stop offset="100%" stopColor="#6cf8bb" stopOpacity="1" />
                </linearGradient>
              </defs>

              {/* Finished Swaths */}
              <g fill="#006c49" opacity="0.25">
                <rect height="24" width="760" x="20" y="20" />
                <rect height="24" width="760" x="20" y="52" />
                <rect height="24" width="760" x="20" y="84" />
              </g>

              {/* Checkmarks */}
              <circle cx="40" cy="32" fill="#006c49" r="6" />
              <text fill="#ffffff" fontFamily="Inter" fontSize="9" fontWeight="bold" textAnchor="middle" x="40" y="35">✓</text>
              <circle cx="40" cy="64" fill="#006c49" r="6" />
              <text fill="#ffffff" fontFamily="Inter" fontSize="9" fontWeight="bold" textAnchor="middle" x="40" y="67">✓</text>
              <circle cx="40" cy="96" fill="#006c49" r="6" />
              <text fill="#ffffff" fontFamily="Inter" fontSize="9" fontWeight="bold" textAnchor="middle" x="40" y="99">✓</text>

              {/* Active Spray Swath */}
              <rect fill="url(#swath-glow)" height="28" rx="3" width="520" x="20" y="116" />
              <line stroke="#134e4a" strokeDasharray="4 4" strokeWidth="2" x1="540" x2="780" y1="130" y2="130" />

              {/* Drone Icon & Ping */}
              <g transform="translate(540, 130)">
                <circle className="animate-ping" fill="#6cf8bb" opacity="0.6" r="14" />
                <circle fill="#003633" r="8" />
                <circle fill="#6ffbbe" r="3" />
                <polygon fill="#6cf8bb" opacity="0.4" points="-8,4 8,4 18,22 -18,22" />
              </g>

              {/* Quarantined REI Block */}
              <rect fill="url(#hatch-quarantine)" height="56" opacity="0.4" rx="4" stroke="#ba1a1a" strokeWidth="1.5" width="760" x="20" y="160" />
              <g transform="translate(400, 190)">
                <rect fill="#ffffff" height="24" opacity="0.95" rx="4" width="230" x="-115" y="-12" />
                <text fill="#ba1a1a" fontFamily="Inter" fontSize="11" fontWeight="700" textAnchor="middle" x="0" y="4">
                  ⚠️ BIO-QUARANTINE (REI {formatTimer(countdownSeconds)})
                </text>
              </g>
            </svg>

            {/* Dynamic Drone Telemetry Badge */}
            <div className="absolute top-3 right-3 bg-inverse-surface/90 backdrop-blur-md px-3 py-1.5 rounded-lg text-white font-data-mono text-[11px] flex items-center gap-3 shadow-md">
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-secondary-fixed animate-ping"></span>
                <span>ALT: 3.2m</span>
              </div>
              <span>•</span>
              <span>SPEED: 18 km/h</span>
              <span>•</span>
              <span>NOZZLE: 120µm Centrifugal</span>
            </div>
          </div>

          {/* Tactical Summary Footer */}
          <div className="flex flex-wrap items-center justify-between text-body-sm text-on-surface-variant pt-2">
            <div className="flex items-center gap-2">
              <span className="font-data-mono text-label-sm font-semibold text-on-surface">Target Pathogen:</span>
              <span className="px-2 py-0.5 rounded bg-tertiary-container text-on-tertiary-container font-label-sm font-bold">
                Alternaria solani (Early Blight)
              </span>
              <button
                onClick={onOpenFieldScanner}
                className="font-data-mono text-label-sm text-primary hover:underline font-bold"
              >
                Ref: Specimen #AG-88294
              </button>
            </div>
            <div
              className="flex items-center gap-1 text-secondary font-label-md font-semibold cursor-pointer hover:underline"
              onClick={() => showToast('Centimeter precision waypoint replay loaded: 48 RTK coordinate nodes verified.')}
            >
              <span>View RTK Waypoint Mission (48 Nodes)</span>
              <span className="material-symbols-outlined text-[16px]">chevron_right</span>
            </div>
          </div>
        </div>
      </div>

      {/* Main Log Data Hub & Table Filter Section */}
      <div className="mt-space-lg bg-surface-container-lowest rounded-xl shadow-sm overflow-hidden border border-surface-container">
        {/* Navigation & Filtering Bar */}
        <div className="p-space-md border-b border-surface-container flex flex-col gap-space-md">
          {/* Tabs */}
          <div className="flex flex-wrap items-center justify-between gap-space-sm">
            <div className="flex items-center gap-1 bg-surface-container-low p-1 rounded-lg">
              {[
                { id: 'all', label: `All Logs (${logs.length})` },
                { id: 'drone', label: 'Autonomous Drone' },
                { id: 'tractor', label: 'Tractor Boom Rig' },
                { id: 'manual', label: 'Manual Backpack' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-3 py-1.5 rounded font-label-md text-label-md transition-all ${
                    activeTab === tab.id
                      ? 'bg-surface-container-lowest text-primary font-bold shadow-sm'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <button
              onClick={() => showToast(`Live stream refreshed: ${logs.length} validated applications in database.`)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-container-low hover:bg-surface-container font-label-md text-label-md text-on-surface transition-colors font-semibold"
            >
              <span className="material-symbols-outlined text-[18px]">sync</span>
              <span>Live Stream</span>
            </button>
          </div>

          {/* Search & Compound Query Bar */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-space-sm items-center">
            <div className="md:col-span-5 relative">
              <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-outline text-[18px]">search</span>
              <input
                className="w-full pl-9 pr-3 py-2 rounded-lg bg-surface-container-low font-body-sm text-body-sm text-on-surface outline-none placeholder:text-outline-variant focus:ring-1 focus:ring-secondary border border-surface-container/60"
                placeholder="Search Log ID, chemical formulation, FRAC code, agronomist..."
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            <div className="md:col-span-3">
              <select
                className="w-full px-3 py-2 rounded-lg bg-surface-container-low font-body-sm text-body-sm text-on-surface outline-none cursor-pointer focus:ring-1 focus:ring-secondary border border-surface-container/60"
                value={chemicalFilter}
                onChange={(e) => setChemicalFilter(e.target.value)}
              >
                <option value="">All Chemical / Bio Agents</option>
                <option value="Chlorothalonil">Synthetic Fungicides (FRAC M05)</option>
                <option value="Bacillus">OMRI Biologicals & Microbials</option>
                <option value="Mancozeb">Multi-Site Mancozeb (FRAC M03)</option>
                <option value="Copper">Copper Bactericides (FRAC M01)</option>
                <option value="Azoxystrobin">Azoxystrobin (FRAC 11)</option>
              </select>
            </div>

            <div className="md:col-span-2">
              <select className="w-full px-3 py-2 rounded-lg bg-surface-container-low font-body-sm text-body-sm text-on-surface outline-none cursor-pointer focus:ring-1 focus:ring-secondary border border-surface-container/60">
                <option>Today: Active Season</option>
                <option>Last 7 Days</option>
                <option>Last 30 Days (EPA cycle)</option>
              </select>
            </div>

            <div className="md:col-span-2 flex justify-end">
              <button
                onClick={() => {
                  setSearchQuery('');
                  setChemicalFilter('');
                  setActiveTab('all');
                }}
                className="w-full py-2 px-3 rounded-lg bg-surface-container-low hover:bg-surface-container text-on-surface-variant hover:text-on-surface font-label-md text-label-md flex items-center justify-center gap-1.5 transition-colors font-medium border border-surface-container/60"
              >
                <span className="material-symbols-outlined text-[16px]">restart_alt</span>
                <span>Reset Filters</span>
              </button>
            </div>
          </div>
        </div>

        {/* Data Table Viewport */}
        <div className="w-full overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-surface-container-low/70 border-b border-surface-container font-label-sm text-label-sm text-on-surface-variant uppercase tracking-wider">
                <th className="py-3 px-space-md">Log ID & Time</th>
                <th className="py-3 px-space-md">Crop & Parcel</th>
                <th className="py-3 px-space-md">Target Pathogen / Ref</th>
                <th className="py-3 px-space-md">Agent & Rate (FRAC)</th>
                <th className="py-3 px-space-md">Method & Nozzle</th>
                <th className="py-3 px-space-md">REI Quarantine Window</th>
                <th className="py-3 px-space-md">Agronomist Sign-Off</th>
                <th className="py-3 px-space-md">Status</th>
                <th className="py-3 px-space-md text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-container font-body-sm text-body-sm text-on-surface">
              {filteredLogs.map((log) => (
                <tr key={log.id} className="hover:bg-surface-container-low/40 transition-colors">
                  <td className="py-3.5 px-space-md">
                    <div className="flex flex-col">
                      <span className="font-data-mono text-label-md font-bold text-primary">{log.id}</span>
                      <span className="font-data-mono text-[11px] text-on-surface-variant">{log.time}</span>
                    </div>
                  </td>
                  <td className="py-3.5 px-space-md">
                    <div className="flex flex-col">
                      <span className="font-semibold text-on-surface">{log.crop}</span>
                      <span className="font-data-mono text-[11px] text-on-surface-variant">{log.subArea}</span>
                    </div>
                  </td>
                  <td className="py-3.5 px-space-md">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`w-2 h-2 rounded-full ${
                          log.status === 'In Progress'
                            ? 'bg-error'
                            : log.status === 'Completed'
                            ? 'bg-secondary'
                            : 'bg-outline'
                        }`}
                      ></span>
                      <div className="flex flex-col">
                        <span className="font-medium">{log.pathogen}</span>
                        <button
                          onClick={onOpenFieldScanner}
                          className="font-data-mono text-[11px] text-primary hover:underline flex items-center gap-0.5 text-left font-bold"
                        >
                          <span>{log.specimenRef}</span>
                          <span className="material-symbols-outlined text-[12px]">open_in_new</span>
                        </button>
                      </div>
                    </div>
                  </td>
                  <td className="py-3.5 px-space-md">
                    <div className="flex flex-col">
                      <div className="flex items-center gap-1.5">
                        <span className="font-semibold text-on-surface">{log.agent}</span>
                        <span className="px-1.5 py-0.2 rounded bg-surface-container text-primary font-data-mono text-[10px] font-bold">
                          {log.frac}
                        </span>
                      </div>
                      <span className="font-data-mono text-[11px] text-on-surface-variant">{log.rate}</span>
                    </div>
                  </td>
                  <td className="py-3.5 px-space-md">
                    <div className="flex flex-col">
                      <div className="flex items-center gap-1">
                        <span className="material-symbols-outlined text-secondary text-[16px]">
                          {log.category === 'drone' ? 'mode_fan' : log.category === 'tractor' ? 'agriculture' : 'backpack'}
                        </span>
                        <span className="font-data-mono text-[12px] font-semibold text-on-surface">{log.method}</span>
                      </div>
                      <span className="font-data-mono text-[11px] text-on-surface-variant">{log.nozzle}</span>
                    </div>
                  </td>
                  <td className="py-3.5 px-space-md">
                    <div className="flex flex-col">
                      <div
                        className={`flex items-center gap-1 font-medium ${
                          log.rei.includes('12') || log.rei.includes('24') ? 'text-error' : 'text-secondary'
                        }`}
                      >
                        <span className="material-symbols-outlined text-[14px]">
                          {log.rei.includes('0') ? 'check_circle' : 'lock'}
                        </span>
                        <span>{log.rei}</span>
                      </div>
                      <span className="font-data-mono text-[11px] text-on-surface-variant">{log.reiDetail}</span>
                    </div>
                  </td>
                  <td className="py-3.5 px-space-md">
                    <div className="flex items-center gap-1.5">
                      <span className="material-symbols-outlined text-secondary text-[16px]">verified</span>
                      <span className="font-label-md text-label-md text-on-surface font-medium">{log.agronomist}</span>
                    </div>
                  </td>
                  <td className="py-3.5 px-space-md">
                    <span
                      className={`px-2.5 py-1 rounded-full font-label-sm text-[11px] font-bold inline-flex items-center gap-1.5 ${
                        log.status === 'In Progress'
                          ? 'bg-secondary-container text-on-secondary-container'
                          : log.status === 'Completed'
                          ? 'bg-secondary-fixed/30 text-on-secondary-fixed-variant'
                          : 'bg-surface-container text-on-surface-variant'
                      }`}
                    >
                      {log.status === 'In Progress' && <span className="w-1.5 h-1.5 rounded-full bg-secondary animate-ping"></span>}
                      {log.status}
                    </span>
                  </td>
                  <td className="py-3.5 px-space-md text-right">
                    <div className="flex items-center justify-end gap-1">
                      <button
                        onClick={() => setActiveDrawerLog(log)}
                        className="p-1.5 rounded-lg hover:bg-surface-container text-primary transition-colors"
                        title="View Live Flight Path & Spray Telemetry"
                      >
                        <span className="material-symbols-outlined text-[18px]">query_stats</span>
                      </button>
                      <button
                        onClick={() => {
                          showToast(`Printing Mix Batch Card for ${log.id}...`);
                          window.print();
                        }}
                        className="p-1.5 rounded-lg hover:bg-surface-container text-on-surface-variant transition-colors"
                        title="Print Mix Batch Card"
                      >
                        <span className="material-symbols-outlined text-[18px]">print</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Table Pagination & Record Counter */}
        <div className="px-space-md py-3 bg-surface-container-low/40 border-t border-surface-container flex flex-wrap items-center justify-between text-body-sm text-on-surface-variant">
          <div className="font-data-mono text-[12px]">
            Showing <span className="font-bold text-on-surface">1–{filteredLogs.length}</span> of <span className="font-bold text-on-surface">{logs.length}</span> validated applications
          </div>
          <div className="flex items-center gap-2">
            <button className="px-2.5 py-1 rounded bg-surface-container-lowest text-on-surface-variant font-label-sm opacity-50" disabled>
              Previous
            </button>
            <div className="flex items-center gap-1">
              <span className="px-2 py-0.5 rounded bg-primary text-on-primary font-data-mono text-[11px] font-bold">1</span>
            </div>
            <button className="px-2.5 py-1 rounded bg-surface-container-lowest text-on-surface-variant font-label-sm opacity-50" disabled>
              Next
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Twin Hub: IPM Chemical Depot Inventory & Compliance MSDS Vault */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-space-md mt-space-lg">
        {/* IPM Chemical Depot Inventory Status (8 cols) */}
        <div className="lg:col-span-8 bg-surface-container-lowest rounded-xl shadow-sm p-space-md flex flex-col justify-between border border-surface-container">
          <div>
            <div className="flex items-center justify-between pb-space-sm border-b border-surface-container">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-primary-container text-[22px]">inventory_2</span>
                <div>
                  <h2 className="font-headline-sm text-headline-sm text-primary font-bold">IPM Chemical & Biological Depot Inventory</h2>
                  <p className="font-body-sm text-[11px] text-on-surface-variant">Real database load cells, warehouse shelf weights & restock triggers</p>
                </div>
              </div>
              <button
                onClick={() => handleRestockOrder(inventoryList[0])}
                className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-surface-container-low hover:bg-surface-container font-label-sm text-[12px] text-primary font-bold transition-colors border border-surface-container/60"
              >
                <span className="material-symbols-outlined text-[16px]">add_shopping_cart</span>
                <span>Order Restock (+100L)</span>
              </button>
            </div>

            {/* Inventory Grid from real SQLite dataset */}
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-space-sm mt-space-md">
              {inventoryList.map((item) => {
                const isLow = (item.stock_liters || 0) <= (item.reorder_level || 100);
                return (
                  <div
                    key={item.id}
                    className={`p-3 rounded-lg bg-surface-container-low flex flex-col justify-between border ${
                      isLow ? 'border-l-4 border-l-tertiary border-surface-container/60' : 'border-surface-container/60'
                    }`}
                  >
                    <div className="flex items-start justify-between">
                      <span className="font-label-sm text-[10px] text-on-surface-variant uppercase font-bold">
                        {item.frac_code}
                      </span>
                      <span
                        className={`w-2 h-2 rounded-full ${isLow ? 'bg-tertiary animate-ping' : 'bg-secondary'}`}
                        title={isLow ? 'Restock Triggered' : 'Stock Optimal'}
                      ></span>
                    </div>
                    <div className="my-2">
                      <span className="font-label-md text-label-md text-on-surface font-bold block truncate" title={item.name}>
                        {item.name}
                      </span>
                      <div className="flex items-baseline gap-1 mt-0.5">
                        <span className={`font-metric-display text-[20px] leading-tight font-bold ${isLow ? 'text-tertiary' : 'text-primary'}`}>
                          {item.stock_liters}
                        </span>
                        <span className="font-data-mono text-[11px] text-on-surface-variant">L/kg</span>
                      </div>
                      <span className="text-[10px] text-on-surface-variant block mt-0.5">Target: {item.target_pathogen}</span>
                    </div>
                    <div className="w-full bg-surface-container-high h-1.5 rounded-full overflow-hidden mb-2">
                      <div
                        className={`h-full rounded-full ${isLow ? 'bg-tertiary' : 'bg-primary'}`}
                        style={{ width: `${Math.min(100, ((item.stock_liters || 0) / 500) * 100)}%` }}
                      ></div>
                    </div>
                    <button
                      onClick={() => handleRestockOrder(item)}
                      className="w-full py-1 text-[11px] font-bold rounded bg-surface-container hover:bg-surface-container-high text-primary flex items-center justify-center gap-1 transition-colors"
                    >
                      <span className="material-symbols-outlined text-[13px]">add</span> +100 L
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between text-body-sm text-on-surface-variant pt-space-sm mt-space-sm border-t border-surface-container">
            <span className="font-data-mono text-[11px]">Storage Facility: North Barn Tank Complex #B-3 • Ambient: 18.2°C (Vented)</span>
            <button
              onClick={() => {
                downloadCsvFile('Chemical_Storage_Vault_Inventory.csv', inventoryList);
                showToast('Full Warehouse Tank load cell ledger downloaded (CSV)');
              }}
              className="text-primary font-label-md font-semibold hover:underline flex items-center gap-1"
            >
              <span>Export Chemical Storage Vault (CSV)</span>
              <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
            </button>
          </div>
        </div>

        {/* Compliance MSDS & Safety Vault (4 cols) */}
        <div className="lg:col-span-4 bg-surface-container-lowest rounded-xl shadow-sm p-space-md flex flex-col justify-between border border-surface-container">
          <div>
            <div className="flex items-center justify-between pb-space-sm border-b border-surface-container">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-secondary text-[22px]">health_and_safety</span>
                <span className="font-headline-sm text-headline-sm text-primary font-bold">MSDS & Safety Compliance</span>
              </div>
              <span className="w-2 h-2 rounded-full bg-secondary"></span>
            </div>

            <div className="mt-space-md space-y-2.5">
              <button
                onClick={() => handleDownloadMsds('Chlorothalonil 720 SC', 'EPA Reg. #50534-188')}
                className="w-full p-2.5 rounded-lg bg-surface-container-low hover:bg-surface-container flex items-center justify-between group transition-colors text-left border border-surface-container/60"
              >
                <div className="flex items-center gap-2.5">
                  <span className="material-symbols-outlined text-on-surface-variant group-hover:text-primary text-[20px]">description</span>
                  <div className="flex flex-col">
                    <span className="font-label-md text-label-md text-on-surface font-semibold">Chlorothalonil 720 SC MSDS</span>
                    <span className="font-data-mono text-[10px] text-on-surface-variant">EPA Reg. #50534-188 • Rev 2024</span>
                  </div>
                </div>
                <span className="material-symbols-outlined text-on-surface-variant text-[18px]">download</span>
              </button>

              <button
                onClick={() => handleDownloadMsds('Copper Octanoate OMRI', 'EPA Reg. #67702-2')}
                className="w-full p-2.5 rounded-lg bg-surface-container-low hover:bg-surface-container flex items-center justify-between group transition-colors text-left border border-surface-container/60"
              >
                <div className="flex items-center gap-2.5">
                  <span className="material-symbols-outlined text-on-surface-variant group-hover:text-primary text-[20px]">description</span>
                  <div className="flex flex-col">
                    <span className="font-label-md text-label-md text-on-surface font-semibold">Copper Octanoate OMRI MSDS</span>
                    <span className="font-data-mono text-[10px] text-on-surface-variant">EPA Reg. #67702-2 • Organic Cert</span>
                  </div>
                </div>
                <span className="material-symbols-outlined text-on-surface-variant text-[18px]">download</span>
              </button>

              <button
                onClick={() => handleDownloadMsds('T40 Centrifugal Calibration SOP', 'Standard Operating Procedure v3.4')}
                className="w-full p-2.5 rounded-lg bg-surface-container-low hover:bg-surface-container flex items-center justify-between group transition-colors text-left border border-surface-container/60"
              >
                <div className="flex items-center gap-2.5">
                  <span className="material-symbols-outlined text-on-surface-variant group-hover:text-primary text-[20px]">build_circle</span>
                  <div className="flex flex-col">
                    <span className="font-label-md text-label-md text-on-surface font-semibold">T40 Centrifugal Calibration SOP</span>
                    <span className="font-data-mono text-[10px] text-on-surface-variant">Standard Operating Procedure v3.4</span>
                  </div>
                </div>
                <span className="material-symbols-outlined text-on-surface-variant text-[18px]">download</span>
              </button>
            </div>
          </div>

          <div className="mt-space-md p-3 rounded-lg bg-primary-container text-on-primary flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-secondary-fixed text-[20px]">support_agent</span>
              <div className="flex flex-col">
                <span className="font-label-sm text-label-sm font-bold block">Chemical Spill Hotline</span>
                <span className="font-data-mono text-[11px] text-on-primary-container">CHEMTREC 1-800-424-9300</span>
              </div>
            </div>
            <span className="px-2 py-0.5 rounded bg-white/10 font-data-mono text-[10px] font-bold">24/7 ACTIVE</span>
          </div>
        </div>
      </div>

      {/* Telemetry Slide-over Drawer */}
      {activeDrawerLog && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-end bg-inverse-surface/60 backdrop-blur-sm"
          onClick={() => setActiveDrawerLog(null)}
        >
          <div
            className="w-full max-w-xl h-full bg-surface-container-lowest shadow-2xl p-space-lg flex flex-col justify-between overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <div className="flex items-center justify-between pb-space-md border-b border-surface-container">
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-primary text-[24px]">troubleshoot</span>
                  <div>
                    <h3 className="font-headline-sm text-headline-sm text-primary font-bold">
                      Flight Telemetry {activeDrawerLog.id}
                    </h3>
                    <p className="font-body-sm text-[11px] text-on-surface-variant">
                      DJI Agras T40 RTK Centimeter Log • {activeDrawerLog.crop}
                    </p>
                  </div>
                </div>
                <button
                  className="w-8 h-8 rounded-lg bg-surface-container hover:bg-surface-container-high flex items-center justify-center text-on-surface transition-colors"
                  onClick={() => setActiveDrawerLog(null)}
                >
                  <span className="material-symbols-outlined text-[18px]">close</span>
                </button>
              </div>

              <div className="mt-space-md space-y-4">
                <div className="rounded-xl overflow-hidden shadow-sm relative h-48 bg-surface-container-high flex items-center justify-center p-4">
                  <div className="text-center">
                    <span className="material-symbols-outlined text-secondary text-[48px] block mb-2">flight_takeoff</span>
                    <span className="font-data-mono text-label-md font-bold text-on-surface block">
                      Swath Density: 400 L/ha (Uniform Swath Lock)
                    </span>
                    <span className="font-body-sm text-[11px] text-on-surface-variant">
                      Waypoints: 48 RTK coordinate pairs executed at 3.2m canopy offset
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-space-sm">
                  <div className="bg-surface-container-low p-3 rounded-lg border border-surface-container/60">
                    <span className="font-label-sm text-[10px] text-on-surface-variant uppercase font-medium">Application Pressure</span>
                    <span className="font-data-mono text-headline-sm text-primary block mt-1 font-bold">3.42 Bar</span>
                    <span className="font-data-mono text-[10px] text-secondary font-semibold">Optimal droplet dispersion</span>
                  </div>
                  <div className="bg-surface-container-low p-3 rounded-lg border border-surface-container/60">
                    <span className="font-label-sm text-[10px] text-on-surface-variant uppercase font-medium">Flow Meter Telemetry</span>
                    <span className="font-data-mono text-headline-sm text-primary block mt-1 font-bold">4.8 L/min</span>
                    <span className="font-data-mono text-[10px] text-secondary font-semibold">Zero blockage detected</span>
                  </div>
                  <div className="bg-surface-container-low p-3 rounded-lg border border-surface-container/60">
                    <span className="font-label-sm text-[10px] text-on-surface-variant uppercase font-medium">Ground Speed Variance</span>
                    <span className="font-data-mono text-headline-sm text-on-surface block mt-1 font-bold">±0.4 km/h</span>
                    <span className="font-data-mono text-[10px] text-secondary font-semibold">Cruise target: 18 km/h</span>
                  </div>
                  <div className="bg-surface-container-low p-3 rounded-lg border border-surface-container/60">
                    <span className="font-label-sm text-[10px] text-on-surface-variant uppercase font-medium">RTK Fixed Accuracy</span>
                    <span className="font-data-mono text-headline-sm text-on-surface block mt-1 font-bold">1.8 cm</span>
                    <span className="font-data-mono text-[10px] text-secondary font-semibold">Base station locked</span>
                  </div>
                </div>

                <div className="p-3 rounded-lg bg-surface-container-low border border-surface-container">
                  <span className="font-label-sm text-label-sm font-bold text-on-surface block mb-1">EPA Chemigation Verification</span>
                  <p className="font-body-sm text-[12px] text-on-surface-variant leading-relaxed">
                    Application verified by licensed applicator certification #AGR-99214. No buffer zone encroachments or water table drift alerts logged during the 24-minute duration.
                  </p>
                </div>
              </div>
            </div>

            <div className="pt-space-md border-t border-surface-container flex items-center gap-space-sm">
              <button
                onClick={() => {
                  downloadJsonFile(`Telemetry_${activeDrawerLog.id}.json`, activeDrawerLog);
                  showToast(`Flight telemetry exported: Telemetry_${activeDrawerLog.id}.json`);
                }}
                className="flex-1 py-2 rounded-lg bg-primary-container text-on-primary font-label-md text-label-md shadow hover:bg-primary transition-colors font-bold"
              >
                Download Raw Telemetry (JSON)
              </button>
              <button
                onClick={() => setActiveDrawerLog(null)}
                className="px-4 py-2 rounded-lg bg-surface-container hover:bg-surface-container-high text-on-surface font-label-md text-label-md transition-colors font-semibold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Manual Entry Modal Dialog */}
      {isManualModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-inverse-surface/60 backdrop-blur-sm"
          onClick={() => setIsManualModalOpen(false)}
        >
          <div
            className="w-full max-w-xl bg-surface-container-lowest rounded-2xl shadow-2xl p-space-lg flex flex-col justify-between border border-surface-container"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <div className="flex items-center justify-between pb-space-sm border-b border-surface-container">
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-primary text-[22px]">edit_note</span>
                  <h3 className="font-headline-sm text-headline-sm text-primary font-bold">Log Manual Chemical Application</h3>
                </div>
                <button
                  className="w-8 h-8 rounded-lg hover:bg-surface-container flex items-center justify-center text-on-surface-variant"
                  onClick={() => setIsManualModalOpen(false)}
                >
                  <span className="material-symbols-outlined text-[18px]">close</span>
                </button>
              </div>

              <form className="space-y-3 mt-space-md" onSubmit={handleManualSubmit}>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-label-sm text-[11px] text-on-surface-variant block mb-1 font-semibold">Target Sector & Parcel</label>
                    <input
                      name="sector"
                      className="w-full px-3 py-2 rounded-lg bg-surface-container-low font-body-sm text-on-surface outline-none border border-surface-container"
                      placeholder="e.g. Sector B-4 (Valley Greens)"
                      defaultValue="Sector B-4 (Valley Greens)"
                      required
                      type="text"
                    />
                  </div>
                  <div>
                    <label className="font-label-sm text-[11px] text-on-surface-variant block mb-1 font-semibold">Application Hardware</label>
                    <select
                      name="hardware"
                      className="w-full px-3 py-2 rounded-lg bg-surface-container-low font-body-sm text-on-surface outline-none border border-surface-container cursor-pointer"
                    >
                      <option>Autonomous Drone Assist (DJI Agras T40)</option>
                      <option>Tractor Mounted Boom Rig</option>
                      <option>Manual Solo Backpack Sprayer</option>
                      <option>Canopy Chemigation Drip</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-label-sm text-[11px] text-on-surface-variant block mb-1 font-semibold">Chemical Formulation</label>
                    <input
                      name="chemical"
                      className="w-full px-3 py-2 rounded-lg bg-surface-container-low font-body-sm text-on-surface outline-none border border-surface-container"
                      placeholder="e.g. Chlorothalonil 720 SC"
                      defaultValue="Chlorothalonil 720 SC"
                      required
                      type="text"
                    />
                  </div>
                  <div>
                    <label className="font-label-sm text-[11px] text-on-surface-variant block mb-1 font-semibold">Target Pathogen / Pest</label>
                    <input
                      name="pathogen"
                      className="w-full px-3 py-2 rounded-lg bg-surface-container-low font-body-sm text-on-surface outline-none border border-surface-container"
                      placeholder="e.g. Early Blight (Alternaria)"
                      defaultValue="Alternaria solani (Early Blight)"
                      required
                      type="text"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="font-label-sm text-[11px] text-on-surface-variant block mb-1 font-semibold">Carrier Rate (L/ha)</label>
                    <input
                      name="rate"
                      className="w-full px-3 py-2 rounded-lg bg-surface-container-low font-body-sm text-on-surface outline-none border border-surface-container"
                      placeholder="400"
                      defaultValue="2.0"
                      required
                      type="number"
                      step="0.1"
                    />
                  </div>
                  <div>
                    <label className="font-label-sm text-[11px] text-on-surface-variant block mb-1 font-semibold">REI Lockout (Hours)</label>
                    <input
                      name="rei"
                      className="w-full px-3 py-2 rounded-lg bg-surface-container-low font-body-sm text-on-surface outline-none border border-surface-container"
                      placeholder="12"
                      defaultValue="12"
                      required
                      type="number"
                    />
                  </div>
                  <div>
                    <label className="font-label-sm text-[11px] text-on-surface-variant block mb-1 font-semibold">Wind Speed (km/h)</label>
                    <input
                      className="w-full px-3 py-2 rounded-lg bg-surface-container-low font-body-sm text-on-surface outline-none border border-surface-container"
                      placeholder="4.2"
                      defaultValue="4.2"
                      required
                      type="number"
                      step="0.1"
                    />
                  </div>
                </div>

                <div>
                  <label className="font-label-sm text-[11px] text-on-surface-variant block mb-1 font-semibold">Agronomist Sign-Off & Notes</label>
                  <textarea
                    className="w-full px-3 py-2 rounded-lg bg-surface-container-low font-body-sm text-on-surface outline-none resize-none h-16 border border-surface-container"
                    placeholder="Spot application targeting localized fungal lesion cluster identified via drone scan..."
                    defaultValue="Precision application targeting localized Alternaria lesion cluster identified via drone scan."
                  ></textarea>
                </div>

                <div className="pt-2 flex items-center justify-end gap-2">
                  <button
                    className="px-4 py-2 rounded-lg bg-surface-container hover:bg-surface-container-high text-on-surface font-label-md"
                    onClick={() => setIsManualModalOpen(false)}
                    type="button"
                  >
                    Cancel
                  </button>
                  <button
                    className="px-5 py-2 rounded-lg bg-primary-container hover:bg-primary text-on-primary font-label-md font-bold shadow-md transition-colors"
                    type="submit"
                  >
                    Verify & Commit Log
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
