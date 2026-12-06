import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  calculatePolygonAreaSqMeters,
  convertSqMetersToUnits,
  fetchLatestSentinelScene,
  fetchSprayWeather,
  searchFarmLocation,
} from '../utils/satelliteApi';

// Default center: Punjab agricultural belt (Sahiwal/Okara, Pakistan)
const DEFAULT_CENTER = { lat: 30.6682, lng: 73.1114 };

export default function SatelliteFieldModal({ isOpen, onClose, onApplyArea }) {
  const mapContainerRef = useRef(null);
  const mapRef = useRef(null);
  const polygonLayerRef = useRef(null);
  const markersLayerRef = useRef(null);

  const [points, setPoints] = useState([]);
  const [tileLayerMode, setTileLayerMode] = useState('esri'); // 'esri' | 'sentinel'
  const [searchQuery, setSearchQuery] = useState('Sahiwal, Punjab, Pakistan');
  const [searching, setSearching] = useState(false);
  const [centerCoords, setCenterCoords] = useState(DEFAULT_CENTER);
  const [sentinelInfo, setSentinelInfo] = useState(null);
  const [weatherInfo, setWeatherInfo] = useState(null);
  const [satLoading, setSatLoading] = useState(false);
  const [satError, setSatError] = useState(null);

  const areaSqM = calculatePolygonAreaSqMeters(points);
  const units = convertSqMetersToUnits(areaSqM);

  // Initialize Leaflet map when modal opens
  useEffect(() => {
    if (!isOpen || !mapContainerRef.current) return;
    if (mapRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [centerCoords.lat, centerCoords.lng],
      zoom: 16,
      maxZoom: 19,
    });

    const esriLayer = L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      { attribution: 'Esri World Imagery', maxZoom: 19 }
    );
    const sentinelLayer = L.tileLayer(
      'https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2021_3857/default/g/{z}/{y}/{x}.jpg',
      { attribution: 'EOX Sentinel-2 Cloudless', maxZoom: 16 }
    );

    esriLayer.addTo(map);
    map._esriLayer = esriLayer;
    map._sentinelLayer = sentinelLayer;

    const polyGroup = L.layerGroup().addTo(map);
    const markerGroup = L.layerGroup().addTo(map);
    polygonLayerRef.current = polyGroup;
    markersLayerRef.current = markerGroup;

    map.on('click', (e) => {
      setPoints((prev) => [...prev, { lat: e.latlng.lat, lng: e.latlng.lng }]);
    });

    mapRef.current = map;
    setTimeout(() => map.invalidateSize(), 150);

    return () => {
      map.remove();
      mapRef.current = null;
      polygonLayerRef.current = null;
      markersLayerRef.current = null;
    };
  }, [isOpen]);

  // Switch satellite tile layer
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (tileLayerMode === 'esri') {
      if (map.hasLayer(map._sentinelLayer)) map.removeLayer(map._sentinelLayer);
      if (!map.hasLayer(map._esriLayer)) map.addLayer(map._esriLayer);
    } else {
      if (map.hasLayer(map._esriLayer)) map.removeLayer(map._esriLayer);
      if (!map.hasLayer(map._sentinelLayer)) map.addLayer(map._sentinelLayer);
      if (map.getZoom() > 16) map.setZoom(15);
    }
  }, [tileLayerMode]);

  // Redraw polygon & vertices whenever points change
  useEffect(() => {
    const polyGroup = polygonLayerRef.current;
    const markerGroup = markersLayerRef.current;
    if (!polyGroup || !markerGroup) return;

    polyGroup.clearLayers();
    markerGroup.clearLayers();

    points.forEach((pt, idx) => {
      L.circleMarker([pt.lat, pt.lng], {
        radius: 6,
        color: '#ffffff',
        weight: 2,
        fillColor: idx === 0 ? '#f59e0b' : '#10b981',
        fillOpacity: 1,
      }).addTo(markerGroup);
    });

    if (points.length >= 2) {
      L.polyline(
        points.map((p) => [p.lat, p.lng]),
        { color: '#34d399', weight: 2, dashArray: '5, 5' }
      ).addTo(polyGroup);
    }
    if (points.length >= 3) {
      L.polygon(
        points.map((p) => [p.lat, p.lng]),
        { color: '#10b981', weight: 2.5, fillColor: '#10b981', fillOpacity: 0.25 }
      ).addTo(polyGroup);
    }
  }, [points]);

  if (!isOpen) return null;

  const getActiveCoords = () => {
    if (points.length > 0) {
      const avgLat = points.reduce((s, p) => s + p.lat, 0) / points.length;
      const avgLng = points.reduce((s, p) => s + p.lng, 0) / points.length;
      return { lat: avgLat, lng: avgLng };
    }
    if (mapRef.current) {
      const c = mapRef.current.getCenter();
      return { lat: c.lat, lng: c.lng };
    }
    return centerCoords;
  };

  const handleSearch = async (e) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setSearching(true);
    setSatError(null);
    try {
      const results = await searchFarmLocation(searchQuery);
      if (results.length > 0) {
        const first = results[0];
        setCenterCoords({ lat: first.lat, lng: first.lng });
        mapRef.current?.setView([first.lat, first.lng], 16);
      } else {
        setSatError('Location not found. Try city or tehsil name (e.g., Multan, Pakistan).');
      }
    } catch (err) {
      setSatError(err?.message || 'Search failed.');
    } finally {
      setSearching(false);
    }
  };

  const handleUseMyGps = () => {
    if (!navigator.geolocation) {
      setSatError('Browser GPS is not available.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setCenterCoords(coords);
        mapRef.current?.setView([coords.lat, coords.lng], 17);
      },
      () => setSatError('Location permission denied. Search your village/city name instead.')
    );
  };

  const handleFetchSentinelAndWeather = async () => {
    const coords = getActiveCoords();
    setSatLoading(true);
    setSatError(null);
    try {
      const [scene, weather] = await Promise.all([
        fetchLatestSentinelScene(coords.lat, coords.lng),
        fetchSprayWeather(coords.lat, coords.lng),
      ]);
      setSentinelInfo(scene);
      setWeatherInfo(weather);
    } catch (err) {
      setSatError(err?.message || 'Failed to fetch Sentinel-2 / Weather data.');
    } finally {
      setSatLoading(false);
    }
  };

  const handleApply = () => {
    if (units.acres <= 0) return;
    const coords = getActiveCoords();
    onApplyArea({
      acres: Math.max(0.1, units.acres),
      hectares: units.hectares,
      kanals: units.kanals,
      gps: `${coords.lat.toFixed(4)}° N, ${coords.lng.toFixed(4)}° E`,
      sentinelInfo,
      weatherInfo,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[80] bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5">
      <div className="bg-[#111c18] rounded-2xl border border-emerald-500/30 shadow-2xl w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden text-emerald-50">
        {/* Header */}
        <div className="px-5 py-3.5 bg-[#0b1411] border-b border-emerald-500/25 flex items-center justify-between gap-3">
          <div>
            <div className="font-data-mono text-[10px] uppercase tracking-wider text-emerald-400 font-bold">
              Free Satellite &amp; Sentinel-2 L2A Area Measurement
            </div>
            <h3 className="font-headline-sm font-bold text-white">
              🛰️ Measure Farm Area on Satellite Map (ایکڑ / کنال پیمائش)
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center text-white"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        {/* Controls Bar */}
        <div className="p-3.5 bg-[#0d1613] border-b border-emerald-500/20 flex flex-wrap items-center gap-2">
          <form onSubmit={handleSearch} className="flex-1 min-w-[220px] flex gap-1.5">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search village, tehsil, city (e.g., Okara, Pakistan)"
              className="flex-1 px-3 py-1.5 rounded-lg bg-[#111c18] border border-emerald-500/25 text-body-sm text-white placeholder:text-emerald-200/40 outline-none focus:border-emerald-400"
            />
            <button
              type="submit"
              disabled={searching}
              className="px-3 py-1.5 rounded-lg bg-emerald-500 text-slate-950 font-label-sm font-extrabold"
            >
              {searching ? '...' : 'Find'}
            </button>
          </form>

          <button
            type="button"
            onClick={handleUseMyGps}
            className="px-3 py-1.5 rounded-lg bg-[#111c18] border border-emerald-500/25 hover:border-emerald-400 text-emerald-200 font-label-sm font-bold flex items-center gap-1"
          >
            <span className="material-symbols-outlined text-[16px] text-emerald-400">my_location</span>
            <span>My GPS</span>
          </button>

          <div className="flex items-center bg-[#111c18] rounded-lg border border-emerald-500/25 p-0.5">
            <button
              type="button"
              onClick={() => setTileLayerMode('esri')}
              className={`px-2.5 py-1 rounded-md font-label-sm text-[11px] font-bold ${
                tileLayerMode === 'esri' ? 'bg-emerald-500 text-slate-950' : 'text-emerald-100/70'
              }`}
            >
              HD Satellite
            </button>
            <button
              type="button"
              onClick={() => setTileLayerMode('sentinel')}
              className={`px-2.5 py-1 rounded-md font-label-sm text-[11px] font-bold ${
                tileLayerMode === 'sentinel' ? 'bg-emerald-500 text-slate-950' : 'text-emerald-100/70'
              }`}
            >
              Sentinel-2
            </button>
          </div>

          <button
            type="button"
            onClick={() => setPoints((prev) => prev.slice(0, -1))}
            disabled={points.length === 0}
            className="px-2.5 py-1.5 rounded-lg bg-[#111c18] border border-emerald-500/25 disabled:opacity-40 font-label-sm font-bold text-emerald-200"
          >
            Undo
          </button>
          <button
            type="button"
            onClick={() => setPoints([])}
            disabled={points.length === 0}
            className="px-2.5 py-1.5 rounded-lg bg-[#111c18] border border-rose-500/30 disabled:opacity-40 font-label-sm font-bold text-rose-300"
          >
            Clear
          </button>
        </div>

        {/* Map + Side Telemetry */}
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-[360px] overflow-y-auto">
          <div className="lg:col-span-8 relative min-h-[320px]">
            <div ref={mapContainerRef} className="w-full h-full min-h-[320px]" />
            <div className="absolute bottom-3 left-3 z-[400] bg-black/80 border border-emerald-500/30 text-emerald-100 px-3 py-1.5 rounded-lg text-[11px] font-medium pointer-events-none">
              Tap/click corners of your field on the map ({points.length} points marked)
            </div>
          </div>

          <div className="lg:col-span-4 p-4 bg-[#0d1613] border-t lg:border-t-0 lg:border-l border-emerald-500/20 flex flex-col justify-between gap-3">
            <div className="space-y-3">
              <div className="rounded-xl bg-[#111c18] border border-emerald-500/25 p-3 space-y-2">
                <div className="font-label-sm text-[11px] font-bold text-emerald-400 uppercase">
                  Measured Polygon Area
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="p-2 rounded-lg bg-emerald-500/10 border border-emerald-500/30">
                    <div className="text-[10px] font-bold text-emerald-300">ACRES (ایکڑ)</div>
                    <div className="font-data-mono text-lg font-extrabold text-white">
                      {units.acres}
                    </div>
                  </div>
                  <div className="p-2 rounded-lg bg-sky-500/10 border border-sky-500/30">
                    <div className="text-[10px] font-bold text-sky-300">KANALS (کنال)</div>
                    <div className="font-data-mono text-lg font-extrabold text-white">
                      {units.kanals}
                    </div>
                  </div>
                  <div className="p-2 rounded-lg bg-[#090f0d] border border-emerald-500/20">
                    <div className="text-[10px] font-bold text-emerald-200/60">HECTARES</div>
                    <div className="font-data-mono text-sm font-bold text-emerald-100">{units.hectares} ha</div>
                  </div>
                  <div className="p-2 rounded-lg bg-[#090f0d] border border-emerald-500/20">
                    <div className="text-[10px] font-bold text-emerald-200/60">SQ. METERS</div>
                    <div className="font-data-mono text-sm font-bold text-emerald-100">
                      {units.sqMeters.toLocaleString()} m²
                    </div>
                  </div>
                </div>
              </div>

              <button
                type="button"
                disabled={satLoading}
                onClick={handleFetchSentinelAndWeather}
                className="w-full py-2 px-3 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/40 text-sky-200 font-label-sm font-bold flex items-center justify-center gap-1.5"
              >
                <span className="material-symbols-outlined text-[17px] text-sky-400">satellite_alt</span>
                <span>{satLoading ? 'Querying Sentinel-2 & Weather...' : 'Fetch Sentinel-2 & Spray Weather'}</span>
              </button>

              {satError && (
                <div className="p-2.5 rounded-lg bg-amber-500/15 border border-amber-400/40 text-[12px] text-amber-200">
                  {satError}
                </div>
              )}

              {sentinelInfo && (
                <div className="rounded-xl bg-[#111c18] border border-emerald-500/25 p-3 space-y-1.5 text-[12px]">
                  <div className="font-bold text-white flex items-center justify-between">
                    <span>🛰️ Sentinel-2 L2A Scene</span>
                    <span className="font-data-mono text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300">
                      {sentinelInfo.datetime}
                    </span>
                  </div>
                  <div className="text-emerald-100/65 font-data-mono text-[11px] truncate" title={sentinelInfo.id}>
                    ID: {sentinelInfo.id}
                  </div>
                  <div className="flex justify-between text-[11px] text-emerald-100/80">
                    <span>Cloud Cover: <strong className="text-white">{sentinelInfo.cloudCover ?? '—'}%</strong></span>
                    <span>Tile: <strong className="text-white">{sentinelInfo.mgrsTile}</strong></span>
                  </div>
                  {sentinelInfo.thumbnailUrl && (
                    <img
                      src={sentinelInfo.thumbnailUrl}
                      alt="Sentinel-2 preview"
                      className="w-full h-24 object-cover rounded-lg border border-emerald-500/20 mt-1"
                    />
                  )}
                </div>
              )}

              {weatherInfo && (
                <div
                  className={`rounded-xl border p-3 text-[12px] space-y-1 ${
                    weatherInfo.spraySafe
                      ? 'bg-emerald-500/10 border-emerald-400/40 text-emerald-200'
                      : 'bg-amber-500/10 border-amber-400/40 text-amber-200'
                  }`}
                >
                  <div className="font-bold flex items-center justify-between">
                    <span>{weatherInfo.spraySafe ? '✅ Safe to Spray Now' : '⚠️ Spray Caution'}</span>
                    <span className="font-data-mono text-[11px]">
                      {weatherInfo.temperatureC}°C • {weatherInfo.windKmh} km/h
                    </span>
                  </div>
                  <div>{weatherInfo.sprayNote}</div>
                  <div className="font-urdu text-xs font-semibold" dir="rtl" lang="ur">
                    {weatherInfo.sprayNoteUr}
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              disabled={points.length < 3}
              onClick={handleApply}
              className="w-full py-2.5 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 font-label-md font-extrabold shadow-[0_0_18px_rgba(16,185,129,0.25)]"
            >
              {points.length < 3
                ? `Mark ${3 - points.length} more corner${3 - points.length > 1 ? 's' : ''} on map`
                : `Apply ${units.acres} Acres to Calculator`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
