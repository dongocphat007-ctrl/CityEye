import { useMemo, useState, type MouseEvent } from 'react';
import L from 'leaflet';
import {
  Circle,
  CircleMarker,
  MapContainer,
  Marker,
  Popup,
  TileLayer,
  useMapEvents,
} from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import type { Report, ReportStatus } from '../types';

const STATUS_MARKER_COLOR: Record<ReportStatus, string> = {
  MOI_GUI: '#2563eb',
  DA_TIEP_NHAN: '#0284c7',
  DANG_XU_LY: '#d97706',
  HOAN_THANH: '#10b981',
  DA_DONG: '#64748b',
  MO_LAI: '#dc2626',
};

const STATUS_LABEL_SHORT: Record<ReportStatus, string> = {
  MOI_GUI: 'Mới gửi',
  DA_TIEP_NHAN: 'Đã tiếp nhận',
  DANG_XU_LY: 'Đang xử lý',
  HOAN_THANH: 'Hoàn thành',
  DA_DONG: 'Đã đóng',
  MO_LAI: 'Mở lại',
};

function getCategoryGlyph(code: string): string {
  switch (code) {
    case 'ELECTRIC_WATER':
      return '⚡';
    case 'SANITATION':
      return '♻';
    case 'TRAFFIC':
      return '🚧';
    case 'PUBLIC_ORDER':
      return '🛡';
    default:
      return '📍';
  }
}

function createReportDivIcon(report: Report): L.DivIcon {
  const bg = STATUS_MARKER_COLOR[report.status] ?? report.categoryColor ?? '#0d9488';
  const border = report.isOverdue ? '3px solid #dc2626' : '2px solid #ffffff';
  const glyph = getCategoryGlyph(report.categoryCode);
  return L.divIcon({
    className: 'cityeye-marker-icon',
    html: `<div style="width:30px;height:30px;border-radius:999px;background:${bg};border:${border};box-shadow:0 2px 6px rgba(15,23,42,0.35);display:flex;align-items:center;justify-content:center;font-size:14px;color:#fff;line-height:1;">${glyph}</div>`,
    iconSize: [30, 30],
    iconAnchor: [15, 15],
    popupAnchor: [0, -14],
  });
}

function createClusterDivIcon(count: number, hasOverdue: boolean): L.DivIcon {
  const bg = hasOverdue ? '#dc2626' : '#0f766e';
  return L.divIcon({
    className: 'cityeye-cluster-icon',
    html: `<div style="width:36px;height:36px;border-radius:999px;background:${bg};border:3px solid #ffffff;box-shadow:0 3px 8px rgba(15,23,42,0.4);display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:700;color:#fff;">${count}</div>`,
    iconSize: [36, 36],
    iconAnchor: [18, 18],
    popupAnchor: [0, -16],
  });
}

interface ReportCluster {
  id: string;
  lat: number;
  lng: number;
  reports: Report[];
}

function clusterReports(reports: Report[], zoom: number, enabled: boolean): ReportCluster[] {
  if (!enabled || zoom >= 17 || reports.length <= 1) {
    return reports.map((r) => ({
      id: `single-${r.id}`,
      lat: r.latitude,
      lng: r.longitude,
      reports: [r],
    }));
  }
  const threshold = zoom <= 13 ? 0.006 : zoom === 14 ? 0.0035 : zoom === 15 ? 0.0018 : 0.0009;
  const clusters: ReportCluster[] = [];
  for (const r of reports) {
    const existing = clusters.find(
      (c) => Math.hypot(c.lat - r.latitude, c.lng - r.longitude) <= threshold,
    );
    if (existing) {
      const n = existing.reports.length;
      existing.lat = (existing.lat * n + r.latitude) / (n + 1);
      existing.lng = (existing.lng * n + r.longitude) / (n + 1);
      existing.reports.push(r);
    } else {
      clusters.push({
        id: `cluster-${r.id}`,
        lat: r.latitude,
        lng: r.longitude,
        reports: [r],
      });
    }
  }
  return clusters;
}

const MIN_LAT = 10.772;
const MAX_LAT = 10.783;
const MIN_LNG = 106.695;
const MAX_LNG = 106.708;

function project(lat: number, lng: number): { x: number; y: number } {
  const x = ((lng - MIN_LNG) / (MAX_LNG - MIN_LNG)) * 800;
  const y = ((MAX_LAT - lat) / (MAX_LAT - MIN_LAT)) * 460;
  return {
    x: Math.max(20, Math.min(780, x)),
    y: Math.max(20, Math.min(440, y)),
  };
}

