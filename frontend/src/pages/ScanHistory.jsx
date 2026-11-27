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
    <div className="py-space-md flex flex-col gap-space-md pb-space-xl">
      {/* Header Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-space-md pb-space-md border-b border-surface-container">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="font-data-mono text-label-sm text-secondary font-bold uppercase tracking-wider">
              {cloudSynced
                ? 'Neon Postgres Cloud Sync + Browser Storage'
                : 'Offline Local Log • Browser Storage + Seeded DB'}
            </span>
          </div>
          <h1 className="font-headline-lg text-primary font-bold">Diagnostic Scan History</h1>
          <p className="font-body-md text-on-surface-variant">
            Every uploaded or camera-captured leaf specimen is saved automatically in your local diagnostic log.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => {
              loadScans();
              showToast('Scan history refreshed.');
            }}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-surface-container-lowest hover:bg-surface-container text-on-surface font-label-md border border-surface-container font-semibold transition-colors"
          >
            <span className="material-symbols-outlined text-[18px] text-secondary">refresh</span>
            <span>Refresh</span>
          </button>
          <button
            onClick={handleExportCsv}
            disabled={!filteredScans.length}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-surface-container-lowest hover:bg-surface-container text-on-surface font-label-md border border-surface-container font-semibold transition-colors disabled:opacity-40"
          >
            <span className="material-symbols-outlined text-[18px] text-primary">table_view</span>
            <span>Export CSV</span>
          </button>
          <button
            onClick={handleExportJson}
            disabled={!filteredScans.length}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-primary text-on-primary hover:bg-primary-container font-label-md font-bold transition-colors disabled:opacity-40"
          >
            <span className="material-symbols-outlined text-[18px]">download</span>
            <span>Export JSON</span>
          </button>
        </div>
      </div>

      {/* Filter Pills */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 bg-surface-container-low p-1 rounded-lg border border-surface-container/60">
          {[
            { id: 'all', label: `All Records (${scans.length})` },
            { id: 'infected', label: 'Infected' },
            { id: 'healthy', label: 'Healthy' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3 py-1.5 rounded-md font-label-md text-label-sm transition-all ${
                statusFilter === tab.id
                  ? 'bg-surface-container-lowest text-primary font-bold shadow-xs'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <button
          onClick={onOpenScanner}
          className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-secondary text-on-secondary hover:bg-secondary/90 font-label-md text-label-sm font-bold transition-colors"
        >
          <span className="material-symbols-outlined text-[18px]">add_a_photo</span>
          <span>New Leaf Scan</span>
        </button>
      </div>

      {/* Data Table */}
      <div className="bg-surface-container-lowest rounded-2xl border border-surface-container shadow-sm overflow-hidden">
        {filteredScans.length === 0 ? (
          <div className="p-12 text-center text-on-surface-variant font-body-md">
            No matching scan records found. Try clearing your filter or scanning a new leaf specimen.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-surface-container-low/80 border-b border-surface-container font-label-sm text-on-surface-variant uppercase tracking-wider">
                  <th className="py-3 px-4">Specimen ID</th>
                  <th className="py-3 px-4">Timestamp</th>
                  <th className="py-3 px-4">Crop & Disease</th>
                  <th className="py-3 px-4">Confidence</th>
                  <th className="py-3 px-4">Severity Stage</th>
                  <th className="py-3 px-4">Auto-Detected Sector</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-container font-body-sm">
                {filteredScans.map((scan) => {
                  const isHealthy = String(scan.disease || '').toLowerCase().includes('healthy');
                  const confPct =
                    scan.confidence <= 1
                      ? `${(Number(scan.confidence) * 100).toFixed(1)}%`
                      : `${Number(scan.confidence).toFixed(1)}%`;

                  return (
                    <tr key={scan.id} className="hover:bg-surface-container-low/40 transition-colors">
                      <td className="py-3.5 px-4 font-data-mono font-bold text-primary">{scan.id}</td>
                      <td className="py-3.5 px-4 font-data-mono text-[12px] text-on-surface-variant">
                        {scan.timestamp}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2">
                          <span className={`w-2.5 h-2.5 rounded-full ${isHealthy ? 'bg-secondary' : 'bg-error'}`}></span>
                          <div>
                            <div className="font-bold text-on-surface">
                              {scan.crop} — {scan.disease}
                            </div>
                            {scan.scientific_name && (
                              <div className="text-[11px] text-on-surface-variant italic">{scan.scientific_name}</div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-data-mono font-bold text-primary">{confPct}</td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                            isHealthy
                              ? 'bg-secondary-container/70 text-on-secondary-fixed-variant'
                              : 'bg-error-container text-on-error-container'
                          }`}
                        >
                          {scan.severity_stage}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-[12px] text-on-surface-variant font-medium">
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
