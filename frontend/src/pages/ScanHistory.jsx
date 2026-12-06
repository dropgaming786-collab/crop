import React, { useEffect, useState } from 'react';
import { downloadCsvFile, downloadJsonFile } from '../utils/exportHelpers';
import { fetchCloudScans, getStoredScans } from '../utils/edgeInference';

export default function ScanHistory({ searchQuery, showToast, cloudServices, onOpenScanner }) {
  const [scans, setScans] = useState(() => getStoredScans());
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'infected' | 'healthy'
  const [cloudSynced, setCloudSynced] = useState(cloudServices?.neon_postgres === 'connected');

  const loadScans = async () => {
    const result = await fetchCloudScans();
    setScans(result.scans);
    setCloudSynced(result.cloudConnected);
  };

  useEffect(() => {
    let active = true;
    fetchCloudScans().then((result) => {
      if (active) {
        setScans(result.scans);
        setCloudSynced(result.cloudConnected);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const filteredScans = scans.filter((scan) => {
    const q = (searchQuery || '').toLowerCase();
    const matchesQuery =
      !q ||
      String(scan.id || '').toLowerCase().includes(q) ||
      String(scan.crop || '').toLowerCase().includes(q) ||
      String(scan.disease || '').toLowerCase().includes(q) ||
      String(scan.sector || '').toLowerCase().includes(q);

    const isHealthy = String(scan.disease || '').toLowerCase().includes('healthy');
    const matchesStatus =
      statusFilter === 'all' ||
      (statusFilter === 'healthy' && isHealthy) ||
      (statusFilter === 'infected' && !isHealthy);

    return matchesQuery && matchesStatus;
  });

  const handleExportCsv = () => {
    if (!filteredScans.length) return;
    downloadCsvFile('AgriVision_Scan_History.csv', filteredScans);
    showToast(`Exported ${filteredScans.length} scan records to CSV.`);
  };

  const handleExportJson = () => {
    if (!filteredScans.length) return;
    downloadJsonFile('AgriVision_Scan_History.json', filteredScans);
    showToast(`Exported ${filteredScans.length} scan records to JSON.`);
  };

  return (
    <div className="py-5 flex flex-col gap-4 pb-12">
      {/* Header Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-emerald-500/20">
        <div>
          <span className="font-data-mono text-[11px] text-emerald-400 font-bold uppercase tracking-wider">
            {cloudSynced
              ? 'Neon Postgres Cloud Sync + Browser Storage'
              : 'Offline Local Log • Browser Storage + Seeded DB'}
          </span>
          <h1 className="font-headline-lg text-white font-bold mt-0.5">Diagnostic Scan History</h1>
          <p className="font-body-md text-emerald-100/70">
            Every uploaded or camera-captured leaf specimen is logged with severity, confidence, and sector telemetry.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              loadScans();
              showToast('Scan history refreshed.');
            }}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#111c18] hover:bg-[#162520] text-emerald-100 font-label-md border border-emerald-500/25 font-semibold transition-colors"
          >
            <span className="material-symbols-outlined text-[18px] text-emerald-400">refresh</span>
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={!filteredScans.length}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#111c18] hover:bg-[#162520] text-emerald-100 font-label-md border border-emerald-500/25 font-semibold transition-colors disabled:opacity-40"
          >
            <span className="material-symbols-outlined text-[18px] text-sky-400">table_view</span>
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={handleExportJson}
            disabled={!filteredScans.length}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500 text-slate-950 hover:bg-emerald-400 font-label-md font-extrabold transition-colors disabled:opacity-40"
          >
            <span className="material-symbols-outlined text-[18px]">download</span>
            <span>Export JSON</span>
          </button>
        </div>
      </div>

      {/* Filter Pills */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 bg-[#111c18] p-1 rounded-xl border border-emerald-500/20">
          {[
            { id: 'all', label: `All Records (${scans.length})` },
            { id: 'infected', label: 'Infected' },
            { id: 'healthy', label: 'Healthy' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3 py-1.5 rounded-lg font-label-md text-[12px] transition-all ${
                statusFilter === tab.id
                  ? 'bg-emerald-500 text-slate-950 font-bold'
                  : 'text-emerald-100/70 hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={onOpenScanner}
          className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/40 text-emerald-200 font-label-md text-[12px] font-bold transition-colors"
        >
          <span className="material-symbols-outlined text-[18px]">add_a_photo</span>
          <span>New Leaf Scan</span>
        </button>
      </div>

      {/* Data Table */}
      <div className="bg-[#111c18] rounded-2xl border border-emerald-500/25 shadow-xl overflow-hidden">
        {filteredScans.length === 0 ? (
          <div className="p-12 text-center text-emerald-100/60 font-body-md">
            No matching scan records found. Try clearing your filter or scanning a new leaf specimen.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#0d1613] border-b border-emerald-500/20 font-label-sm text-emerald-300/80 uppercase tracking-wider">
                  <th className="py-3 px-4">Specimen ID</th>
                  <th className="py-3 px-4">Timestamp</th>
                  <th className="py-3 px-4">Crop &amp; Disease</th>
                  <th className="py-3 px-4">Confidence</th>
                  <th className="py-3 px-4">Disease Rate &amp; Stage</th>
                  <th className="py-3 px-4">Auto-Detected Sector</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-emerald-500/10 font-body-sm">
                {filteredScans.map((scan) => {
                  const isHealthy = String(scan.disease || '').toLowerCase().includes('healthy');
                  const confPct =
                    scan.confidence <= 1
                      ? `${(Number(scan.confidence) * 100).toFixed(1)}%`
                      : `${Number(scan.confidence).toFixed(1)}%`;

                  return (
                    <tr key={scan.id} className="hover:bg-white/[0.03] transition-colors">
                      <td className="py-3.5 px-4 font-data-mono font-bold text-emerald-300">{scan.id}</td>
                      <td className="py-3.5 px-4 font-data-mono text-[12px] text-emerald-100/60">
                        {scan.timestamp}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2">
                          <span
                            className={`w-2.5 h-2.5 rounded-full ${
                              isHealthy ? 'bg-emerald-400' : 'bg-rose-400'
                            }`}
                          />
                          <div>
                            <div className="font-bold text-white">
                              {scan.crop} — {scan.disease}
                            </div>
                            {scan.scientific_name && (
                              <div className="text-[11px] text-emerald-100/55 italic">
                                {scan.scientific_name}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-data-mono font-bold text-emerald-200">{confPct}</td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                            isHealthy
                              ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                              : 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                          }`}
                        >
                          {scan.compromised_area_pct != null ? `${scan.compromised_area_pct}% • ` : ''}
                          {scan.severity_stage}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-[12px] text-emerald-100/75 font-medium">
                        {scan.sector}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