function unproject(xPct: number, yPct: number): { lat: number; lng: number } {
  const lng = MIN_LNG + xPct * (MAX_LNG - MIN_LNG);
  const lat = MAX_LAT - yPct * (MAX_LAT - MIN_LAT);
  return {
    lat: Number(lat.toFixed(6)),
    lng: Number(lng.toFixed(6)),
  };
}

const STREETS = [
  { name: 'Lê Lợi', x1: 90, y1: 145, x2: 610, y2: 145 },
  { name: 'Lý Tự Trọng', x1: 60, y1: 110, x2: 650, y2: 110 },
  { name: 'Hai Bà Trưng', x1: 420, y1: 30, x2: 560, y2: 420 },
  { name: 'Đồng Khởi', x1: 480, y1: 50, x2: 520, y2: 410 },
  { name: 'Nguyễn Huệ', x1: 540, y1: 90, x2: 590, y2: 430 },
  { name: 'Pasteur', x1: 320, y1: 40, x2: 360, y2: 410 },
  { name: 'Tôn Đức Thắng', x1: 650, y1: 40, x2: 710, y2: 430 },
  { name: 'Hàm Nghi', x1: 180, y1: 310, x2: 680, y2: 310 },
];

const QUARTERS = [
  { name: 'Khu phố 1', lat: 10.7795, lng: 106.7022, color: '#0d9488' },
  { name: 'Khu phố 2', lat: 10.7752, lng: 106.7045, color: '#0284c7' },
  { name: 'Khu phố 3', lat: 10.7738, lng: 106.6982, color: '#d97706' },
  { name: 'Khu phố 4', lat: 10.7808, lng: 106.6975, color: '#7c3aed' },
];

function LeafletMapEvents({
  pickerMode,
  onPickLocation,
  onZoomChange,
}: {
  pickerMode: boolean;
  onPickLocation?: (lat: number, lng: number) => void;
  onZoomChange: (zoom: number) => void;
}) {
  useMapEvents({
    click(e) {
      if (pickerMode && onPickLocation) {
        onPickLocation(
          Number(e.latlng.lat.toFixed(6)),
          Number(e.latlng.lng.toFixed(6)),
        );
      }
    },
    zoomend(e) {
      onZoomChange(e.target.getZoom());
    },
  });
  return null;
}

