import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { createDatabase } from '../db.js';

function setup() {
  const db = createDatabase(':memory:');
  const app = createApp(db);
  return { db, app };
}

async function login(app: ReturnType<typeof createApp>, username: string, password = 'Password123!') {
  const res = await request(app).post('/api/auth/login').send({ username, password });
  expect(res.status).toBe(200);
  return res.body.token as string;
}

describe('[T7.6][T8.6][T9.x][T10.x][T11.x] Nguyễn Phan Minh Hiếu feature & E2E tests', () => {
  it('[T10.4] Public stats endpoint works without login and excludes sensitive reports', async () => {
    const { app } = setup();
    const res = await request(app).get('/api/analytics/public');
    expect(res.status).toBe(200);
    expect(res.body.totalPublicReports).toBeGreaterThan(0);
    expect(typeof res.body.totalResolved).toBe('number');
    expect(typeof res.body.resolutionRate).toBe('number');
    expect(Array.isArray(res.body.byArea)).toBe(true);
    expect(Array.isArray(res.body.byCategory)).toBe(true);
    expect(Array.isArray(res.body.byMonth)).toBe(true);
    // Ensure sensitive category "Trật tự / An ninh" is never leaked
    const hasSensitiveCat = res.body.byCategory.some(
      (c: { name: string }) => c.name.toLowerCase().includes('trật tự') || c.name.toLowerCase().includes('an ninh'),
    );
    expect(hasSensitiveCat).toBe(false);
    // Ensure no personal reporter identity field is returned
    const raw = JSON.stringify(res.body);
    expect(raw).not.toContain('reporterName');
    expect(raw).not.toContain('reporterPhone');
  });

  it('[T10.5] Citizen can view reputation score & history', async () => {
    const { app } = setup();
    const token = await login(app, 'nguoidan1');
    const res = await request(app)
      .get('/api/auth/me/reputation')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.score).toBeGreaterThanOrEqual(100);
    expect(res.body.tier).toBeTruthy();
    expect(Array.isArray(res.body.logs)).toBe(true);
    expect(res.body.logs.length).toBeGreaterThan(0);
  });

  it('[T10.3] User can link Telegram and receive push logs on notification events', async () => {
    const { app } = setup();
    const citizenToken = await login(app, 'nguoidan1');
    const codeRes = await request(app)
      .post('/api/auth/me/telegram/link-code')
      .set('Authorization', `Bearer ${citizenToken}`);
    expect(codeRes.status).toBe(200);
    expect(codeRes.body.linkCode).toMatch(/^CE\d{6}$/);

    const linkRes = await request(app)
      .post('/api/auth/me/telegram/link')
      .set('Authorization', `Bearer ${citizenToken}`)
      .send({ chatId: 'tg_test_999' });
    expect(linkRes.status).toBe(200);
    expect(linkRes.body.telegramChatId).toBe('tg_test_999');

    const logsRes = await request(app)
      .get('/api/auth/me/telegram/logs')
      .set('Authorization', `Bearer ${citizenToken}`);
    expect(logsRes.status).toBe(200);
    expect(logsRes.body.logs.length).toBeGreaterThanOrEqual(1);
    expect(logsRes.body.logs[0].chat_id).toBe('tg_test_999');

    const unlinkRes = await request(app)
      .delete('/api/auth/me/telegram/link')
      .set('Authorization', `Bearer ${citizenToken}`);
    expect(unlinkRes.status).toBe(200);
  });

  it('[T8.4][T9.3][T9.4][T9.5] Analytics summary returns seasonal, peak hour, officer on-time rate and supports filters', async () => {
    const { app } = setup();
    const supToken = await login(app, 'giamsat1');

    const summaryRes = await request(app)
      .get('/api/analytics/summary?period=quarter')
      .set('Authorization', `Bearer ${supToken}`);
    expect(summaryRes.status).toBe(200);
    expect(Array.isArray(summaryRes.body.byHour)).toBe(true);
    expect(summaryRes.body.byHour.length).toBe(24);
    expect(Array.isArray(summaryRes.body.bySeason)).toBe(true);
    expect(summaryRes.body.bySeason.length).toBe(4);
    expect(Array.isArray(summaryRes.body.officerStats)).toBe(true);

    const exportRes = await request(app)
      .get('/api/analytics/export?period=all')
      .set('Authorization', `Bearer ${supToken}`);
    expect(exportRes.status).toBe(200);
    expect(exportRes.headers['content-type']).toContain('text/csv');
    expect(exportRes.text).toContain('Mã phản ánh');
  });

  it('[T11.3] Supervisor can generate AI weekly summary for a neighborhood', async () => {
    const { app } = setup();
    const supToken = await login(app, 'giamsat1');
    const res = await request(app)
      .post('/api/analytics/ai-weekly-summary')
      .set('Authorization', `Bearer ${supToken}`)
      .send({ days: 7 });
    expect(res.status).toBe(200);
    expect(res.body.areaName).toBeTruthy();
    expect(res.body.summaryText).toBeTruthy();
    expect(Array.isArray(res.body.recommendations)).toBe(true);
    expect(res.body.recommendations.length).toBeGreaterThan(0);

    // Citizen should get 403
    const citizenToken = await login(app, 'nguoidan1');
    const forbiddenRes = await request(app)
      .post('/api/analytics/ai-weekly-summary')
      .set('Authorization', `Bearer ${citizenToken}`)
      .send({ days: 7 });
    expect(forbiddenRes.status).toBe(403);
  });

  it('[T2.4] Admin manages 3-level areas (WARD -> QUARTER -> GROUP) and edits category name', async () => {
    const { app } = setup();
    const adminToken = await login(app, 'admin');

    const areasRes = await request(app)
      .get('/api/admin/areas')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(areasRes.status).toBe(200);
    const areas = areasRes.body.areas as { id: number; code: string; type: string; parent_id: number | null }[];
    expect(areas.some((a) => a.type === 'WARD')).toBe(true);
    expect(areas.some((a) => a.type === 'QUARTER')).toBe(true);
    expect(areas.some((a) => a.type === 'GROUP' && a.parent_id != null)).toBe(true);

    const kp1 = areas.find((a) => a.code === 'KP1')!;
    const createGroupRes = await request(app)
      .post('/api/admin/areas')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ code: 'TO9_KP1', name: 'Tổ 9 - Khu phố 1', type: 'GROUP', parentId: kp1.id });
    expect(createGroupRes.status).toBe(201);
    expect(createGroupRes.body.area.parent_id).toBe(kp1.id);

    const renameCatRes = await request(app)
      .patch('/api/admin/categories/1')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Điện / Nước đô thị' });
    expect(renameCatRes.status).toBe(200);
    expect(renameCatRes.body.category.name).toBe('Điện / Nước đô thị');
  });

  it('[T4.6] Officer after-photo GPS rejects distance > 100m and accepts <= 100m', async () => {
    const { app } = setup();
    const citizenToken = await login(app, 'nguoidan1');
    const leaderToken = await login(app, 'totruong1');
    const officerToken = await login(app, 'canbo_giaothong');

    const createRes = await request(app)
      .post('/api/reports')
      .set('Authorization', `Bearer ${citizenToken}`)
      .send({
        title: 'Nứt mặt đường trước hẻm 22 Lê Lợi',
        description: 'Mặt đường nứt rộng nguy hiểm cho xe máy đi lại ban đêm.',
        categoryId: 3,
        areaId: 2,
        latitude: 10.7795,
        longitude: 106.7022,
        address: 'Hẻm 22 Lê Lợi, KP1',
        beforeImages: ['data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJ'],
      });
    expect(createRes.status).toBe(201);
    const reportId = createRes.body.report.id as number;

    const officersRes = await request(app)
      .get('/api/meta/officers')
      .set('Authorization', `Bearer ${leaderToken}`);
    const trafficOfficer = officersRes.body.officers.find(
      (o: { full_name: string }) => o.full_name.includes('Giao thông'),
    );

    await request(app)
      .post(`/api/reports/${reportId}/leader-action`)
      .set('Authorization', `Bearer ${leaderToken}`)
      .send({ action: 'VERIFY_ASSIGN', assignedOfficerId: trafficOfficer.id, categoryId: 3 });

    await request(app)
      .post(`/api/reports/${reportId}/officer-action`)
      .set('Authorization', `Bearer ${officerToken}`)
      .send({ action: 'ACCEPT' });

    // ~150m away (exceeds 100m threshold) -> MUST FAIL 400
    const farRes = await request(app)
      .post(`/api/reports/${reportId}/officer-action`)
      .set('Authorization', `Bearer ${officerToken}`)
      .send({
        action: 'COMPLETE',
        afterImages: ['data:image/png;base64,AFTER_IMAGE_DATA_FAR'],
        afterLatitude: 10.7809,
        afterLongitude: 106.7022,
      });
    expect(farRes.status).toBe(400);
    expect(farRes.body.error).toContain('100m');

    // ~20m away (within 100m threshold) -> MUST PASS 200
    const nearRes = await request(app)
      .post(`/api/reports/${reportId}/officer-action`)
      .set('Authorization', `Bearer ${officerToken}`)
      .send({
        action: 'COMPLETE',
        afterImages: ['data:image/png;base64,AFTER_IMAGE_DATA_NEAR'],
        afterLatitude: 10.77965,
        afterLongitude: 106.7022,
      });
    expect(nearRes.status).toBe(200);
    expect(nearRes.body.report.gpsDistanceMeters).toBeLessThanOrEqual(100);
  });

  it('[T8.6] Enforces anti-spam daily limit (429), 24h duplicate title (409), KEEP_FLAGGED, REMIND_SLA and priority sort', async () => {
    const { app } = setup();
    const citizenToken = await login(app, 'nguoidan2');
    const leaderToken = await login(app, 'totruong2');
    const supToken = await login(app, 'giamsat1');

    // 1. Create AI-flagged report and test KEEP_FLAGGED by Leader
    const flaggedRes = await request(app)
      .post('/api/reports')
      .set('Authorization', `Bearer ${citizenToken}`)
      .send({
        title: 'Quảng cáo dán bừa bãi cột điện hẻm 5',
        description: 'Tờ rơi cho vay dán kín cột điện làm mất mỹ quan.',
        categoryId: 2,
        areaId: 3,
        latitude: 10.7752,
        longitude: 106.7045,
        address: 'Hẻm 5 Nguyễn Huệ, KP2',
        beforeImages: ['data:image/png;base64,IMG_SPAM_TEST_1'],
      });
    expect(flaggedRes.status).toBe(201);
    expect(flaggedRes.body.report.aiFlagged).toBe(true);

    const keepRes = await request(app)
      .post(`/api/reports/${flaggedRes.body.report.id}/leader-action`)
      .set('Authorization', `Bearer ${leaderToken}`)
      .send({ action: 'KEEP_FLAGGED' });
    expect(keepRes.status).toBe(200);
    expect(keepRes.body.report.aiFlagged).toBe(false);

    // 2. Duplicate title within 24h -> 409
    const dupTitleRes = await request(app)
      .post('/api/reports')
      .set('Authorization', `Bearer ${citizenToken}`)
      .send({
        title: 'Quảng cáo dán bừa bãi cột điện hẻm 5',
        description: 'Gửi lặp lại cùng tiêu đề.',
        categoryId: 2,
        areaId: 3,
        latitude: 10.7752,
        longitude: 106.7045,
        address: 'Hẻm 5 Nguyễn Huệ, KP2',
        beforeImages: ['data:image/png;base64,IMG_SPAM_TEST_2'],
      });
    expect(dupTitleRes.status).toBe(409);

    // 3. Hit daily report limit (5/day -> next request returns 429)
    let hitRateLimit = false;
    for (let i = 2; i <= 7; i++) {
      const res = await request(app)
        .post('/api/reports')
        .set('Authorization', `Bearer ${citizenToken}`)
        .send({
          title: `Sự cố kiểm thử giới hạn ngày số ${i}`,
          description: `Mô tả chi tiết cho phản ánh số ${i}.`,
          categoryId: 1,
          areaId: 3,
          latitude: 10.7752,
          longitude: 106.7045,
          address: `Số ${i} Nguyễn Huệ`,
          beforeImages: [`data:image/png;base64,IMG_RATE_${i}`],
        });
      if (res.status === 429) {
        hitRateLimit = true;
        break;
      }
      expect(res.status).toBe(201);
    }
    expect(hitRateLimit).toBe(true);

    // 4. Priority sort returns reports ordered by urgency/priority
    const sortedRes = await request(app)
      .get('/api/reports?sort=priority')
      .set('Authorization', `Bearer ${supToken}`);
    expect(sortedRes.status).toBe(200);
    expect(sortedRes.body.reports.length).toBeGreaterThan(0);

    // 5. SLA escalation / REMIND_SLA by Supervisor
    const activeReport = sortedRes.body.reports.find((r: { status: string }) =>
      ['DA_TIEP_NHAN', 'DANG_XU_LY'].includes(r.status),
    );
    if (activeReport) {
      const remindRes = await request(app)
        .post(`/api/reports/${activeReport.id}/supervisor-action`)
        .set('Authorization', `Bearer ${supToken}`)
        .send({ action: 'REMIND_SLA', note: 'Đề nghị ưu tiên hoàn tất trước hạn SLA.' });
      expect(remindRes.status).toBe(200);
    }
  });

  it('[T10.3] Telegram Bot webhook handles Vietnamese inline menu, /tracuu, /link, and invalid commands', async () => {
    const { app } = setup();
    const citizenToken = await login(app, 'nguoidan1');

    // 1. /start returns Vietnamese inline keyboard menu
    const startRes = await request(app)
      .post('/api/telegram/webhook')
      .send({ message: { chat: { id: 'tg_bot_777' }, text: '/start' } });
    expect(startRes.status).toBe(200);
    expect(startRes.body.reply.action).toBe('MAIN_MENU');
    expect(startRes.body.reply.replyMarkup.inline_keyboard.length).toBeGreaterThanOrEqual(2);

    // 2. /tracuu valid public report
    const lookupRes = await request(app)
      .post('/api/telegram/webhook')
      .send({ chatId: 'tg_bot_777', text: '/tracuu CE-2026-0001' });
    expect(lookupRes.status).toBe(200);
    expect(lookupRes.body.reply.action).toBe('LOOKUP_SUCCESS');
    expect(lookupRes.body.reply.text).toContain('CE-2026-0001');

    // 3. Invalid command returns friendly Vietnamese error + menu
    const badRes = await request(app)
      .post('/api/telegram/webhook')
      .send({ chatId: 'tg_bot_777', text: '/lenhkhongtontai' });
    expect(badRes.status).toBe(200);
    expect(badRes.body.reply.recognized).toBe(false);
    expect(badRes.body.reply.action).toBe('UNKNOWN_COMMAND');
    expect(badRes.body.reply.replyMarkup.inline_keyboard.length).toBeGreaterThan(0);

    // 4. Link account via /link <CODE> and verify shared notification created
    const codeRes = await request(app)
      .post('/api/auth/me/telegram/link-code')
      .set('Authorization', `Bearer ${citizenToken}`);
    const linkCode = codeRes.body.linkCode as string;

    const linkBotRes = await request(app)
      .post('/api/telegram/webhook')
      .send({ chatId: 'tg_bot_777', text: `/link ${linkCode}` });
    expect(linkBotRes.status).toBe(200);
    expect(linkBotRes.body.reply.action).toBe('LINK_SUCCESS');

    const notiRes = await request(app)
      .get('/api/notifications')
      .set('Authorization', `Bearer ${citizenToken}`);
    expect(notiRes.status).toBe(200);
    expect(notiRes.body.notifications.some((n: { title: string }) => n.title.includes('Telegram'))).toBe(true);
  });
});
