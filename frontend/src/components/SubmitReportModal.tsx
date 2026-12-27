import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { AlertTriangle, Camera, CheckCircle2, Copy, Crosshair, ShieldCheck, Sparkles, ThumbsUp, X } from 'lucide-react';
import { apiRequest } from '../api/client';
import { mockHaversineMeters } from '../config/mockRoles';
import type { Area, Category, Report, User } from '../types';
import { MapView } from './MapView';

const DEMO_SAMPLE_PHOTO = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 200"><rect width="320" height="200" fill="#475569"/><rect y="120" width="320" height="80" fill="#334155"/><circle cx="160" cy="145" r="32" fill="#0f172a" stroke="#f59e0b" stroke-width="3"/><text x="16" y="34" fill="#f8fafc" font-family="sans-serif" font-size="14" font-weight="bold">Ảnh hiện trường mới (${new Date().toLocaleTimeString('vi-VN')})</text></svg>`,
)}`;

interface AiResult {
  suggestedCategoryId: number | null;
  suggestedCategoryName: string | null;
  confidence: number;
  urgency: string;
  flagged: boolean;
  flagReason: string | null;
}

export function SubmitReportModal({
  categories,
  areas,
  initialDraft,
  onClose,
  onSubmitted,
  isMockMode = false,
  currentUser,
  mockReports = [],
  onMockCreated,
  onMockMeToo,
}: {
  categories: Category[];
  areas: Area[];
  initialDraft?: { title: string; description: string; categoryId: number } | null;
  onClose: () => void;
  onSubmitted: () => void;
  isMockMode?: boolean;
  currentUser?: User | null;
  mockReports?: Report[];
  onMockCreated?: (report: Report) => void;
  onMockMeToo?: (reportId: number) => void;
}) {
  const quarters = areas.filter((a) => a.type === 'QUARTER');
  const [title, setTitle] = useState(initialDraft?.title ?? '');
  const [description, setDescription] = useState(initialDraft?.description ?? '');
  const [categoryId, setCategoryId] = useState<number>(
    initialDraft?.categoryId ?? categories[0]?.id ?? 1,
  );
  const [areaId, setAreaId] = useState<number>(quarters[0]?.id ?? areas[0]?.id ?? 2);
  const [address, setAddress] = useState('Số 15 Lê Lợi, Phường Bến Nghé');
  const [lat, setLat] = useState<number>(quarters[0]?.center_lat ?? 10.7795);
  const [lng, setLng] = useState<number>(quarters[0]?.center_lng ?? 106.7022);
  const [images, setImages] = useState<string[]>([]);
  const [isAnonymous, setIsAnonymous] = useState(false);

  const [aiResult, setAiResult] = useState<AiResult | null>(null);
  const [nearby, setNearby] = useState<(Report & { distanceMeters: number })[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdReport, setCreatedReport] = useState<{ code: string; title: string } | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  const selectedCat = categories.find((c) => c.id === categoryId);

  useEffect(() => {
    if (selectedCat?.is_sensitive === 1) {
      setIsAnonymous(true);
    }
  }, [selectedCat]);

  // Check nearby duplicates when coords or category change
  useEffect(() => {
    if (isMockMode) {
      const list = mockReports
        .filter(
          (r) =>
            !r.isSensitive &&
            r.categoryId === categoryId &&
            ['MOI_GUI', 'DA_TIEP_NHAN', 'DANG_XU_LY'].includes(r.status),
        )
        .map((r) => ({ ...r, distanceMeters: mockHaversineMeters(lat, lng, r.latitude, r.longitude) }))
        .filter((r) => r.distanceMeters <= 150)
        .sort((a, b) => a.distanceMeters - b.distanceMeters);
      setNearby(list);
      return;
    }
    let active = true;
    apiRequest<{ duplicates: (Report & { distanceMeters: number })[] }>(
      `/reports/nearby-duplicates?lat=${lat}&lng=${lng}&categoryId=${categoryId}`,
    )
      .then((res) => {
        if (active) setNearby(res.duplicates);
      })
      .catch(() => {
        // ignore
      });
    return () => {
      active = false;
    };
  }, [lat, lng, categoryId, isMockMode]);

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []).slice(0, 4);
    const dataUrls = await Promise.all(
      files.map(
        (file) =>
          new Promise<string>((resolve) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result));
            reader.readAsDataURL(file);
          }),
      ),
    );
    setImages((prev) => [...prev, ...dataUrls].slice(0, 5));
  };

  const runAiAnalyze = async () => {
    if (isMockMode) {
      const text = `${title} ${description}`.toLowerCase();
      let matched = categories[0];
      if (text.includes('rác') || text.includes('vệ sinh') || text.includes('mùi')) {
        matched = categories.find((c) => c.code === 'SANITATION') ?? matched;
      } else if (text.includes('ổ gà') || text.includes('đường') || text.includes('hố ga')) {
        matched = categories.find((c) => c.code === 'TRAFFIC') ?? matched;
      } else if (text.includes('karaoke') || text.includes('ồn') || text.includes('trật tự')) {
        matched = categories.find((c) => c.code === 'PUBLIC_ORDER') ?? matched;
      } else if (text.includes('điện') || text.includes('nước') || text.includes('đèn')) {
        matched = categories.find((c) => c.code === 'ELECTRIC_WATER') ?? matched;
      }
      const isSpam = text.includes('quảng cáo') || text.includes('cho vay');
      setAiResult({
        suggestedCategoryId: matched?.id ?? 1,
        suggestedCategoryName: matched?.name ?? 'Điện / Nước',
        confidence: 0.9,
        urgency: text.includes('nguy hiểm') || text.includes('chập') ? 'CRITICAL' : 'HIGH',
        flagged: isSpam,
        flagReason: isSpam ? 'Phát hiện từ khóa nghi ngờ spam/quảng cáo' : null,
      });
      if (matched) setCategoryId(matched.id);
      return;
    }
    try {
      const res = await apiRequest<{ analysis: AiResult }>('/reports/ai-analyze', {
        method: 'POST',
        body: JSON.stringify({ title, description, images }),
      });
      setAiResult(res.analysis);
      if (res.analysis.suggestedCategoryId) {
        setCategoryId(res.analysis.suggestedCategoryId);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể phân tích AI');
    }
  };

  const useBrowserGps = () => {
    if (!navigator.geolocation) {
      setError('Trình duyệt không hỗ trợ GPS.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(Number(pos.coords.latitude.toFixed(6)));
        setLng(Number(pos.coords.longitude.toFixed(6)));
      },
      () => {
        setError('Không lấy được GPS trình duyệt. Bạn có thể nhấp trực tiếp lên bản đồ để ghim.');
      },
    );
  };

  const voteMeToo = async (reportId: number) => {
    if (isMockMode) {
      onMockMeToo?.(reportId);
      setNearby((prev) =>
        prev.map((r) =>
          r.id === reportId
            ? { ...r, meTooCount: r.meTooCount + 1, hasVotedMeToo: true }
            : r,
        ),
      );
      return;
    }
    try {
      await apiRequest(`/reports/${reportId}/me-too`, { method: 'POST' });
      setNearby((prev) =>
        prev.map((r) =>
          r.id === reportId
            ? { ...r, meTooCount: r.meTooCount + 1, hasVotedMeToo: true }
            : r,
        ),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể bình chọn');
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (images.length === 0) {
      setError('Vui lòng tải ít nhất 1 ảnh hiện trường (hoặc bấm "Dùng ảnh mẫu nhanh").');
      return;
    }
    if (isMockMode) {
      const cat = categories.find((c) => c.id === categoryId) ?? categories[0];
      const area = areas.find((a) => a.id === areaId) ?? areas[0];
      const now = new Date().toISOString();
      const nextNum = mockReports.length + 1;
      const newReport: Report = {
        id: Date.now(),
        code: `CE-2026-${String(nextNum).padStart(4, '0')}`,
        title: title.trim(),
        description: description.trim(),
        categoryId: cat?.id ?? categoryId,
        categoryName: cat?.name ?? 'Khác',
        categoryCode: cat?.code ?? 'OTHER',
        categoryColor: cat?.color ?? '#0d9488',
        slaDays: cat?.sla_days ?? 2,
        areaId: area?.id ?? areaId,
        areaName: area?.name ?? 'Khu phố 1',
        reporterId: currentUser?.id ?? 101,
        reporterName: isAnonymous ? 'Người dân ẩn danh' : currentUser?.full_name ?? 'Nguyễn Thị An',
        reporterPhone: isAnonymous ? null : currentUser?.phone ?? null,
        isAnonymous,
        isSensitive: cat?.is_sensitive === 1,
        isOwn: true,
        status: 'MOI_GUI',
        needsSupplement: false,
        closeReasonType: null,
        closeReason: null,
        mergedIntoId: null,
        urgency: (aiResult?.urgency as Report['urgency']) ?? 'MEDIUM',
        latitude: lat,
        longitude: lng,
        address: address.trim(),
        beforeImages: images,
        afterImages: [],
        afterLatitude: null,
        afterLongitude: null,
        gpsDistanceMeters: null,
        aiSuggestedCategoryId: aiResult?.suggestedCategoryId ?? null,
        aiSuggestedCategoryName: aiResult?.suggestedCategoryName ?? null,
        aiConfidence: aiResult?.confidence ?? null,
        aiFlagged: aiResult?.flagged ?? false,
        aiFlagReason: aiResult?.flagReason ?? null,
        assignedOfficerId: null,
        assignedOfficerName: null,
        acceptedAt: null,
        slaDeadlineAt: null,
        isOverdue: false,
        completedAt: null,
        supervisorApproved: false,
        closedAt: null,
        reopenCount: 0,
        rating: null,
        ratingComment: null,
        meTooCount: 0,
        hasVotedMeToo: false,
        createdAt: now,
        updatedAt: now,
      };
      onMockCreated?.(newReport);
      onSubmitted();
      setCreatedReport({ code: newReport.code, title: newReport.title });
      return;
    }
    setLoading(true);
    try {
      const res = await apiRequest<{ report: { code: string; title: string } }>('/reports', {
        method: 'POST',
        body: JSON.stringify({
          title,
          description,
          categoryId,
          areaId,
          latitude: lat,
          longitude: lng,
          address,
          beforeImages: images,
          isAnonymous,
        }),
      });
      onSubmitted();
      setCreatedReport({
        code: res.report?.code ?? 'CE-2026',
        title: res.report?.title ?? title,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể gửi phản ánh');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 14,
          }}
        >
          <h2 style={{ margin: 0 }}>Gửi phản ánh hiện trường mới</h2>
          <button className="btn btn-sm" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        {error && (
          <div className="alert alert-danger" style={{ marginBottom: 12 }}>
            <AlertTriangle size={16} /> <span>{error}</span>
          </div>
        )}

        {createdReport ? (
          <div style={{ textAlign: 'center', padding: '18px 8px', display: 'grid', gap: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'center', color: '#16a34a' }}>
              <CheckCircle2 size={46} />
            </div>
            <h3 style={{ margin: 0, color: '#15803d' }}>Gửi phản ánh thành công!</h3>
            <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.92rem' }}>
              Phản ánh <strong>{createdReport.title}</strong> đã được ghi nhận và chuyển đến Tổ trưởng khu phố.
            </p>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 10,
                margin: '0 auto',
                padding: '10px 16px',
                borderRadius: 10,
                background: '#f0fdf4',
                border: '1px solid #86efac',
              }}
            >
              <span style={{ fontSize: '0.86rem', color: '#166534' }}>Mã phản ánh:</span>
              <strong style={{ fontSize: '1.15rem', letterSpacing: '0.03em', color: '#14532d' }}>
                {createdReport.code}
              </strong>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  navigator.clipboard?.writeText(createdReport.code).catch(() => {});
                  setCopiedCode(true);
                }}
              >
                <Copy size={13} /> {copiedCode ? 'Đã sao chép' : 'Sao chép'}
              </button>
            </div>
            <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--text-muted)' }}>
              Bạn có thể dùng mã này để theo dõi trên trang chủ hoặc tra cứu nhanh qua Telegram Bot (`/tracuu {createdReport.code}`).
            </p>
            <div style={{ display: 'flex', justifyContent: 'center', gap: 10, marginTop: 6 }}>
              <button type="button" className="btn btn-primary" onClick={onClose}>
                Đóng & Xem danh sách
              </button>
            </div>
          </div>
        ) : (
        <form onSubmit={handleSubmit}>
          <div className="grid-2">
            <div>
              <div className="form-group">
                <label className="form-label">Tiêu đề sự cố *</label>
                <input
                  className="input"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ví dụ: Ổ gà sâu trước số nhà 45 Lê Lợi"
                />
              </div>

              <div className="form-group">
                <label className="form-label">Mô tả chi tiết *</label>
                <textarea
                  className="textarea"
                  rows={3}
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Mô tả tình trạng, mức độ ảnh hưởng..."
                />
              </div>

              <div className="grid-2">
                <div className="form-group">
                  <label className="form-label">Lĩnh vực *</label>
                  <select
                    className="select"
                    value={categoryId}
                    onChange={(e) => setCategoryId(Number(e.target.value))}
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} (SLA {c.sla_days}d){c.is_sensitive ? ' [Nhạy cảm]' : ''}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">Khu phố *</label>
                  <select
                    className="select"
                    value={areaId}
                    onChange={(e) => {
                      const nextId = Number(e.target.value);
                      setAreaId(nextId);
                      const a = areas.find((x) => x.id === nextId);
                      if (a) {
                        setLat(a.center_lat);
                        setLng(a.center_lng);
                      }
                    }}
                  >
                    {(quarters.length > 0 ? quarters : areas).map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Địa chỉ cụ thể *</label>
                <input
                  className="input"
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Ảnh hiện trường trước xử lý *</label>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <label className="btn btn-sm" style={{ cursor: 'pointer' }}>
                    <Camera size={15} /> Chọn ảnh từ máy
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      hidden
                      onChange={handleFileChange}
                    />
                  </label>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() =>
                      setImages((prev) => [...prev, DEMO_SAMPLE_PHOTO].slice(0, 5))
                    }
                  >
                    + Dùng ảnh mẫu nhanh
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-warning"
                    onClick={runAiAnalyze}
                  >
                    <Sparkles size={15} /> AI Quét & Gợi ý
                  </button>
                </div>

                {images.length > 0 && (
                  <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
                    {images.map((src, i) => (
                      <div key={i} style={{ position: 'relative' }}>
                        <img
                          src={src}
                          alt={`Ảnh ${i + 1}`}
                          style={{
                            width: 84,
                            height: 62,
                            objectFit: 'cover',
                            borderRadius: 6,
                            border: '1px solid var(--border)',
                          }}
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setImages((prev) => prev.filter((_, idx) => idx !== i))
                          }
                          style={{
                            position: 'absolute',
                            top: -6,
                            right: -6,
                            width: 20,
                            height: 20,
                            borderRadius: 999,
                            border: 'none',
                            background: '#dc2626',
                            color: '#fff',
                            cursor: 'pointer',
                            fontSize: 11,
                          }}
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {aiResult && (
                <div
                  className={`alert ${aiResult.flagged ? 'alert-warning' : 'alert-info'}`}
                  style={{ marginBottom: 12 }}
                >
                  <Sparkles size={16} />
                  <div>
                    <strong>Kết quả AI quét:</strong> Gợi ý lĩnh vực{' '}
                    <b>{aiResult.suggestedCategoryName ?? 'Chưa rõ'}</b> (độ tin cậy{' '}
                    {Math.round(aiResult.confidence * 100)}%) · Mức khẩn cấp:{' '}
                    <b>{aiResult.urgency}</b>
                    {aiResult.flagged && (
                      <div style={{ marginTop: 4 }}>
                        ⚠️ Cảnh báo AI gắn cờ: {aiResult.flagReason}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {selectedCat?.is_sensitive === 1 && (
                <div
                  className="alert alert-info"
                  style={{
                    marginBottom: 10,
                    background: '#fef2f2',
                    borderColor: '#fecaca',
                    color: '#991b1b',
                    alignItems: 'flex-start',
                  }}
                >
                  <ShieldCheck size={18} style={{ flexShrink: 0, marginTop: 2 }} />
                  <div style={{ fontSize: '0.83rem', lineHeight: 1.45 }}>
                    <strong>Bảo vệ quyền riêng tư cho lĩnh vực nhạy cảm ({selectedCat.name}):</strong>
                    <ul style={{ margin: '4px 0 0', paddingLeft: 18 }}>
                      <li>Phản ánh tự động ẩn khỏi bản đồ công khai và trang thống kê công khai.</li>
                      <li>Khi bật chế độ ẩn danh, tên và SĐT của bạn bị ẩn với Tổ trưởng, Cán bộ và Giám sát viên; chỉ Super Admin mới có quyền tra cứu khi cần xác minh theo quy định.</li>
                    </ul>
                  </div>
                </div>
              )}

              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: 10,
                  borderRadius: 8,
                  background: isAnonymous ? '#fef2f2' : 'var(--surface-alt)',
                  border: '1px solid var(--border)',
                  cursor: 'pointer',
                  marginBottom: 12,
                }}
              >
                <input
                  type="checkbox"
                  checked={isAnonymous}
                  onChange={(e) => setIsAnonymous(e.target.checked)}
                />
                <span style={{ fontSize: '0.86rem' }}>
                  <strong>Gửi ẩn danh</strong> (ẩn danh tính với Tổ trưởng, Cán bộ & công chúng)
                </span>
              </label>
            </div>

            <div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: 6,
                }}
              >
                <span className="form-label">Ghim vị trí GPS trên bản đồ</span>
                <button type="button" className="btn btn-sm" onClick={useBrowserGps}>
                  <Crosshair size={14} /> Lấy GPS trình duyệt
                </button>
              </div>
              <MapView
                pickerMode
                pickedLat={lat}
                pickedLng={lng}
                onPickLocation={(newLat, newLng) => {
                  setLat(newLat);
                  setLng(newLng);
                }}
                height={270}
              />
              <div className="grid-2" style={{ marginTop: 8 }}>
                <div className="form-group">
                  <label className="form-label">Vĩ độ (Lat)</label>
                  <input
                    className="input"
                    type="number"
                    step="0.000001"
                    value={lat}
                    onChange={(e) => setLat(Number(e.target.value))}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Kinh độ (Lng)</label>
                  <input
                    className="input"
                    type="number"
                    step="0.000001"
                    value={lng}
                    onChange={(e) => setLng(Number(e.target.value))}
                  />
                </div>
              </div>

              {nearby.length > 0 && (
                <div className="alert alert-warning" style={{ flexDirection: 'column', gap: 6 }}>
                  <strong>Phát hiện {nearby.length} phản ánh tương tự gần vị trí này:</strong>
                  {nearby.slice(0, 3).map((d) => (
                    <div
                      key={d.id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        width: '100%',
                        gap: 8,
                        background: '#fff',
                        padding: '6px 8px',
                        borderRadius: 6,
                      }}
                    >
                      <span style={{ fontSize: '0.8rem' }}>
                        <b>{d.code}</b>: {d.title} ({d.distanceMeters}m)
                      </span>
                      <button
                        type="button"
                        className="btn btn-sm"
                        disabled={d.hasVotedMeToo}
                        onClick={() => voteMeToo(d.id)}
                      >
                        <ThumbsUp size={13} /> {d.hasVotedMeToo ? 'Đã bấm' : 'Tôi cũng gặp'} ({d.meTooCount})
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 14 }}>
            <button type="button" className="btn" onClick={onClose}>
              Hủy
            </button>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? 'Đang gửi...' : 'Gửi phản ánh'}
            </button>
          </div>
        </form>
        )}
      </div>
    </div>
  );
}