export function MapView({
  reports = [],
  onSelectReport,
  showHeatmap = false,
  pickerMode = false,
  pickedLat,
  pickedLng,
  onPickLocation,
  height = 420,
}: {
  reports?: Report[];
  onSelectReport?: (report: Report) => void;
  showHeatmap?: boolean;
  pickerMode?: boolean;
  pickedLat?: number;
  pickedLng?: number;
  onPickLocation?: (lat: number, lng: number) => void;
  height?: number;
}) {
  const [mapMode, setMapMode] = useState<'leaflet' | 'svg'>('leaflet');
  const [zoom, setZoom] = useState(15);
  const [enableCluster, setEnableCluster] = useState(true);

  const centerLat = pickedLat ?? 10.7775;
  const centerLng = pickedLng ?? 106.7015;

  const clusters = useMemo(
    () => clusterReports(reports, zoom, enableCluster),
    [reports, zoom, enableCluster],
  );

  const handleSvgClick = (e: MouseEvent<SVGSVGElement>) => {
    if (!pickerMode || !onPickLocation) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const xPct = (e.clientX - rect.left) / rect.width;
    const yPct = (e.clientY - rect.top) / rect.height;
    const { lat, lng } = unproject(xPct, yPct);
    onPickLocation(lat, lng);
  };

  const pickedPos =
    pickedLat != null && pickedLng != null ? project(pickedLat, pickedLng) : null;

  return (
    <div style={{ position: 'relative', width: '100%' }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 8,
          marginBottom: 8,
        }}
      >
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
          {!pickerMode && (
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, cursor: 'pointer', color: 'var(--text)' }}>
              <input
                type="checkbox"
                checked={enableCluster}
                onChange={(e) => setEnableCluster(e.target.checked)}
              />
              Gộp marker gần nhau
            </label>
          )}
          <span>⚡ Điện/Nước · ♻ Vệ sinh · 🚧 Giao thông · 🛡 Trật tự</span>
        </div>

        <div style={{ display: 'flex', gap: 6 }}>
          <button
            type="button"
            className={`btn btn-sm ${mapMode === 'leaflet' ? 'btn-primary' : ''}`}
            onClick={() => setMapMode('leaflet')}
          >
            Bản đồ Leaflet (OSM)
          </button>
          <button
            type="button"
            className={`btn btn-sm ${mapMode === 'svg' ? 'btn-primary' : ''}`}
            onClick={() => setMapMode('svg')}
          >
            Sơ đồ khu phố (Offline)
          </button>
        </div>
      </div>

      {mapMode === 'leaflet' ? (
        <>
          <div
            style={{
              height,
              width: '100%',
              borderRadius: 12,
              overflow: 'hidden',
              border: '1px solid #cbd5e1',
            }}
          >
            <MapContainer
              center={[centerLat, centerLng]}
              zoom={15}
              style={{ height: '100%', width: '100%' }}
            >
              <TileLayer
                attribution='&copy; OpenStreetMap contributors'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              <LeafletMapEvents
                pickerMode={pickerMode}
                onPickLocation={onPickLocation}
                onZoomChange={setZoom}
              />

              {showHeatmap &&
                reports.map((r) => (
                  <Circle
                    key={`lheat-${r.id}`}
                    center={[r.latitude, r.longitude]}
                    radius={90 + r.meTooCount * 30}
                    pathOptions={{
                      color: '#ef4444',
                      fillColor: '#ef4444',
                      fillOpacity: 0.28,
                      weight: 1,
                    }}
                  />
                ))}

              {clusters.map((cluster) => {
                if (cluster.reports.length === 1) {
                  const r = cluster.reports[0];
                  return (
                    <Marker
                      key={r.id}
                      position={[r.latitude, r.longitude]}
                      icon={createReportDivIcon(r)}
                    >
                      <Popup>
                        <div style={{ minWidth: 195 }}>
                          <strong>{r.code}</strong>: {r.title}
                          <div style={{ fontSize: '0.8rem', margin: '4px 0', color: '#475569' }}>
                            {getCategoryGlyph(r.categoryCode)} {r.categoryName} ·{' '}
                            <strong>{STATUS_LABEL_SHORT[r.status] ?? r.status}</strong>
                            {r.isOverdue ? ' · Quá hạn SLA' : ''}
                          </div>
                          {onSelectReport && (
                            <button
                              type="button"
                              className="btn btn-sm btn-primary"
                              onClick={() => onSelectReport(r)}
                            >
                              Xem chi tiết
                            </button>
                          )}
                        </div>
                      </Popup>
                    </Marker>
                  );
                }

                const hasOverdue = cluster.reports.some((r) => r.isOverdue);
                return (
                  <Marker
                    key={cluster.id}
                    position={[cluster.lat, cluster.lng]}
                    icon={createClusterDivIcon(cluster.reports.length, hasOverdue)}
                  >
                    <Popup>
                      <div style={{ minWidth: 220, maxHeight: 220, overflowY: 'auto' }}>
                        <div style={{ fontWeight: 700, marginBottom: 6 }}>
                          Cụm {cluster.reports.length} phản ánh gần nhau
                        </div>
                        <div style={{ display: 'grid', gap: 6 }}>
                          {cluster.reports.map((r) => (
                            <div
                              key={r.id}
                              style={{
                                borderTop: '1px solid #e2e8f0',
                                paddingTop: 6,
                                fontSize: '0.8rem',
                              }}
                            >
                              <div>
                                {getCategoryGlyph(r.categoryCode)} <strong>{r.code}</strong>: {r.title}
                              </div>
                              <div style={{ color: '#64748b', marginBottom: 4 }}>
                                {STATUS_LABEL_SHORT[r.status] ?? r.status}
                              </div>
                              {onSelectReport && (
                                <button
                                  type="button"
                                  className="btn btn-sm btn-primary"
                                  onClick={() => onSelectReport(r)}
                                >
                                  Mở chi tiết
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    </Popup>
                  </Marker>
                );
              })}

              {pickedLat != null && pickedLng != null && (
                <CircleMarker
                  center={[pickedLat, pickedLng]}
                  radius={10}
                  pathOptions={{
                    color: '#ffffff',
                    weight: 2.5,
                    fillColor: '#dc2626',
                    fillOpacity: 1,
                  }}
                />
              )}
            </MapContainer>
          </div>
          {!pickerMode && (
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: 10,
                marginTop: 8,
                fontSize: '0.76rem',
                color: 'var(--text-muted)',
              }}
            >
              {(Object.entries(STATUS_MARKER_COLOR) as [ReportStatus, string][]).map(
                ([st, color]) => (
                  <span key={st} style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    <span
                      style={{
                        width: 10,
                        height: 10,
                        borderRadius: 999,
                        background: color,
                        display: 'inline-block',
                      }}
                    />
                    {STATUS_LABEL_SHORT[st]}
                  </span>
                ),
              )}
            </div>
          )}
        </>
      ) : (
        <svg
          viewBox="0 0 800 460"
          onClick={handleSvgClick}
          style={{
            width: '100%',
            height,
            background: 'linear-gradient(135deg, #f8fafc 0%, #eef2f6 100%)',
            borderRadius: 12,
            border: '1px solid #cbd5e1',
            cursor: pickerMode ? 'crosshair' : 'default',
            display: 'block',
          }}
        >
          <defs>
            <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
              <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#e2e8f0" strokeWidth="1" />
            </pattern>
            <radialGradient id="heatGrad">
              <stop offset="0%" stopColor="#ef4444" stopOpacity="0.58" />
              <stop offset="50%" stopColor="#f97316" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#facc15" stopOpacity="0" />
            </radialGradient>
          </defs>

          <rect width="800" height="460" fill="url(#grid)" />

          {QUARTERS.map((q) => {
            const p = project(q.lat, q.lng);
            return (
              <g key={q.name}>
                <circle
                  cx={p.x}
                  cy={p.y}
                  r="78"
                  fill={q.color}
                  fillOpacity="0.06"
                  stroke={q.color}
                  strokeDasharray="4 4"
                  strokeOpacity="0.3"
                />
                <text
                  x={p.x}
                  y={p.y - 54}
                  textAnchor="middle"
                  fontSize="12"
                  fontWeight="700"
                  fill={q.color}
                  opacity="0.7"
                >
                  {q.name}
                </text>
              </g>
            );
          })}

          {STREETS.map((s) => (
            <g key={s.name}>
              <line
                x1={s.x1}
                y1={s.y1}
                x2={s.x2}
                y2={s.y2}
                stroke="#cbd5e1"
                strokeWidth="6"
                strokeLinecap="round"
              />
              <text
                x={(s.x1 + s.x2) / 2}
                y={(s.y1 + s.y2) / 2 - 6}
                fontSize="10"
                fill="#64748b"
                textAnchor="middle"
              >
                {s.name}
              </text>
            </g>
          ))}

          {showHeatmap &&
            reports.map((r) => {
              const p = project(r.latitude, r.longitude);
              const radius = Math.min(95, 38 + r.meTooCount * 10);
              return (
                <circle
                  key={`heat-${r.id}`}
                  cx={p.x}
                  cy={p.y}
                  r={radius}
                  fill="url(#heatGrad)"
                  pointerEvents="none"
                />
              );
            })}

          {reports.map((r) => {
            const p = project(r.latitude, r.longitude);
            return (
              <g
                key={r.id}
                onClick={(e) => {
                  if (pickerMode) return;
                  e.stopPropagation();
                  onSelectReport?.(r);
                }}
                style={{ cursor: pickerMode ? 'crosshair' : 'pointer' }}
              >
                {r.isOverdue && (
                  <circle
                    cx={p.x}
                    cy={p.y}
                    r="16"
                    fill="none"
                    stroke="#dc2626"
                    strokeWidth="2"
                    strokeDasharray="3 2"
                  />
                )}
                <circle
                  cx={p.x}
                  cy={p.y}
                  r="10"
                  fill={r.categoryColor || '#0d9488'}
                  stroke="#ffffff"
                  strokeWidth="2.5"
                />
                <text
                  x={p.x}
                  y={p.y + 3.5}
                  textAnchor="middle"
                  fontSize="9"
                  fontWeight="700"
                  fill="#ffffff"
                >
                  {r.id}
                </text>
                <title>{`${r.code}: ${r.title} (${r.status})`}</title>
              </g>
            );
          })}

          {pickedPos && (
            <g pointerEvents="none">
              <circle cx={pickedPos.x} cy={pickedPos.y} r="14" fill="#0d9488" fillOpacity="0.25" />
              <circle
                cx={pickedPos.x}
                cy={pickedPos.y}
                r="8"
                fill="#dc2626"
                stroke="#ffffff"
                strokeWidth="2.5"
              />
            </g>
          )}
        </svg>
      )}

      <div
        style={{
          marginTop: 8,
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          gap: 8,
          fontSize: '0.8rem',
          color: 'var(--text-muted)',
        }}
      >
        <span>
          {pickerMode
            ? 'Nhấp vào bản đồ để ghim tọa độ hiện trường chính xác.'
            : 'Nhấp vào điểm đánh dấu để xem chi tiết phản ánh.'}
        </span>
        {showHeatmap && <span>Vùng đỏ đậm = điểm nóng nhiều phản ánh / nhiều người cùng gặp</span>}
      </div>
    </div>
  );
}
