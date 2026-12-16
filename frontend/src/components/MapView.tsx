import { useState, type MouseEvent } from 'react';
import {
  Circle,
  CircleMarker,
  MapContainer,
  Popup,
  TileLayer,
  useMapEvents,
} from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import type { Report } from '../types';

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

function LeafletClickPicker({
  pickerMode,
  onPickLocation,
}: {
  pickerMode: boolean;
  onPickLocation?: (lat: number, lng: number) => void;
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

  const centerLat = pickedLat ?? 10.7775;
  const centerLng = pickedLng ?? 106.7015;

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
          justifyContent: 'flex-end',
          gap: 6,
          marginBottom: 8,
        }}
      >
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

      {mapMode === 'leaflet' ? (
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
            <LeafletClickPicker pickerMode={pickerMode} onPickLocation={onPickLocation} />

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

            {reports.map((r) => (
              <CircleMarker
                key={r.id}
                center={[r.latitude, r.longitude]}
                radius={9}
                pathOptions={{
                  color: r.isOverdue ? '#dc2626' : '#ffffff',
                  weight: r.isOverdue ? 3 : 2,
                  fillColor: r.categoryColor || '#0d9488',
                  fillOpacity: 0.95,
                }}
              >
                <Popup>
                  <div style={{ minWidth: 180 }}>
                    <strong>{r.code}</strong>: {r.title}
                    <div style={{ fontSize: '0.8rem', margin: '4px 0', color: '#475569' }}>
                      {r.categoryName} · {r.status}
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
              </CircleMarker>
            ))}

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
