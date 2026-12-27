import { useEffect, useState, type ChangeEvent } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Crosshair,
  MapPin,
  RotateCcw,
  ShieldAlert,
  Star,
  ThumbsUp,
  X,
} from 'lucide-react';
import { apiRequest } from '../api/client';
import { getMockHistoriesForReport, MOCK_OFFICERS } from '../config/mockRoles';
import type { Category, OfficerItem, Report, ReportHistory, User } from '../types';
import { StatusBadge, UrgencyBadge } from './StatusBadge';
import { Timeline } from './Timeline';
import { MapView } from './MapView';

const DEMO_AFTER_PHOTO = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 200"><rect width="320" height="200" fill="#334155"/><rect y="110" width="320" height="90" fill="#475569"/><circle cx="160" cy="145" r="34" fill="#16a34a" opacity="0.85"/><text x="16" y="34" fill="#bbf7d0" font-family="sans-serif" font-size="14" font-weight="bold">Ảnh nghiệm thu sau xử lý</text></svg>`,
)}`;

export function ReportDetailModal({
  reportId,
  user,
  categories,
  allReports,
  onClose,
  onUpdated,
  isMockMode = false,
  mockHistoriesMap = {},
  onMockAction,
}: {
  reportId: number;
  user: User | null;
  categories: Category[];
  allReports: Report[];
  onClose: () => void;
  onUpdated: () => void;
  isMockMode?: boolean;
  mockHistoriesMap?: Record<number, ReportHistory[]>;
  onMockAction?: (reportId: number, endpoint: string, body: Record<string, unknown>) => void;
}) {
  const [report, setReport] = useState<Report | null>(null);
  const [histories, setHistories] = useState<ReportHistory[]>([]);
  const [officers, setOfficers] = useState<OfficerItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Action form states
  const [note, setNote] = useState('');
  const [reason, setReason] = useState('');
  const [selectedOfficerId, setSelectedOfficerId] = useState<number>(0);
  const [selectedCatId, setSelectedCatId] = useState<number>(0);
  const [mergeTargetId, setMergeTargetId] = useState<number>(0);
  const [isSpamReject, setIsSpamReject] = useState(false);
  const [nearbyDuplicates, setNearbyDuplicates] = useState<(Report & { distanceMeters: number })[]>([]);

  // Officer completion states
  const [afterImages, setAfterImages] = useState<string[]>([]);
  const [afterLat, setAfterLat] = useState<number>(0);
  const [afterLng, setAfterLng] = useState<number>(0);

  // Citizen supplement / rating / reopen
  const [suppText, setSuppText] = useState('');
  const [suppImages, setSuppImages] = useState<string[]>([]);
  const [ratingScore, setRatingScore] = useState<number>(5);
  const [ratingComment, setRatingComment] = useState('');
  const [reopenReason, setReopenReason] = useState('');

  const loadDetail = async () => {
    setLoading(true);
    setError(null);
    if (isMockMode) {
      const found = allReports.find((r) => r.id === reportId) ?? allReports[0] ?? null;
      if (found) {
        setReport(found);
        setHistories(mockHistoriesMap[found.id] ?? getMockHistoriesForReport(found));
        setSelectedCatId(found.categoryId);
        setAfterLat(found.latitude);
        setAfterLng(found.longitude);
        setOfficers(MOCK_OFFICERS);
        setSelectedOfficerId(found.assignedOfficerId ?? MOCK_OFFICERS[0]?.id ?? 0);
      } else {
        setError('Không tìm thấy phản ánh mẫu.');
      }
      setLoading(false);
      return;
    }
    try {
      const data = await apiRequest<{ report: Report; histories: ReportHistory[] }>(
        `/reports/${reportId}`,
      );
      setReport(data.report);
      setHistories(data.histories);
      setSelectedCatId(data.report.categoryId);
      setAfterLat(data.report.latitude);
      setAfterLng(data.report.longitude);

      if (user && ['LEADER', 'SUPERVISOR', 'ADMIN'].includes(user.role)) {
        const offRes = await apiRequest<{ officers: OfficerItem[] }>('/meta/officers');
        setOfficers(offRes.officers);
        if (data.report.assignedOfficerId) {
          setSelectedOfficerId(data.report.assignedOfficerId);
        } else {
          const matched = offRes.officers.find(
            (o) => o.category_id === data.report.categoryId,
          );
          setSelectedOfficerId(matched?.id ?? offRes.officers[0]?.id ?? 0);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải chi tiết phản ánh.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDetail();
  }, [reportId, isMockMode, allReports, mockHistoriesMap]);

  // [T11.4] Load nearby duplicate suggestions for Leader/Admin to enable quick-merge
  useEffect(() => {
    if (!report || !user || !['LEADER', 'ADMIN', 'SUPERVISOR'].includes(user.role) || report.status !== 'MOI_GUI') {
      setNearbyDuplicates([]);
      return;
    }
    if (isMockMode) {
      setNearbyDuplicates(
        allReports
          .filter(
            (r) =>
              r.id !== report.id &&
              r.categoryId === report.categoryId &&
              ['MOI_GUI', 'DA_TIEP_NHAN', 'DANG_XU_LY'].includes(r.status),
          )
          .slice(0, 3)
          .map((r) => ({ ...r, distanceMeters: 45 })),
      );
      return;
    }
    let active = true;
    apiRequest<{ duplicates: (Report & { distanceMeters: number })[] }>(
      `/reports/nearby-duplicates?lat=${report.latitude}&lng=${report.longitude}&categoryId=${report.categoryId}`,
    )
      .then((res) => {
        if (active) {
          setNearbyDuplicates(res.duplicates.filter((d) => d.id !== report.id));
        }
      })
      .catch(() => {
        if (active) setNearbyDuplicates([]);
      });
    return () => {
      active = false;
    };
  }, [report?.id, report?.status, user?.role, isMockMode]);

  const runAction = async (endpoint: string, body: Record<string, unknown>) => {
    setError(null);
    if (isMockMode) {
      try {
        onMockAction?.(reportId, endpoint, body);
        setNote('');
        setReason('');
        setSuppText('');
        setSuppImages([]);
        setReopenReason('');
        onUpdated();
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Thao tác thất bại.');
      }
      return;
    }
    setSubmitting(true);
    try {
      await apiRequest(endpoint, {
        method: 'POST',
        body: JSON.stringify(body),
      });
      setNote('');
      setReason('');
      setSuppText('');
      setSuppImages([]);
      setReopenReason('');
      await loadDetail();
      onUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Thao tác thất bại.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSupplementFiles = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []).slice(0, 3);
    const urls = await Promise.all(
      files.map(
        (f) =>
          new Promise<string>((resolve) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result));
            reader.readAsDataURL(f);
          }),
      ),
    );
    setSuppImages((prev) => [...prev, ...urls].slice(0, 4));
  };

  const useBrowserAfterGps = () => {
    if (!navigator.geolocation) {
      setError('Trình duyệt không hỗ trợ GPS.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setAfterLat(Number(pos.coords.latitude.toFixed(6)));
        setAfterLng(Number(pos.coords.longitude.toFixed(6)));
      },
      () => {
        setError('Không lấy được GPS trình duyệt. Bạn có thể nhập tọa độ thủ công.');
      },
    );
  };

  const handleAfterFiles = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []).slice(0, 4);
    const urls = await Promise.all(
      files.map(
        (f) =>
          new Promise<string>((resolve) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result));
            reader.readAsDataURL(f);
          }),
      ),
    );
    setAfterImages((prev) => [...prev, ...urls].slice(0, 5));
  };

  if (loading) {
    return (
      <div className="modal-backdrop" onClick={onClose}>
        <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
          Đang tải chi tiết phản ánh...
        </div>
      </div>
    );
  }

  if (!report) {
    return (
      <div className="modal-backdrop" onClick={onClose}>
        <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
          <div className="alert alert-danger">{error ?? 'Không tìm thấy phản ánh.'}</div>
          <button className="btn" style={{ marginTop: 12 }} onClick={onClose}>
            Đóng
          </button>
        </div>
      </div>
    );
  }

  const isLeaderScope =
    user &&
    (user.role === 'ADMIN' || (user.role === 'LEADER' && user.area_id === report.areaId));
  const isOfficerScope =
    user &&
    (user.role === 'ADMIN' ||
      (user.role === 'OFFICER' && report.assignedOfficerId === user.id));
  const isSupervisorScope =
    user && (user.role === 'SUPERVISOR' || user.role === 'ADMIN');

  const mergeCandidates = allReports.filter(
    (r) => r.id !== report.id && ['MOI_GUI', 'DA_TIEP_NHAN', 'DANG_XU_LY'].includes(r.status),
  );

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            gap: 12,
            marginBottom: 14,
          }}
        >
          <div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <span style={{ fontWeight: 700, color: 'var(--primary-dark)' }}>{report.code}</span>
              <StatusBadge status={report.status} />
              <UrgencyBadge urgency={report.urgency} />
              {report.isSensitive && (
                <span className="badge" style={{ background: '#fee2e2', color: '#991b1b' }}>
                  <ShieldAlert size={12} /> Nhạy cảm
                </span>
              )}
              {report.isOverdue && (
                <span className="badge" style={{ background: '#dc2626', color: '#fff' }}>
                  Quá hạn SLA
                </span>
              )}
            </div>
            <h2 style={{ margin: '6px 0 2px' }}>{report.title}</h2>
            <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
              {report.categoryName} · {report.areaName} · Người gửi:{' '}
              <strong>{report.reporterName}</strong>
              {report.assignedOfficerName && (
                <>
                  {' '}
                  · Cán bộ: <strong>{report.assignedOfficerName}</strong>
                </>
              )}
            </div>
          </div>
          <button className="btn btn-sm" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        {error && (
          <div className="alert alert-danger" style={{ marginBottom: 12 }}>
            <AlertTriangle size={16} /> <span>{error}</span>
          </div>
        )}

        {report.aiFlagged && (
          <div className="alert alert-warning" style={{ marginBottom: 12 }}>
            <AlertTriangle size={16} />
            <div>
              <strong>AI gắn cờ nghi ngờ:</strong> {report.aiFlagReason}
            </div>
          </div>
        )}

        {report.closeReason && report.status === 'DA_DONG' && (
          <div className="alert alert-info" style={{ marginBottom: 12 }}>
            <CheckCircle2 size={16} />
            <div>
              <strong>Kết quả đóng ({report.closeReasonType}):</strong> {report.closeReason}
            </div>
          </div>
        )}

        <div className="grid-2" style={{ marginBottom: 18 }}>
          <div>
            <p style={{ marginTop: 0, whiteSpace: 'pre-wrap' }}>{report.description}</p>
            <div style={{ fontSize: '0.86rem', color: 'var(--text-muted)', display: 'grid', gap: 4 }}>
              <div>
                <MapPin size={14} /> {report.address} ({report.latitude}, {report.longitude})
              </div>
              <div style={{ marginTop: 6, marginBottom: 6 }}>
                <MapView reports={[report]} height={165} />
              </div>
              {report.slaDeadlineAt && (
                <div>
                  <Clock size={14} /> Hạn SLA:{' '}
                  <strong>{new Date(report.slaDeadlineAt).toLocaleString('vi-VN')}</strong>
                </div>
              )}
              {report.gpsDistanceMeters != null && (
                <div style={{ color: '#15803d', fontWeight: 600 }}>
                  ✓ GPS ảnh sau khớp vị trí gốc (cách {report.gpsDistanceMeters}m)
                </div>
              )}
              {report.rating != null && (
                <div style={{ color: '#b45309', fontWeight: 600 }}>
                  ★ Đánh giá: {report.rating}/5 sao{' '}
                  {report.ratingComment ? `— "${report.ratingComment}"` : ''}
                </div>
              )}
            </div>

            {!report.isSensitive && user && (
              <button
                className="btn btn-sm"
                style={{ marginTop: 10 }}
                disabled={report.hasVotedMeToo}
                onClick={() => runAction(`/reports/${report.id}/me-too`, {})}
              >
                <ThumbsUp size={14} />{' '}
                {report.hasVotedMeToo ? 'Đã xác nhận cùng gặp' : 'Tôi cũng gặp vấn đề này'} (
                {report.meTooCount})
              </button>
            )}
          </div>

          <div>
            <div style={{ fontWeight: 600, fontSize: '0.88rem', marginBottom: 6 }}>
              Ảnh trước & sau xử lý
            </div>
            <div className="grid-2">
              <div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: 4 }}>
                  Trước xử lý ({report.beforeImages.length})
                </div>
                {report.beforeImages.map((img, i) => (
                  <img key={i} src={img} alt={`Before ${i}`} className="thumb-img" style={{ height: 120 }} />
                ))}
              </div>
              <div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: 4 }}>
                  Sau xử lý ({report.afterImages.length})
                </div>
                {report.afterImages.length > 0 ? (
                  report.afterImages.map((img, i) => (
                    <img key={i} src={img} alt={`After ${i}`} className="thumb-img" style={{ height: 120 }} />
                  ))
                ) : (
                  <div
                    style={{
                      height: 120,
                      border: '1px dashed #cbd5e1',
                      borderRadius: 8,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: '#94a3b8',
                      fontSize: '0.82rem',
                    }}
                  >
                    Chưa có ảnh sau xử lý
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* ROLE ACTION PANELS */}
        {user && (
          <div
            className="card"
            style={{ background: 'var(--surface-alt)', marginBottom: 18, padding: 14 }}
          >
            <h4 style={{ margin: '0 0 10px' }}>Thao tác xử lý theo vai trò</h4>

            {error && (
              <div className="alert alert-danger" style={{ marginBottom: 10 }}>
                <AlertTriangle size={16} /> <span>{error}</span>
              </div>
            )}

            {/* CITIZEN: Supplement */}
            {report.isOwn && report.status === 'MOI_GUI' && report.needsSupplement && (
              <div style={{ marginBottom: 12 }}>
                <div className="form-group">
                  <label className="form-label">Bổ sung thông tin theo yêu cầu Tổ trưởng</label>
                  <textarea
                    className="textarea"
                    rows={2}
                    value={suppText}
                    onChange={(e) => setSuppText(e.target.value)}
                    placeholder="Nhập mô tả bổ sung..."
                  />
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                  <label className="btn btn-sm" style={{ cursor: 'pointer' }}>
                    + Ảnh bổ sung ({suppImages.length})
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      hidden
                      onChange={handleSupplementFiles}
                    />
                  </label>
                  <button
                    className="btn btn-primary btn-sm"
                    disabled={submitting}
                    onClick={() =>
                      runAction(`/reports/${report.id}/supplement`, {
                        description: suppText,
                        additionalImages: suppImages,
                      })
                    }
                  >
                    Gửi bổ sung
                  </button>
                </div>
              </div>
            )}

            {/* CITIZEN: Rate at HOAN_THANH */}
            {report.isOwn && report.status === 'HOAN_THANH' && (
              <div style={{ marginBottom: 12 }}>
                <div className="form-label" style={{ marginBottom: 6 }}>
                  Xác nhận hoàn thành & Đánh giá kết quả
                </div>
                <div style={{ display: 'flex', gap: 6, marginBottom: 8 }}>
                  {[1, 2, 3, 4, 5].map((s) => (
                    <button
                      key={s}
                      type="button"
                      className={`btn btn-sm ${ratingScore >= s ? 'btn-warning' : ''}`}
                      onClick={() => setRatingScore(s)}
                    >
                      <Star size={14} /> {s}
                    </button>
                  ))}
                </div>
                <input
                  className="input"
                  value={ratingComment}
                  onChange={(e) => setRatingComment(e.target.value)}
                  placeholder="Nhận xét về chất lượng xử lý..."
                  style={{ marginBottom: 8 }}
                />
                <button
                  className="btn btn-success btn-sm"
                  disabled={submitting}
                  onClick={() =>
                    runAction(`/reports/${report.id}/rate`, {
                      rating: ratingScore,
                      comment: ratingComment,
                    })
                  }
                >
                  Xác nhận hài lòng & Đóng phản ánh
                </button>
              </div>
            )}

            {/* CITIZEN: Reopen at DA_DONG */}
            {report.isOwn &&
              report.status === 'DA_DONG' &&
              (!report.closeReasonType ||
                ['NORMAL', 'AUTO_TIMEOUT'].includes(report.closeReasonType)) && (
                <div style={{ marginBottom: 12 }}>
                  <div className="form-label" style={{ marginBottom: 4 }}>
                    Chưa hài lòng? Mở lại phản ánh (Đã mở: {report.reopenCount}/2 lần)
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <input
                      className="input"
                      value={reopenReason}
                      onChange={(e) => setReopenReason(e.target.value)}
                      placeholder="Bắt buộc ghi lý do mở lại..."
                    />
                    <button
                      className="btn btn-danger btn-sm"
                      disabled={submitting}
                      onClick={() =>
                        runAction(`/reports/${report.id}/reopen`, { reason: reopenReason })
                      }
                    >
                      <RotateCcw size={14} /> Mở lại
                    </button>
                  </div>
                </div>
              )}

            {/* LEADER ACTIONS */}
            {isLeaderScope &&
              (report.status === 'MOI_GUI' || report.status === 'DA_TIEP_NHAN') && (
                <div style={{ display: 'grid', gap: 10 }}>
                  {report.aiFlagged && report.status === 'MOI_GUI' && (
                    <div>
                      <button
                        className="btn btn-warning btn-sm"
                        disabled={submitting}
                        onClick={() =>
                          runAction(`/reports/${report.id}/leader-action`, {
                            action: 'KEEP_FLAGGED',
                          })
                        }
                      >
                        Duyệt giữ lại phản ánh bị AI gắn cờ
                      </button>
                    </div>
                  )}

                  <div className="grid-2">
                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label className="form-label">Chốt lĩnh vực</label>
                      <select
                        className="select"
                        value={selectedCatId}
                        onChange={(e) => setSelectedCatId(Number(e.target.value))}
                      >
                        {categories.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label className="form-label">Giao Cán bộ xử lý</label>
                      <select
                        className="select"
                        value={selectedOfficerId}
                        onChange={(e) => setSelectedOfficerId(Number(e.target.value))}
                      >
                        {officers.map((o) => (
                          <option key={o.id} value={o.id}>
                            {o.full_name} ({o.category_name ?? 'Chung'})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <input
                    className="input"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Ghi chú xác minh / yêu cầu bổ sung..."
                  />

                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <button
                      className="btn btn-primary btn-sm"
                      disabled={submitting}
                      onClick={() =>
                        runAction(`/reports/${report.id}/leader-action`, {
                          action: 'VERIFY_ASSIGN',
                          assignedOfficerId: selectedOfficerId,
                          categoryId: selectedCatId,
                          note,
                        })
                      }
                    >
                      Xác minh & Chuyển cán bộ
                    </button>
                    {report.status === 'MOI_GUI' && (
                      <button
                        className="btn btn-warning btn-sm"
                        disabled={submitting}
                        onClick={() =>
                          runAction(`/reports/${report.id}/leader-action`, {
                            action: 'REQUEST_SUPPLEMENT',
                            note,
                          })
                        }
                      >
                        Trả bổ sung
                      </button>
                    )}
                  </div>

                  {report.status === 'MOI_GUI' && (
                    <div
                      style={{
                        borderTop: '1px solid var(--border)',
                        paddingTop: 10,
                        display: 'grid',
                        gap: 8,
                      }}
                    >
                      {nearbyDuplicates.length > 0 && (
                        <div className="alert alert-warning" style={{ flexDirection: 'column', gap: 6 }}>
                          <strong>[Gợi ý AI/GPS] Phát hiện {nearbyDuplicates.length} phản ánh tương tự lân cận:</strong>
                          {nearbyDuplicates.slice(0, 3).map((dup) => (
                            <div
                              key={dup.id}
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
                                <b>{dup.code}</b>: {dup.title} ({dup.distanceMeters}m)
                              </span>
                              <button
                                type="button"
                                className="btn btn-sm btn-primary"
                                disabled={submitting}
                                onClick={() =>
                                  runAction(`/reports/${report.id}/leader-action`, {
                                    action: 'MERGE',
                                    mergedIntoId: dup.id,
                                    reason:
                                      reason.trim() ||
                                      `Gộp nhanh từ gợi ý trùng với ${dup.code} (cách ${dup.distanceMeters}m)`,
                                  })
                                }
                              >
                                Gộp nhanh vào {dup.code}
                              </button>
                            </div>
                          ))}
                        </div>
                      )}

                      <input
                        className="input"
                        value={reason}
                        onChange={(e) => setReason(e.target.value)}
                        placeholder="Lý do bắt buộc nếu Từ chối hoặc Gộp trùng..."
                      />
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                        <label style={{ fontSize: '0.84rem', display: 'flex', gap: 4 }}>
                          <input
                            type="checkbox"
                            checked={isSpamReject}
                            onChange={(e) => setIsSpamReject(e.target.checked)}
                          />
                          Đánh dấu Spam
                        </label>
                        <button
                          className="btn btn-danger btn-sm"
                          disabled={submitting}
                          onClick={() =>
                            runAction(`/reports/${report.id}/leader-action`, {
                              action: 'REJECT',
                              reason,
                              isSpam: isSpamReject,
                            })
                          }
                        >
                          Từ chối & Đóng
                        </button>
                        {mergeCandidates.length > 0 && (
                          <>
                            <select
                              className="select"
                              style={{ width: 'auto' }}
                              value={mergeTargetId}
                              onChange={(e) => setMergeTargetId(Number(e.target.value))}
                            >
                              <option value={0}>-- Chọn phản ánh gốc để gộp --</option>
                              {mergeCandidates.map((c) => (
                                <option key={c.id} value={c.id}>
                                  {c.code}: {c.title.slice(0, 35)}
                                </option>
                              ))}
                            </select>
                            <button
                              className="btn btn-sm"
                              disabled={submitting || !mergeTargetId}
                              onClick={() =>
                                runAction(`/reports/${report.id}/leader-action`, {
                                  action: 'MERGE',
                                  mergedIntoId: mergeTargetId,
                                  reason,
                                })
                              }
                            >
                              Gộp trùng
                            </button>
                          </>
                        )}
                      </div>

                      {mergeTargetId > 0 && (() => {
                        const target = mergeCandidates.find((c) => c.id === mergeTargetId);
                        if (!target) return null;
                        return (
                          <div
                            style={{
                              padding: '10px 12px',
                              borderRadius: 8,
                              background: '#f0f9ff',
                              border: '1px solid #bae6fd',
                              fontSize: '0.82rem',
                            }}
                          >
                            <div style={{ fontWeight: 700, color: '#0369a1', marginBottom: 4 }}>
                              Xem trước phản ánh gốc sẽ nhận gộp: {target.code}
                            </div>
                            <div>
                              <strong>{target.title}</strong> · {target.areaName} · Người gửi: {target.reporterName}
                            </div>
                            <div style={{ color: 'var(--text-muted)', marginTop: 3 }}>
                              Lịch sử của {report.code} vẫn được giữ nguyên (trạng thái chuyển sang Đã đóng — Gộp trùng) và cộng thêm xác nhận cho {target.code}.
                            </div>
                          </div>
                        );
                      })()}
                    </div>
                  )}
                </div>
              )}

            {/* OFFICER ACTIONS */}
            {isOfficerScope &&
              (report.status === 'DA_TIEP_NHAN' || report.status === 'DANG_XU_LY') && (
                <div style={{ display: 'grid', gap: 10, marginTop: 8 }}>
                  {report.status === 'DA_TIEP_NHAN' && (
                    <>
                      <input
                        className="input"
                        value={reason}
                        onChange={(e) => setReason(e.target.value)}
                        placeholder="Ghi chú nhận việc hoặc lý do từ chối trả Tổ trưởng..."
                      />
                      <div style={{ display: 'flex', gap: 8 }}>
                        <button
                          className="btn btn-primary btn-sm"
                          disabled={submitting}
                          onClick={() =>
                            runAction(`/reports/${report.id}/officer-action`, {
                              action: 'ACCEPT',
                              note: reason,
                            })
                          }
                        >
                          Nhận việc (Sang Đang xử lý)
                        </button>
                        <button
                          className="btn btn-danger btn-sm"
                          disabled={submitting}
                          onClick={() =>
                            runAction(`/reports/${report.id}/officer-action`, {
                              action: 'REJECT',
                              reason,
                            })
                          }
                        >
                          Từ chối việc (Trả Tổ trưởng)
                        </button>
                      </div>
                    </>
                  )}

                  {report.status === 'DANG_XU_LY' && (
                    <>
                      <div style={{ display: 'flex', gap: 8 }}>
                        <input
                          className="input"
                          value={note}
                          onChange={(e) => setNote(e.target.value)}
                          placeholder="Cập nhật tiến độ hoặc ghi chú hoàn thành..."
                        />
                        <button
                          className="btn btn-sm"
                          disabled={submitting}
                          onClick={() =>
                            runAction(`/reports/${report.id}/officer-action`, {
                              action: 'UPDATE_PROGRESS',
                              note,
                            })
                          }
                        >
                          Cập nhật tiến độ
                        </button>
                      </div>

                      <div style={{ borderTop: '1px solid var(--border)', paddingTop: 10 }}>
                        <div className="form-label" style={{ marginBottom: 6 }}>
                          Đính kèm ảnh sau xử lý & Tọa độ GPS nghiệm thu (bán kính cho phép 100m)
                        </div>
                        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
                          <label className="btn btn-sm" style={{ cursor: 'pointer' }}>
                            Chọn ảnh sau
                            <input
                              type="file"
                              accept="image/*"
                              multiple
                              hidden
                              onChange={handleAfterFiles}
                            />
                          </label>
                          <button
                            type="button"
                            className="btn btn-sm"
                            onClick={() =>
                              setAfterImages((prev) => [...prev, DEMO_AFTER_PHOTO].slice(0, 5))
                            }
                          >
                            + Dùng ảnh nghiệm thu mẫu
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm"
                            onClick={useBrowserAfterGps}
                          >
                            <Crosshair size={14} /> Lấy GPS hiện tại
                          </button>
                        </div>
                        <div className="grid-2" style={{ marginBottom: 8 }}>
                          <input
                            className="input"
                            type="number"
                            step="0.000001"
                            value={afterLat}
                            onChange={(e) => setAfterLat(Number(e.target.value))}
                            placeholder="Lat ảnh sau"
                          />
                          <input
                            className="input"
                            type="number"
                            step="0.000001"
                            value={afterLng}
                            onChange={(e) => setAfterLng(Number(e.target.value))}
                            placeholder="Lng ảnh sau"
                          />
                        </div>
                        <button
                          className="btn btn-success btn-sm"
                          disabled={submitting}
                          onClick={() =>
                            runAction(`/reports/${report.id}/officer-action`, {
                              action: 'COMPLETE',
                              note,
                              afterImages,
                              afterLatitude: afterLat,
                              afterLongitude: afterLng,
                            })
                          }
                        >
                          Đánh dấu Hoàn thành
                        </button>
                      </div>
                    </>
                  )}
                </div>
              )}

            {/* SUPERVISOR ACTIONS */}
            {isSupervisorScope && (
              <div style={{ display: 'grid', gap: 8, marginTop: 8 }}>
                {report.status === 'HOAN_THANH' && (
                  <>
                    <input
                      className="input"
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      placeholder="Ghi chú duyệt đạt hoặc lý do kiểm tra không đạt..."
                    />
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      <button
                        className="btn btn-success btn-sm"
                        disabled={submitting}
                        onClick={() =>
                          runAction(`/reports/${report.id}/supervisor-action`, {
                            action: 'APPROVE',
                            note: reason,
                          })
                        }
                      >
                        GSV Kiểm tra đạt
                      </button>
                      <button
                        className="btn btn-danger btn-sm"
                        disabled={submitting}
                        onClick={() =>
                          runAction(`/reports/${report.id}/supervisor-action`, {
                            action: 'REJECT',
                            reason,
                          })
                        }
                      >
                        Không đạt (Trả Đang xử lý)
                      </button>
                    </div>
                  </>
                )}

                {['DA_TIEP_NHAN', 'DANG_XU_LY', 'MO_LAI'].includes(report.status) && (
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                    {report.isOverdue && (
                      <button
                        className="btn btn-warning btn-sm"
                        disabled={submitting}
                        onClick={() =>
                          runAction(`/reports/${report.id}/supervisor-action`, {
                            action: 'REMIND_SLA',
                          })
                        }
                      >
                        Gửi nhắc nhở quá hạn SLA
                      </button>
                    )}
                    <select
                      className="select"
                      style={{ width: 'auto' }}
                      value={selectedOfficerId}
                      onChange={(e) => setSelectedOfficerId(Number(e.target.value))}
                    >
                      {officers.map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.full_name}
                        </option>
                      ))}
                    </select>
                    <button
                      className="btn btn-primary btn-sm"
                      disabled={submitting || !selectedOfficerId}
                      onClick={() =>
                        runAction(`/reports/${report.id}/supervisor-action`, {
                          action: 'REASSIGN',
                          assignedOfficerId: selectedOfficerId,
                          note: reason || 'GSV phân công lại cán bộ xử lý.',
                        })
                      }
                    >
                      Phân công lại (về Đang xử lý)
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        <div>
          <h4 style={{ margin: '0 0 10px' }}>Timeline lịch sử xử lý</h4>
          <Timeline histories={histories} />
        </div>
      </div>
    </div>
  );
}
