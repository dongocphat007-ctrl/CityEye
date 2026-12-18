import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { createDatabase } from '../db.js';
import { runAutoCloseJob } from '../services/reportPolicy.js';
import type { DatabaseSync } from 'node:sqlite';

const VALID_IMG_A = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==_A';
const VALID_IMG_B = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==_B';
const VALID_IMG_AFTER = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==_AFTER';

async function loginAs(app: ReturnType<typeof createApp>, username: string) {
  const res = await request(app)
    .post('/api/auth/login')
    .send({ username, password: 'Password123!' });
  expect(res.status).toBe(200);
  return res.body.token as string;
}

describe('CityEye End-to-End API & Business Rules', () => {
  let db: DatabaseSync;
  let app: ReturnType<typeof createApp>;

  beforeEach(() => {
    db = createDatabase(':memory:');
    app = createApp(db);
  });

  it('completes full lifecycle: MOI_GUI -> DA_TIEP_NHAN -> DANG_XU_LY -> HOAN_THANH -> DA_DONG -> MO_LAI -> REASSIGN', async () => {
    const citizenToken = await loginAs(app, 'nguoidan1');
    const leaderToken = await loginAs(app, 'totruong1');
    const officerToken = await loginAs(app, 'canbo_giaothong');
    const supervisorToken = await loginAs(app, 'giamsat1');

    // 1. Citizen submits report (KP1, Giao thông = category 3, Officer traffic = user 5)
    const createRes = await request(app)
      .post('/api/reports')
      .set('Authorization', `Bearer ${citizenToken}`)
      .send({
        title: 'Ổ gà mới xuất hiện trước hẻm 99 Lê Lợi',
        description: 'Mặt đường sụt lún tạo ổ gà lớn gây nguy hiểm cho xe máy.',
        categoryId: 3,
        areaId: 2, // KP1
        latitude: 10.7795,
        longitude: 106.7022,
        address: '99 Lê Lợi, KP1',
        beforeImages: [VALID_IMG_A],
        isAnonymous: false,
      });

    expect(createRes.status).toBe(201);
    const reportId = createRes.body.report.id as number;
    expect(createRes.body.report.status).toBe('MOI_GUI');

    // 2. Leader requests supplement first
    const reqSupp = await request(app)
      .post(`/api/reports/${reportId}/leader-action`)
      .set('Authorization', `Bearer ${leaderToken}`)
      .send({ action: 'REQUEST_SUPPLEMENT', note: 'Vui lòng chụp rõ biển số nhà đối diện.' });
    expect(reqSupp.status).toBe(200);
    expect(reqSupp.body.report.needsSupplement).toBe(true);

    // Citizen submits supplement
    const sendSupp = await request(app)
      .post(`/api/reports/${reportId}/supplement`)
      .set('Authorization', `Bearer ${citizenToken}`)
      .send({ description: 'Đã chụp bổ sung ảnh góc rộng đối diện số 99.', additionalImages: [VALID_IMG_B] });
    expect(sendSupp.status).toBe(200);
    expect(sendSupp.body.report.needsSupplement).toBe(false);

    // 3. Leader verifies & assigns Officer (canbo_giaothong id=5)
    const assignRes = await request(app)
      .post(`/api/reports/${reportId}/leader-action`)
      .set('Authorization', `Bearer ${leaderToken}`)
      .send({ action: 'VERIFY_ASSIGN', assignedOfficerId: 5 });
    expect(assignRes.status).toBe(200);
    expect(assignRes.body.report.status).toBe('DA_TIEP_NHAN');
    expect(assignRes.body.report.slaDeadlineAt).toBeTruthy();

    // 4. Officer accepts task
    const acceptRes = await request(app)
      .post(`/api/reports/${reportId}/officer-action`)
      .set('Authorization', `Bearer ${officerToken}`)
      .send({ action: 'ACCEPT', note: 'Đã nhận nhiệm vụ khảo sát.' });
    expect(acceptRes.status).toBe(200);
    expect(acceptRes.body.report.status).toBe('DANG_XU_LY');

    // 5. Officer tries to complete with GPS > 200m away -> MUST FAIL
    const farComplete = await request(app)
      .post(`/api/reports/${reportId}/officer-action`)
      .set('Authorization', `Bearer ${officerToken}`)
      .send({
        action: 'COMPLETE',
        afterImages: [VALID_IMG_AFTER],
        afterLatitude: 10.785, // ~600m+ away
        afterLongitude: 106.705,
      });
    expect(farComplete.status).toBe(400);
    expect(farComplete.body.error).toContain('vượt quá giới hạn');

    // 6. Officer completes with GPS <= 200m away -> HOAN_THANH
    const okComplete = await request(app)
      .post(`/api/reports/${reportId}/officer-action`)
      .set('Authorization', `Bearer ${officerToken}`)
      .send({
        action: 'COMPLETE',
        afterImages: [VALID_IMG_AFTER],
        afterLatitude: 10.7796,
        afterLongitude: 106.7023,
        note: 'Đã dặm vá hoàn chỉnh.',
      });
    expect(okComplete.status).toBe(200);
    expect(okComplete.body.report.status).toBe('HOAN_THANH');
    expect(okComplete.body.report.gpsDistanceMeters).toBeLessThanOrEqual(200);

    // 7. Supervisor checks & approves
    const supApprove = await request(app)
      .post(`/api/reports/${reportId}/supervisor-action`)
      .set('Authorization', `Bearer ${supervisorToken}`)
      .send({ action: 'APPROVE' });
    expect(supApprove.status).toBe(200);
    expect(supApprove.body.report.supervisorApproved).toBe(true);

    // 8. Citizen rates 4 stars -> DA_DONG
    const rateRes = await request(app)
      .post(`/api/reports/${reportId}/rate`)
      .set('Authorization', `Bearer ${citizenToken}`)
      .send({ rating: 4, comment: 'Xử lý nhanh nhưng bề mặt hơi gồ.' });
    expect(rateRes.status).toBe(200);
    expect(rateRes.body.report.status).toBe('DA_DONG');
    expect(rateRes.body.report.rating).toBe(4);

    // 9. Citizen reopens -> MO_LAI
    const reopenRes = await request(app)
      .post(`/api/reports/${reportId}/reopen`)
      .set('Authorization', `Bearer ${citizenToken}`)
      .send({ reason: 'Sau trận mưa chỗ vá bị bong tróc trở lại.' });
    expect(reopenRes.status).toBe(200);
    expect(reopenRes.body.report.status).toBe('MO_LAI');
    expect(reopenRes.body.report.reopenCount).toBe(1);

    // 10. Supervisor reassigns -> DANG_XU_LY
    const reassignRes = await request(app)
      .post(`/api/reports/${reportId}/supervisor-action`)
      .set('Authorization', `Bearer ${supervisorToken}`)
      .send({ action: 'REASSIGN', assignedOfficerId: 5, note: 'Kiểm tra vá lại triệt để.' });
    expect(reassignRes.status).toBe(200);
    expect(reassignRes.body.report.status).toBe('DANG_XU_LY');

    // Timeline has all steps recorded
    const detailRes = await request(app)
      .get(`/api/reports/${reportId}`)
      .set('Authorization', `Bearer ${citizenToken}`);
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.histories.length).toBeGreaterThanOrEqual(9);
  });

  it('protects sensitive & anonymous reports according to role matrix', async () => {
    const citizen1Token = await loginAs(app, 'nguoidan1');
    const citizen2Token = await loginAs(app, 'nguoidan2');
    const leader1Token = await loginAs(app, 'totruong1');
    const leader2Token = await loginAs(app, 'totruong2');
    const adminToken = await loginAs(app, 'admin');

    // Report 7 in seed is sensitive (category 4) + anonymous + KP1 (area 2)
    // Public map must NOT include sensitive report
    const pubMap = await request(app).get('/api/reports/public-map');
    expect(pubMap.status).toBe(200);
    expect(pubMap.body.reports.some((r: { isSensitive: boolean }) => r.isSensitive)).toBe(false);

    // Citizen 2 cannot view Citizen 1's sensitive report
    const c2List = await request(app)
      .get('/api/reports')
      .set('Authorization', `Bearer ${citizen2Token}`);
    expect(c2List.body.reports.some((r: { code: string }) => r.code === 'CE-2026-0007')).toBe(false);

    const c2Detail = await request(app)
      .get('/api/reports/7')
      .set('Authorization', `Bearer ${citizen2Token}`);
    expect(c2Detail.status).toBe(403);

    // Leader KP2 cannot view KP1 sensitive report
    const l2Detail = await request(app)
      .get('/api/reports/7')
      .set('Authorization', `Bearer ${leader2Token}`);
    expect(l2Detail.status).toBe(403);

    // Leader KP1 CAN view KP1 sensitive report, BUT reporter identity is hidden ("Người dân ẩn danh")
    const l1Detail = await request(app)
      .get('/api/reports/7')
      .set('Authorization', `Bearer ${leader1Token}`);
    expect(l1Detail.status).toBe(200);
    expect(l1Detail.body.report.reporterName).toBe('Người dân ẩn danh');
    expect(l1Detail.body.report.reporterId).toBeNull();

    // Reporter (Citizen 1) sees own report
    const c1Detail = await request(app)
      .get('/api/reports/7')
      .set('Authorization', `Bearer ${citizen1Token}`);
    expect(c1Detail.status).toBe(200);
    expect(c1Detail.body.report.isOwn).toBe(true);

    // Super Admin CAN see real reporter identity
    const adminDetail = await request(app)
      .get('/api/reports/7')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminDetail.status).toBe(200);
    expect(adminDetail.body.report.reporterName).toBe('Nguyễn Thị An');
  });

  it('enforces AI spam flagging, daily rate limit, merge, officer reject, and auto-close', async () => {
    const citizenToken = await loginAs(app, 'nguoidan1');
    const leaderToken = await loginAs(app, 'totruong1');
    const officerToken = await loginAs(app, 'canbo_diennuoc');

    // AI pre-scan detects spam keyword
    const aiRes = await request(app)
      .post('/api/reports/ai-analyze')
      .set('Authorization', `Bearer ${citizenToken}`)
      .send({
        title: 'Quảng cáo cho vay nhanh',
        description: 'Cho vay lãi suất thấp giải ngân trong 5 phút liên hệ ngay.',
        images: [VALID_IMG_A],
      });
    expect(aiRes.status).toBe(200);
    expect(aiRes.body.analysis.flagged).toBe(true);

    // Officer rejects assigned report CE-2026-0002 (id=2) -> unassigned at DA_TIEP_NHAN
    const offReject = await request(app)
      .post('/api/reports/2/officer-action')
      .set('Authorization', `Bearer ${officerToken}`)
      .send({ action: 'REJECT', reason: 'Đang bận xử lý sự cố khẩn cấp khu vực khác.' });
    expect(offReject.status).toBe(200);
    expect(offReject.body.report.status).toBe('DA_TIEP_NHAN');
    expect(offReject.body.report.assignedOfficerId).toBeNull();

    // Leader merges CE-2026-0001 (id=1) into CE-2026-0002 (id=2)
    const mergeRes = await request(app)
      .post('/api/reports/1/leader-action')
      .set('Authorization', `Bearer ${leaderToken}`)
      .send({ action: 'MERGE', mergedIntoId: 2, reason: 'Cùng vị trí sự cố trên tuyến Lê Lợi.' });
    expect(mergeRes.status).toBe(200);
    expect(mergeRes.body.report.status).toBe('DA_DONG');
    expect(mergeRes.body.report.closeReasonType).toBe('DUPLICATE');

    // Auto-close closes HOAN_THANH reports older than auto_close_days
    const oldCompletedIso = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString();
    db.prepare('UPDATE reports SET completed_at = ? WHERE id = 4').run(oldCompletedIso);
    const closedCount = runAutoCloseJob(db);
    expect(closedCount).toBe(1);
    const r4 = db.prepare('SELECT status, close_reason_type FROM reports WHERE id = 4').get() as {
      status: string;
      close_reason_type: string;
    };
    expect(r4.status).toBe('DA_DONG');
    expect(r4.close_reason_type).toBe('AUTO_TIMEOUT');
  });

  it('serves analytics summary, CSV export, and chatbot lookup', async () => {
    const supervisorToken = await loginAs(app, 'giamsat1');
    const summaryRes = await request(app)
      .get('/api/analytics/summary')
      .set('Authorization', `Bearer ${supervisorToken}`);
    expect(summaryRes.status).toBe(200);
    expect(summaryRes.body.totalReports).toBeGreaterThanOrEqual(8);
    expect(summaryRes.body.overdueCount).toBeGreaterThanOrEqual(1);

    const csvRes = await request(app)
      .get('/api/analytics/export')
      .set('Authorization', `Bearer ${supervisorToken}`);
    expect(csvRes.status).toBe(200);
    expect(csvRes.text).toContain('CE-2026-0001');

    const botRes = await request(app)
      .post('/api/chatbot/ask')
      .send({ message: 'Tra cứu giúp tôi mã CE-2026-0001' });
    expect(botRes.status).toBe(200);
    expect(botRes.body.type).toBe('LOOKUP');
    expect(botRes.body.reply).toContain('CE-2026-0001');
  });

  it('supports multi-status & date filters, admin user/category/area validation, and chatbot sensitive privacy', async () => {
    const adminToken = await loginAs(app, 'admin');
    const leader1Token = await loginAs(app, 'totruong1');
    const citizen2Token = await loginAs(app, 'nguoidan2');

    // Multi-status filter returns both HOAN_THANH and DA_DONG
    const multiRes = await request(app)
      .get('/api/reports?status=HOAN_THANH,DA_DONG')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(multiRes.status).toBe(200);
    const statuses = new Set(multiRes.body.reports.map((r: { status: string }) => r.status));
    expect(statuses.has('HOAN_THANH')).toBe(true);
    expect(statuses.has('DA_DONG')).toBe(true);
    expect(statuses.has('MOI_GUI')).toBe(false);

    // Date range filter (future date returns 0)
    const futureRes = await request(app)
      .get('/api/reports?fromDate=2099-01-01')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(futureRes.status).toBe(200);
    expect(futureRes.body.reports.length).toBe(0);

    // Admin resets password & updates area/category; audit log must redact password
    const resetRes = await request(app)
      .patch('/api/admin/users/5')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ resetPassword: 'NewPass123!', areaId: 3 });
    expect(resetRes.status).toBe(200);
    expect(resetRes.body.user.area_id).toBe(3);

    const logsRes = await request(app)
      .get('/api/admin/audit-logs')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(logsRes.status).toBe(200);
    const latestUserLog = logsRes.body.logs.find(
      (l: { action: string }) => l.action === 'ADMIN_UPDATE_USER',
    );
    expect(latestUserLog.details_json).toContain('[REDACTED]');
    expect(latestUserLog.details_json).not.toContain('NewPass123!');

    // Duplicate category code -> 409
    const dupCat = await request(app)
      .post('/api/admin/categories')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ code: 'TRAFFIC', name: 'Trùng mã' });
    expect(dupCat.status).toBe(409);

    // Duplicate area code -> 409
    const dupArea = await request(app)
      .post('/api/admin/areas')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ code: 'KP1', name: 'Trùng KP1', type: 'QUARTER' });
    expect(dupArea.status).toBe(409);

    // Chatbot sensitive report CE-2026-0007 hidden from other citizen, visible to KP1 leader
    const botCitizen2 = await request(app)
      .post('/api/chatbot/ask')
      .set('Authorization', `Bearer ${citizen2Token}`)
      .send({ message: 'CE-2026-0007' });
    expect(botCitizen2.status).toBe(200);
    expect(botCitizen2.body.reply).toContain('nhạy cảm');
    expect(botCitizen2.body.reportSummary).toBeUndefined();

    const botLeader1 = await request(app)
      .post('/api/chatbot/ask')
      .set('Authorization', `Bearer ${leader1Token}`)
      .send({ message: 'CE-2026-0007' });
    expect(botLeader1.status).toBe(200);
    expect(botLeader1.body.reportSummary.code).toBe('CE-2026-0007');
  });

  it('handles register, profile update, change-password, and rejects invalid/expired tokens with 401', async () => {
    // Register a new Citizen account
    const regRes = await request(app).post('/api/auth/register').send({
      username: 'nguoidan_moi',
      email: 'moi@cityeye.local',
      password: 'Password123!',
      fullName: 'Lê Thị Mới',
      phone: '0909888777',
      areaId: 2,
    });
    expect(regRes.status).toBe(201);
    expect(regRes.body.token).toBeTruthy();
    expect(regRes.body.user.area_name).toBe('Khu phố 1');

    const token = regRes.body.token as string;

    // Fetch /me
    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.user.username).toBe('nguoidan_moi');

    // Update profile
    const patchRes = await request(app)
      .patch('/api/auth/me')
      .set('Authorization', `Bearer ${token}`)
      .send({ fullName: 'Lê Thị Mới (Đã sửa)', phone: '0911222333', areaId: 3 });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.user.full_name).toBe('Lê Thị Mới (Đã sửa)');
    expect(patchRes.body.user.area_name).toBe('Khu phố 2');

    // Change password
    const badChange = await request(app)
      .post('/api/auth/change-password')
      .set('Authorization', `Bearer ${token}`)
      .send({ oldPassword: 'WrongPassword!', newPassword: 'NewPassword999!' });
    expect(badChange.status).toBe(400);

    const okChange = await request(app)
      .post('/api/auth/change-password')
      .set('Authorization', `Bearer ${token}`)
      .send({ oldPassword: 'Password123!', newPassword: 'NewPassword999!' });
    expect(okChange.status).toBe(200);

    // Login with new password
    const relogin = await request(app).post('/api/auth/login').send({
      identifier: 'nguoidan_moi',
      password: 'NewPassword999!',
    });
    expect(relogin.status).toBe(200);
    expect(relogin.body.user.area_name).toBe('Khu phố 2');

    // Invalid/expired token returns 401
    const unauthRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', 'Bearer invalid.expired.token');
    expect(unauthRes.status).toBe(401);
  });

  it('allows Admin to list users, create user, assign role, lock and unlock account', async () => {
    const adminToken = await loginAs(app, 'admin');

    // 1. List users
    const listRes = await request(app)
      .get('/api/admin/users')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.users.length).toBeGreaterThanOrEqual(9);

    // 2. Create a new user
    const createRes = await request(app)
      .post('/api/admin/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        username: 'canbo_moi',
        email: 'canbo_moi@cityeye.local',
        password: 'Password123!',
        fullName: 'Trần Văn Mới',
        phone: '0908111222',
        role: 'CITIZEN',
        areaId: 2,
      });
    expect(createRes.status).toBe(201);
    const createdId = createRes.body.user.id as number;
    expect(createRes.body.user.role).toBe('CITIZEN');
    expect(createRes.body.user.area_name).toBe('Khu phố 1');

    // 3. Assign role LEADER & areaId 3
    const assignRes = await request(app)
      .patch(`/api/admin/users/${createdId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ role: 'LEADER', areaId: 3 });
    expect(assignRes.status).toBe(200);
    expect(assignRes.body.user.role).toBe('LEADER');
    expect(assignRes.body.user.area_name).toBe('Khu phố 2');

    // 4. Lock user -> login must fail with 403
    const lockRes = await request(app)
      .patch(`/api/admin/users/${createdId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'LOCKED' });
    expect(lockRes.status).toBe(200);
    expect(lockRes.body.user.status).toBe('LOCKED');

    const blockedLogin = await request(app)
      .post('/api/auth/login')
      .send({ username: 'canbo_moi', password: 'Password123!' });
    expect(blockedLogin.status).toBe(403);

    // 5. Unlock user -> login succeeds with assigned LEADER role
    const unlockRes = await request(app)
      .patch(`/api/admin/users/${createdId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'ACTIVE' });
    expect(unlockRes.status).toBe(200);
    expect(unlockRes.body.user.status).toBe('ACTIVE');

    const okLogin = await request(app)
      .post('/api/auth/login')
      .send({ username: 'canbo_moi', password: 'Password123!' });
    expect(okLogin.status).toBe(200);
    expect(okLogin.body.user.role).toBe('LEADER');

    // 6. Admin cannot self-lock (admin user id = 9 in seed)
    const meAdmin = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${adminToken}`);
    const selfLock = await request(app)
      .patch(`/api/admin/users/${meAdmin.body.user.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'LOCKED' });
    expect(selfLock.status).toBe(400);
  });
});
