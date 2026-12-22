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
});
