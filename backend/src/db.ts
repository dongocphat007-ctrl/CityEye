import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import type { DatabaseSync as DatabaseSyncType } from 'node:sqlite';
import { hashPassword } from './utils/auth.js';
import { computeImageHash } from './utils/ai.js';

const require = createRequire(import.meta.url);
const { DatabaseSync } = require('node:sqlite') as typeof import('node:sqlite');

function svgDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.trim())}`;
}

const SAMPLE_IMAGES = {
  potholeBefore: svgDataUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 200"><rect width="320" height="200" fill="#64748b"/><rect y="120" width="320" height="80" fill="#475569"/><ellipse cx="160" cy="145" rx="68" ry="26" fill="#1e293b" stroke="#cbd5e1" stroke-width="3"/><ellipse cx="155" cy="148" rx="45" ry="14" fill="#0f172a"/><text x="16" y="34" fill="#f8fafc" font-family="sans-serif" font-size="14" font-weight="bold">Ổ gà mặt đường - Ảnh hiện trường</text></svg>`),
  potholeAfter: svgDataUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 200"><rect width="320" height="200" fill="#64748b"/><rect y="120" width="320" height="80" fill="#475569"/><ellipse cx="160" cy="145" rx="68" ry="24" fill="#334155" stroke="#22c55e" stroke-width="3"/><text x="16" y="34" fill="#bbf7d0" font-family="sans-serif" font-size="14" font-weight="bold">Đã thảm nhựa hoàn chỉnh - Ảnh sau xử lý</text></svg>`),
  trashBefore: svgDataUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 200"><rect width="320" height="200" fill="#e2e8f0"/><rect y="140" width="320" height="60" fill="#94a3b8"/><circle cx="110" cy="135" r="24" fill="#4d7c0f"/><circle cx="150" cy="128" r="28" fill="#65a30d"/><circle cx="195" cy="138" r="22" fill="#3f6212"/><rect x="125" y="105" width="40" height="35" rx="4" fill="#b45309"/><text x="16" y="32" fill="#0f172a" font-family="sans-serif" font-size="14" font-weight="bold">Điểm tập kết rác tự phát</text></svg>`),
  lightBefore: svgDataUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 200"><rect width="320" height="200" fill="#0f172a"/><rect x="154" y="45" width="12" height="145" fill="#475569"/><path d="M160 45 L210 45" stroke="#475569" stroke-width="8"/><circle cx="212" cy="52" r="10" fill="#334155"/><text x="16" y="32" fill="#f8fafc" font-family="sans-serif" font-size="14" font-weight="bold">Đèn đường tắt tối khu dân cư</text></svg>`),
  waterBefore: svgDataUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 200"><rect width="320" height="200" fill="#cbd5e1"/><rect y="125" width="320" height="75" fill="#64748b"/><ellipse cx="160" cy="160" rx="95" ry="22" fill="#0284c7" opacity="0.75"/><path d="M150 125 Q160 85 170 125" fill="#38bdf8"/><text x="16" y="32" fill="#0f172a" font-family="sans-serif" font-size="14" font-weight="bold">Rò rỉ ống cấp nước vỉa hè</text></svg>`),
  orderBefore: svgDataUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 200"><rect width="320" height="200" fill="#1e1b4b"/><rect x="40" y="70" width="240" height="90" rx="8" fill="#312e81"/><text x="60" y="120" fill="#e0e7ff" font-family="sans-serif" font-size="15" font-weight="bold">Phản ánh trật tự ban đêm (Nhạy cảm)</text></svg>`),
};

export function createDatabase(dbPath?: string): DatabaseSyncType {
  const resolvedPath = dbPath ?? path.resolve(process.cwd(), 'data', 'cityeye.db');
  if (resolvedPath !== ':memory:') {
    fs.mkdirSync(path.dirname(resolvedPath), { recursive: true });
  }
  const db = new DatabaseSync(resolvedPath);
  db.exec('PRAGMA foreign_keys = ON;');
  if (resolvedPath !== ':memory:') {
    db.exec('PRAGMA journal_mode = WAL;');
  }

  db.exec(`
    CREATE TABLE IF NOT EXISTS areas (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      type TEXT NOT NULL CHECK(type IN ('WARD', 'QUARTER', 'GROUP')),
      parent_id INTEGER REFERENCES areas(id),
      center_lat REAL NOT NULL,
      center_lng REAL NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      description TEXT,
      sla_days INTEGER NOT NULL DEFAULT 2,
      is_sensitive INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      color TEXT NOT NULL DEFAULT '#0ea5e9',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      full_name TEXT NOT NULL,
      phone TEXT,
      role TEXT NOT NULL CHECK(role IN ('CITIZEN', 'LEADER', 'OFFICER', 'SUPERVISOR', 'ADMIN')),
      area_id INTEGER REFERENCES areas(id),
      category_id INTEGER REFERENCES categories(id),
      is_super_admin INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK(status IN ('ACTIVE', 'LOCKED', 'PENDING')),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS system_configs (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      description TEXT,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS reports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      category_id INTEGER NOT NULL REFERENCES categories(id),
      area_id INTEGER NOT NULL REFERENCES areas(id),
      reporter_id INTEGER NOT NULL REFERENCES users(id),
      is_anonymous INTEGER NOT NULL DEFAULT 0,
      is_sensitive INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL CHECK(status IN ('MOI_GUI', 'DA_TIEP_NHAN', 'DANG_XU_LY', 'HOAN_THANH', 'DA_DONG', 'MO_LAI')),
      needs_supplement INTEGER NOT NULL DEFAULT 0,
      close_reason_type TEXT CHECK(close_reason_type IN ('NORMAL', 'REJECTED', 'DUPLICATE', 'SPAM', 'AUTO_TIMEOUT')),
      close_reason TEXT,
      merged_into_id INTEGER REFERENCES reports(id),
      urgency TEXT NOT NULL DEFAULT 'MEDIUM' CHECK(urgency IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')),
      latitude REAL NOT NULL,
      longitude REAL NOT NULL,
      address TEXT NOT NULL,
      before_images_json TEXT NOT NULL,
      before_image_hashes_json TEXT NOT NULL,
      after_images_json TEXT NOT NULL DEFAULT '[]',
      after_latitude REAL,
      after_longitude REAL,
      gps_distance_meters REAL,
      ai_suggested_category_id INTEGER REFERENCES categories(id),
      ai_confidence REAL,
      ai_flagged INTEGER NOT NULL DEFAULT 0,
      ai_flag_reason TEXT,
      assigned_officer_id INTEGER REFERENCES users(id),
      accepted_at TEXT,
      sla_deadline_at TEXT,
      completed_at TEXT,
      supervisor_approved INTEGER NOT NULL DEFAULT 0,
      closed_at TEXT,
      reopen_count INTEGER NOT NULL DEFAULT 0,
      rating INTEGER CHECK(rating IS NULL OR (rating >= 1 AND rating <= 5)),
      rating_comment TEXT,
      me_too_count INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_reports_status ON reports(status);
    CREATE INDEX IF NOT EXISTS idx_reports_area ON reports(area_id);
    CREATE INDEX IF NOT EXISTS idx_reports_category ON reports(category_id);
    CREATE INDEX IF NOT EXISTS idx_reports_reporter ON reports(reporter_id);
    CREATE INDEX IF NOT EXISTS idx_reports_officer ON reports(assigned_officer_id);

    CREATE TABLE IF NOT EXISTS report_histories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      report_id INTEGER NOT NULL REFERENCES reports(id) ON DELETE CASCADE,
      actor_id INTEGER REFERENCES users(id),
      actor_role TEXT NOT NULL,
      action TEXT NOT NULL,
      from_status TEXT,
      to_status TEXT NOT NULL,
      note TEXT,
      metadata_json TEXT,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_histories_report ON report_histories(report_id);

    CREATE TABLE IF NOT EXISTS report_votes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      report_id INTEGER NOT NULL REFERENCES reports(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL,
      UNIQUE(report_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      report_id INTEGER REFERENCES reports(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      type TEXT NOT NULL DEFAULT 'INFO',
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, is_read);

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER REFERENCES users(id),
      action TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT,
      details_json TEXT,
      ip_address TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS chatbot_faqs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      keywords TEXT NOT NULL,
      question TEXT NOT NULL,
      answer TEXT NOT NULL,
      category_hint TEXT,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS reputation_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      report_id INTEGER REFERENCES reports(id) ON DELETE SET NULL,
      delta INTEGER NOT NULL,
      reason TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_reputation_user ON reputation_logs(user_id, created_at);

    CREATE TABLE IF NOT EXISTS telegram_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      report_id INTEGER REFERENCES reports(id) ON DELETE SET NULL,
      chat_id TEXT NOT NULL,
      message TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'SENT',
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_telegram_logs_user ON telegram_logs(user_id, created_at);
  `);

  // Safe incremental column migrations for existing SQLite databases
  const safeAlter = (sql: string) => {
    try {
      db.exec(sql);
    } catch {
      // Column already exists
    }
  };
  safeAlter('ALTER TABLE users ADD COLUMN reputation_score INTEGER NOT NULL DEFAULT 100;');
  safeAlter('ALTER TABLE users ADD COLUMN telegram_chat_id TEXT;');
  safeAlter('ALTER TABLE users ADD COLUMN telegram_link_code TEXT;');

  seedDatabase(db);
  seedGroupAreasIfMissing(db);
  seedReputationLogsIfEmpty(db);
  seedHistoricalTrendReportsIfMissing(db);
  return db;
}

// [T2.4] Ensure 3-level hierarchy (WARD -> QUARTER -> GROUP) exists in areas
function seedGroupAreasIfMissing(db: DatabaseSyncType): void {
  const existingGroup = db
    .prepare(`SELECT id FROM areas WHERE type = 'GROUP' LIMIT 1`)
    .get() as { id: number } | undefined;
  if (existingGroup) return;

  const kp1 = db.prepare(`SELECT id FROM areas WHERE code = 'KP1'`).get() as { id: number } | undefined;
  const kp2 = db.prepare(`SELECT id FROM areas WHERE code = 'KP2'`).get() as { id: number } | undefined;
  if (!kp1) return;

  const now = new Date().toISOString();
  const insertArea = db.prepare(
    `INSERT OR IGNORE INTO areas (code, name, type, parent_id, center_lat, center_lng, created_at)
     VALUES (?, ?, 'GROUP', ?, ?, ?, ?)`,
  );
  insertArea.run('TO1_KP1', 'Tổ 1 - Khu phố 1', kp1.id, 10.7798, 106.7019, now);
  insertArea.run('TO2_KP1', 'Tổ 2 - Khu phố 1', kp1.id, 10.7791, 106.7026, now);
  if (kp2) {
    insertArea.run('TO1_KP2', 'Tổ 1 - Khu phố 2', kp2.id, 10.7755, 106.7041, now);
  }
}

// [T9.3] Seed multi-month historical reports across all 4 seasons & peak hours for trend charts
function seedHistoricalTrendReportsIfMissing(db: DatabaseSyncType): void {
  const exists = db
    .prepare(`SELECT id FROM reports WHERE code = 'CE-2026-0009'`)
    .get() as { id: number } | undefined;
  if (exists) return;

  const citizen = db
    .prepare(`SELECT id FROM users WHERE role = 'CITIZEN' ORDER BY id ASC LIMIT 1`)
    .get() as { id: number } | undefined;
  const kp1 = db.prepare(`SELECT id FROM areas WHERE code = 'KP1'`).get() as { id: number } | undefined;
  const kp2 = db.prepare(`SELECT id FROM areas WHERE code = 'KP2'`).get() as { id: number } | undefined;
  const catElectric = db.prepare(`SELECT id FROM categories WHERE code = 'ELECTRIC_WATER'`).get() as { id: number } | undefined;
  const catSanitation = db.prepare(`SELECT id FROM categories WHERE code = 'SANITATION'`).get() as { id: number } | undefined;
  const catTraffic = db.prepare(`SELECT id FROM categories WHERE code = 'TRAFFIC'`).get() as { id: number } | undefined;
  const offTraffic = db.prepare(`SELECT id FROM users WHERE username = 'canbo_giaothong'`).get() as { id: number } | undefined;
  const offElectric = db.prepare(`SELECT id FROM users WHERE username = 'canbo_diennuoc'`).get() as { id: number } | undefined;
  const offSanitation = db.prepare(`SELECT id FROM users WHERE username = 'canbo_vesinh'`).get() as { id: number } | undefined;

  if (!citizen || !kp1 || !kp2 || !catElectric || !catSanitation || !catTraffic) return;

  const insertReport = db.prepare(
    `INSERT INTO reports (
       code, title, description, category_id, area_id, reporter_id, is_anonymous, is_sensitive,
       status, needs_supplement, close_reason_type, close_reason, merged_into_id, urgency,
       latitude, longitude, address, before_images_json, before_image_hashes_json,
       after_images_json, after_latitude, after_longitude, gps_distance_meters,
       ai_suggested_category_id, ai_confidence, ai_flagged, ai_flag_reason,
       assigned_officer_id, accepted_at, sla_deadline_at, completed_at, supervisor_approved,
       closed_at, reopen_count, rating, rating_comment, me_too_count, created_at, updated_at
     ) VALUES (?, ?, ?, ?, ?, ?, 0, 0, 'DA_DONG', 0, 'NORMAL', 'Đã hoàn tất xử lý đúng hạn.', NULL, ?,
               ?, ?, ?, ?, ?, ?, ?, ?, 15, ?, 0.9, 0, NULL, ?, ?, ?, ?, 1, ?, 0, ?, 'Xử lý nhanh gọn.', ?, ?, ?)`,
  );

  const samples = [
    {
      code: 'CE-2026-0009',
      title: 'Đèn chiếu sáng công viên tắt buổi tối',
      desc: 'Cụm đèn chiếu sáng gần lối đi bộ bị tắt từ 18h.',
      catId: catElectric.id,
      areaId: kp1.id,
      offId: offElectric?.id ?? null,
      urgency: 'MEDIUM',
      lat: 10.7791,
      lng: 106.7019,
      addr: 'Công viên Chi Lăng, Khu phố 1',
      img: SAMPLE_IMAGES.lightBefore,
      created: '2026-02-14T18:30:00.000Z',
      rating: 5,
      meToo: 3,
    },
    {
      code: 'CE-2026-0010',
      title: 'Nắp cống hở trên đường Đồng Khởi',
      desc: 'Nắp cống ven đường bị xê dịch gây nguy hiểm giờ đi làm.',
      catId: catTraffic.id,
      areaId: kp2.id,
      offId: offTraffic?.id ?? null,
      urgency: 'HIGH',
      lat: 10.7756,
      lng: 106.7041,
      addr: '88 Đồng Khởi, Khu phố 2',
      img: SAMPLE_IMAGES.potholeBefore,
      created: '2026-04-08T07:45:00.000Z',
      rating: 5,
      meToo: 4,
    },
    {
      code: 'CE-2026-0011',
      title: 'Rác cồng kềnh tồn đọng sau mưa đầu mùa',
      desc: 'Cành cây gãy và rác sinh hoạt dồn ứ tại góc ngã tư.',
      catId: catSanitation.id,
      areaId: kp1.id,
      offId: offSanitation?.id ?? null,
      urgency: 'MEDIUM',
      lat: 10.7798,
      lng: 106.7026,
      addr: 'Ngã tư Lý Tự Trọng - Pasteur, Khu phố 1',
      img: SAMPLE_IMAGES.trashBefore,
      created: '2026-06-19T17:15:00.000Z',
      rating: 4,
      meToo: 2,
    },
    {
      code: 'CE-2026-0012',
      title: 'Rò rỉ van nước góc đường Hàm Nghi',
      desc: 'Nước chảy tràn vỉa hè liên tục từ sáng sớm.',
      catId: catElectric.id,
      areaId: kp2.id,
      offId: offElectric?.id ?? null,
      urgency: 'HIGH',
      lat: 10.7749,
      lng: 106.7048,
      addr: '40 Hàm Nghi, Khu phố 2',
      img: SAMPLE_IMAGES.waterBefore,
      created: '2026-08-22T08:10:00.000Z',
      rating: 5,
      meToo: 3,
    },
    {
      code: 'CE-2026-0013',
      title: 'Mặt đường bong tróc sau mưa lớn',
      desc: 'Đoạn nhựa trước ngã ba bị bong tróc nhiều ổ gà nhỏ.',
      catId: catTraffic.id,
      areaId: kp1.id,
      offId: offTraffic?.id ?? null,
      urgency: 'MEDIUM',
      lat: 10.7793,
      lng: 106.7024,
      addr: '102 Lê Lợi, Khu phố 1',
      img: SAMPLE_IMAGES.potholeBefore,
      created: '2026-09-12T17:40:00.000Z',
      rating: 4,
      meToo: 5,
    },
    {
      code: 'CE-2026-0014',
      title: 'Bãi rác tự phát cuối hẻm 18 Nguyễn Huệ',
      desc: 'Túi rác để sai giờ thu gom gây mùi hôi buổi trưa.',
      catId: catSanitation.id,
      areaId: kp2.id,
      offId: offSanitation?.id ?? null,
      urgency: 'LOW',
      lat: 10.7751,
      lng: 106.7042,
      addr: 'Hẻm 18 Nguyễn Huệ, Khu phố 2',
      img: SAMPLE_IMAGES.trashBefore,
      created: '2026-10-25T11:20:00.000Z',
      rating: 5,
      meToo: 1,
    },
    {
      code: 'CE-2026-0015',
      title: 'Trụ đèn tín hiệu chập chờn giờ tan tầm',
      desc: 'Đèn vàng nhấp nháy liên tục lúc 18h làm ùn ứ xe.',
      catId: catElectric.id,
      areaId: kp1.id,
      offId: offElectric?.id ?? null,
      urgency: 'HIGH',
      lat: 10.7796,
      lng: 106.7021,
      addr: 'Giao lộ Lê Lợi - Pasteur, Khu phố 1',
      img: SAMPLE_IMAGES.lightBefore,
      created: '2026-11-16T18:05:00.000Z',
      rating: 5,
      meToo: 6,
    },
  ];

  for (const s of samples) {
    const accepted = daysFrom(s.created, 0.25);
    const sla = daysFrom(accepted, 2);
    const done = daysFrom(accepted, 1.1);
    const closed = daysFrom(done, 0.3);
    insertReport.run(
      s.code,
      s.title,
      s.desc,
      s.catId,
      s.areaId,
      citizen.id,
      s.urgency,
      s.lat,
      s.lng,
      s.addr,
      JSON.stringify([s.img]),
      JSON.stringify([computeImageHash(`${s.code}_${s.img}`)]),
      JSON.stringify([SAMPLE_IMAGES.potholeAfter]),
      s.lat + 0.00005,
      s.lng + 0.00005,
      s.catId,
      s.offId,
      accepted,
      sla,
      done,
      closed,
      s.rating,
      s.meToo,
      s.created,
      closed,
    );
  }
}

function seedReputationLogsIfEmpty(db: DatabaseSyncType): void {
  const countRow = db.prepare('SELECT COUNT(*) AS cnt FROM reputation_logs').get() as { cnt: number };
  if (countRow.cnt > 0) return;

  const citizen = db
    .prepare(`SELECT id FROM users WHERE role = 'CITIZEN' ORDER BY id ASC LIMIT 1`)
    .get() as { id: number } | undefined;
  if (!citizen) return;

  const sampleReport = db
    .prepare(`SELECT id, code FROM reports WHERE reporter_id = ? ORDER BY id ASC LIMIT 2`)
    .all(citizen.id) as { id: number; code: string }[];

  const insertRep = db.prepare(
    `INSERT INTO reputation_logs (user_id, report_id, delta, reason, created_at) VALUES (?, ?, ?, ?, ?)`,
  );
  insertRep.run(citizen.id, null, 100, 'Điểm uy tín khởi tạo khi xác thực tài khoản công dân', daysAgo(20));
  if (sampleReport[0]) {
    insertRep.run(citizen.id, sampleReport[0].id, 10, `Phản ánh ${sampleReport[0].code} được Tổ trưởng xác minh đúng hiện trường`, daysAgo(12));
  }
  if (sampleReport[1]) {
    insertRep.run(citizen.id, sampleReport[1].id, 15, `Phản ánh ${sampleReport[1].code} được xử lý hoàn tất & đánh giá tích cực`, daysAgo(5));
  }
  const total = db
    .prepare('SELECT COALESCE(SUM(delta), 100) AS total FROM reputation_logs WHERE user_id = ?')
    .get(citizen.id) as { total: number };
  db.prepare('UPDATE users SET reputation_score = ? WHERE id = ?').run(total.total, citizen.id);
}

function daysAgo(days: number): string {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
}

function daysFrom(baseIso: string, days: number): string {
  return new Date(new Date(baseIso).getTime() + days * 24 * 60 * 60 * 1000).toISOString();
}

export function seedDatabase(db: DatabaseSyncType): void {
  const existing = db.prepare('SELECT COUNT(*) AS cnt FROM users').get() as { cnt: number };
  if (existing.cnt > 0) return;

  const now = new Date().toISOString();

  // 1. Seed Areas
  const insertArea = db.prepare(
    `INSERT INTO areas (code, name, type, parent_id, center_lat, center_lng, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  );
  const wardId = Number(
    insertArea.run('WARD_BN', 'Phường Bến Nghé', 'WARD', null, 10.7769, 106.7009, now)
      .lastInsertRowid,
  );
  const kp1Id = Number(
    insertArea.run('KP1', 'Khu phố 1', 'QUARTER', wardId, 10.7795, 106.7022, now).lastInsertRowid,
  );
  const kp2Id = Number(
    insertArea.run('KP2', 'Khu phố 2', 'QUARTER', wardId, 10.7752, 106.7045, now).lastInsertRowid,
  );
  const kp3Id = Number(
    insertArea.run('KP3', 'Khu phố 3', 'QUARTER', wardId, 10.7738, 106.6982, now).lastInsertRowid,
  );
  const kp4Id = Number(
    insertArea.run('KP4', 'Khu phố 4', 'QUARTER', wardId, 10.7808, 106.6975, now).lastInsertRowid,
  );

  // 2. Seed Categories
  const insertCat = db.prepare(
    `INSERT INTO categories (code, name, description, sla_days, is_sensitive, is_active, color, created_at)
     VALUES (?, ?, ?, ?, ?, 1, ?, ?)`,
  );
  const catElectricId = Number(
    insertCat.run(
      'ELECTRIC_WATER',
      'Điện / Nước',
      'Sự cố đèn đường, dây điện, trụ điện, rò rỉ hoặc vỡ ống nước, ngập úng',
      2,
      0,
      '#0284c7',
      now,
    ).lastInsertRowid,
  );
  const catSanitationId = Number(
    insertCat.run(
      'SANITATION',
      'Vệ sinh môi trường',
      'Rác thải tồn đọng, điểm tập kết rác tự phát, mùi hôi, cây đổ',
      2,
      0,
      '#16a34a',
      now,
    ).lastInsertRowid,
  );
  const catTrafficId = Number(
    insertCat.run(
      'TRAFFIC',
      'Giao thông / Hạ tầng',
      'Ổ gà, sụt lún mặt đường, mất nắp cống, hỏng biển báo hoặc đèn tín hiệu',
      5,
      0,
      '#d97706',
      now,
    ).lastInsertRowid,
  );
  const catOrderId = Number(
    insertCat.run(
      'PUBLIC_ORDER',
      'Trật tự / An ninh',
      'Tiếng ồn quá giờ, lấn chiếm lòng lề đường, an ninh trật tự (hỗ trợ báo ẩn danh)',
      2,
      1,
      '#dc2626',
      now,
    ).lastInsertRowid,
  );

  // 3. Seed System Configs
  const insertCfg = db.prepare(
    `INSERT INTO system_configs (key, value, description, updated_at) VALUES (?, ?, ?, ?)`,
  );
  insertCfg.run('auto_close_days', '7', 'Số ngày tự đóng khi người dân không phản hồi ở Hoàn thành', now);
  insertCfg.run('max_reopen_count', '2', 'Số lần tối đa người dân được phép mở lại phản ánh', now);
  insertCfg.run('daily_report_limit', '5', 'Số phản ánh tối đa mỗi tài khoản được gửi trong 1 ngày', now);
  insertCfg.run('gps_max_distance_meters', '100', 'Khoảng cách GPS tối đa cho phép giữa ảnh trước và sau (mét)', now);
  insertCfg.run('duplicate_radius_meters', '150', 'Bán kính tìm kiếm gợi ý phản ánh trùng (mét)', now);
  insertCfg.run('require_new_account_approval', '0', 'Bật (1) để tài khoản đăng ký mới cần Admin duyệt', now);

  // 4. Seed Users (Password for all demo accounts: Password123!)
  const demoPassHash = hashPassword('Password123!');
  const insertUser = db.prepare(
    `INSERT INTO users (username, email, password_hash, full_name, phone, role, area_id, category_id, is_super_admin, status, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'ACTIVE', ?, ?)`,
  );

  const citizenAnId = Number(
    insertUser.run('nguoidan1', 'an.nguyen@cityeye.local', demoPassHash, 'Nguyễn Thị An', '0901000111', 'CITIZEN', kp1Id, null, 0, daysAgo(20), now).lastInsertRowid,
  );
  const citizenBinhId = Number(
    insertUser.run('nguoidan2', 'binh.tran@cityeye.local', demoPassHash, 'Trần Văn Bình', '0901000222', 'CITIZEN', kp2Id, null, 0, daysAgo(15), now).lastInsertRowid,
  );
  const leaderKp1Id = Number(
    insertUser.run('totruong1', 'hung.leader1@cityeye.local', demoPassHash, 'Lê Văn Hùng (Tổ trưởng KP1)', '0902000111', 'LEADER', kp1Id, null, 0, daysAgo(30), now).lastInsertRowid,
  );
  const leaderKp2Id = Number(
    insertUser.run('totruong2', 'mai.leader2@cityeye.local', demoPassHash, 'Phạm Thị Mai (Tổ trưởng KP2)', '0902000222', 'LEADER', kp2Id, null, 0, daysAgo(30), now).lastInsertRowid,
  );
  const officerTrafficId = Number(
    insertUser.run('canbo_giaothong', 'tuan.traffic@cityeye.local', demoPassHash, 'Đỗ Minh Tuấn (CB Giao thông)', '0903000111', 'OFFICER', kp1Id, catTrafficId, 0, daysAgo(30), now).lastInsertRowid,
  );
  const officerElectricId = Number(
    insertUser.run('canbo_diennuoc', 'nam.electric@cityeye.local', demoPassHash, 'Hoàng Hải Nam (CB Điện/Nước)', '0903000222', 'OFFICER', kp1Id, catElectricId, 0, daysAgo(30), now).lastInsertRowid,
  );
  const officerSanitationId = Number(
    insertUser.run('canbo_vesinh', 'lan.sanitation@cityeye.local', demoPassHash, 'Vũ Thị Lan (CB Vệ sinh)', '0903000333', 'OFFICER', kp2Id, catSanitationId, 0, daysAgo(30), now).lastInsertRowid,
  );
  const supervisorId = Number(
    insertUser.run('giamsat1', 'khoa.gsv@cityeye.local', demoPassHash, 'Nguyễn Đăng Khoa (Giám sát viên)', '0904000111', 'SUPERVISOR', wardId, null, 0, daysAgo(30), now).lastInsertRowid,
  );
  const adminId = Number(
    insertUser.run('admin', 'admin@cityeye.local', demoPassHash, 'Quản trị viên Hệ thống', '0905000111', 'ADMIN', wardId, null, 1, daysAgo(30), now).lastInsertRowid,
  );

  // 5. Seed Reports across all 6 statuses + edge cases
  const insertReport = db.prepare(
    `INSERT INTO reports (
      code, title, description, category_id, area_id, reporter_id, is_anonymous, is_sensitive,
      status, needs_supplement, close_reason_type, close_reason, merged_into_id, urgency,
      latitude, longitude, address, before_images_json, before_image_hashes_json,
      after_images_json, after_latitude, after_longitude, gps_distance_meters,
      ai_suggested_category_id, ai_confidence, ai_flagged, ai_flag_reason,
      assigned_officer_id, accepted_at, sla_deadline_at, completed_at, supervisor_approved,
      closed_at, reopen_count, rating, rating_comment, me_too_count, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );

  const insertHist = db.prepare(
    `INSERT INTO report_histories (report_id, actor_id, actor_role, action, from_status, to_status, note, metadata_json, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );

  // Report 1: MOI_GUI (Ổ gà mới gửi)
  const r1Time = daysAgo(0.2);
  const r1Id = Number(
    insertReport.run(
      'CE-2026-0001',
      'Ổ gà lớn trước số nhà 45 Lê Lợi gây nguy hiểm',
      'Mặt đường xuất hiện ổ gà sâu khoảng 15cm ngay trước cổng hẻm 45, nước đọng rất trơn trượt vào buổi tối.',
      catTrafficId,
      kp1Id,
      citizenAnId,
      0,
      0,
      'MOI_GUI',
      0,
      null,
      null,
      null,
      'HIGH',
      10.7798,
      106.7019,
      '45 Lê Lợi, Khu phố 1, Phường Bến Nghé',
      JSON.stringify([SAMPLE_IMAGES.potholeBefore]),
      JSON.stringify([computeImageHash(SAMPLE_IMAGES.potholeBefore)]),
      '[]',
      null,
      null,
      null,
      catTrafficId,
      0.92,
      0,
      null,
      null,
      null,
      null,
      null,
      0,
      null,
      0,
      null,
      null,
      2,
      r1Time,
      r1Time,
    ).lastInsertRowid,
  );
  insertHist.run(r1Id, citizenAnId, 'CITIZEN', 'SUBMIT', null, 'MOI_GUI', 'Người dân gửi phản ánh hiện trường.', null, r1Time);

  // Report 2: DA_TIEP_NHAN (Rò rỉ ống nước - Tổ trưởng đã chuyển cán bộ)
  const r2Created = daysAgo(1);
  const r2Accepted = daysAgo(0.7);
  const r2Id = Number(
    insertReport.run(
      'CE-2026-0002',
      'Rò rỉ ống cấp nước sạch trên vỉa hè đường Đồng Khởi',
      'Nước phun liên tục từ nắp đồng hồ tổng gần ngã tư Đồng Khởi - Mạc Thị Bưởi, gây lãng phí và ngập vỉa hè.',
      catElectricId,
      kp1Id,
      citizenAnId,
      0,
      0,
      'DA_TIEP_NHAN',
      0,
      null,
      null,
      null,
      'HIGH',
      10.7785,
      106.7031,
      '112 Đồng Khởi, Khu phố 1, Phường Bến Nghé',
      JSON.stringify([SAMPLE_IMAGES.waterBefore]),
      JSON.stringify([computeImageHash(SAMPLE_IMAGES.waterBefore)]),
      '[]',
      null,
      null,
      null,
      catElectricId,
      0.94,
      0,
      null,
      officerElectricId,
      r2Accepted,
      daysFrom(r2Accepted, 2),
      null,
      0,
      null,
      0,
      null,
      null,
      1,
      r2Created,
      r2Accepted,
    ).lastInsertRowid,
  );
  insertHist.run(r2Id, citizenAnId, 'CITIZEN', 'SUBMIT', null, 'MOI_GUI', 'Gửi phản ánh rò rỉ nước.', null, r2Created);
  insertHist.run(r2Id, leaderKp1Id, 'LEADER', 'VERIFY_ASSIGN', 'MOI_GUI', 'DA_TIEP_NHAN', 'Đã xác minh thực tế, giao anh Nam xử lý gấp.', null, r2Accepted);

  // Report 3: DANG_XU_LY & QUÁ HẠN SLA (Đèn đường tắt 4 ngày rồi, SLA 2 ngày)
  const r3Created = daysAgo(5);
  const r3Accepted = daysAgo(4);
  const r3Progress = daysAgo(3);
  const r3Id = Number(
    insertReport.run(
      'CE-2026-0003',
      'Hỏng 3 trụ đèn chiếu sáng hẻm 18 Nguyễn Huệ',
      'Cả đoạn hẻm tối om vào ban đêm, tiềm ẩn nguy cơ mất an toàn cho người dân đi làm về khuya.',
      catElectricId,
      kp2Id,
      citizenBinhId,
      0,
      0,
      'DANG_XU_LY',
      0,
      null,
      null,
      null,
      'HIGH',
      10.7751,
      106.7042,
      'Hẻm 18 Nguyễn Huệ, Khu phố 2, Phường Bến Nghé',
      JSON.stringify([SAMPLE_IMAGES.lightBefore]),
      JSON.stringify([computeImageHash(SAMPLE_IMAGES.lightBefore)]),
      '[]',
      null,
      null,
      null,
      catElectricId,
      0.88,
      0,
      null,
      officerElectricId,
      r3Accepted,
      daysFrom(r3Accepted, 2), // Already overdue by 2 days!
      null,
      0,
      null,
      0,
      null,
      null,
      4,
      r3Created,
      r3Progress,
    ).lastInsertRowid,
  );
  insertHist.run(r3Id, citizenBinhId, 'CITIZEN', 'SUBMIT', null, 'MOI_GUI', 'Gửi phản ánh mất đèn chiếu sáng.', null, r3Created);
  insertHist.run(r3Id, leaderKp2Id, 'LEADER', 'VERIFY_ASSIGN', 'MOI_GUI', 'DA_TIEP_NHAN', 'Chuyển đội Điện/Nước kiểm tra.', null, r3Accepted);
  insertHist.run(r3Id, officerElectricId, 'OFFICER', 'ACCEPT', 'DA_TIEP_NHAN', 'DANG_XU_LY', 'Đang kiểm tra tủ điện và chờ vật tư thay thế.', null, r3Progress);

  // Report 4: HOAN_THANH (Đã sửa ổ gà + ảnh sau + GPS khớp 18m)
  const r4Created = daysAgo(4);
  const r4Accepted = daysAgo(3.5);
  const r4Working = daysAgo(2.5);
  const r4Done = daysAgo(0.5);
  const r4Id = Number(
    insertReport.run(
      'CE-2026-0004',
      'Sụt lún mặt đường gần ngã ba Hai Bà Trưng',
      'Mặt đường bị lún tạo vũng nước lớn trước cổng trường học.',
      catTrafficId,
      kp1Id,
      citizenAnId,
      0,
      0,
      'HOAN_THANH',
      0,
      null,
      null,
      null,
      'MEDIUM',
      10.7791,
      106.7026,
      '88 Hai Bà Trưng, Khu phố 1, Phường Bến Nghé',
      JSON.stringify([SAMPLE_IMAGES.potholeBefore]),
      JSON.stringify([computeImageHash(SAMPLE_IMAGES.potholeBefore)]),
      JSON.stringify([SAMPLE_IMAGES.potholeAfter]),
      10.7792,
      106.7027,
      15,
      catTrafficId,
      0.91,
      0,
      null,
      officerTrafficId,
      r4Accepted,
      daysFrom(r4Accepted, 5),
      r4Done,
      0,
      null,
      0,
      null,
      null,
      3,
      r4Created,
      r4Done,
    ).lastInsertRowid,
  );
  insertHist.run(r4Id, citizenAnId, 'CITIZEN', 'SUBMIT', null, 'MOI_GUI', 'Gửi ảnh sụt lún mặt đường.', null, r4Created);
  insertHist.run(r4Id, leaderKp1Id, 'LEADER', 'VERIFY_ASSIGN', 'MOI_GUI', 'DA_TIEP_NHAN', 'Chuyển CB Giao thông xử lý.', null, r4Accepted);
  insertHist.run(r4Id, officerTrafficId, 'OFFICER', 'ACCEPT', 'DA_TIEP_NHAN', 'DANG_XU_LY', 'Đã khảo sát và đưa đội thi công tới xử lý.', null, r4Working);
  insertHist.run(r4Id, officerTrafficId, 'OFFICER', 'COMPLETE', 'DANG_XU_LY', 'HOAN_THANH', 'Đã dặm vá bê tông nhựa nóng. Khoảng cách GPS ảnh sau: 15m.', null, r4Done);

  // Report 5: DA_DONG (Rác thải tự phát đã thu gom, GSV duyệt + người dân chấm 5 sao)
  const r5Created = daysAgo(8);
  const r5Accepted = daysAgo(7.5);
  const r5Done = daysAgo(6.2);
  const r5Closed = daysAgo(5.8);
  const r5Id = Number(
    insertReport.run(
      'CE-2026-0005',
      'Bãi rác tự phát đầu hẻm 22 Tôn Đức Thắng',
      'Có nhiều túi rác sinh hoạt và xà bần bị đổ trộm gây mùi hôi nồng nặc.',
      catSanitationId,
      kp2Id,
      citizenBinhId,
      0,
      0,
      'DA_DONG',
      0,
      'NORMAL',
      'Hoàn tất xử lý và người dân hài lòng.',
      null,
      'MEDIUM',
      10.7746,
      106.7054,
      'Đầu hẻm 22 Tôn Đức Thắng, Khu phố 2, Phường Bến Nghé',
      JSON.stringify([SAMPLE_IMAGES.trashBefore]),
      JSON.stringify([computeImageHash(SAMPLE_IMAGES.trashBefore)]),
      JSON.stringify([SAMPLE_IMAGES.potholeAfter]),
      10.7747,
      106.7054,
      11,
      catSanitationId,
      0.95,
      0,
      null,
      officerSanitationId,
      r5Accepted,
      daysFrom(r5Accepted, 2),
      r5Done,
      1,
      r5Closed,
      0,
      5,
      'Đội vệ sinh đến dọn rất nhanh và sạch sẽ, cảm ơn!',
      5,
      r5Created,
      r5Closed,
    ).lastInsertRowid,
  );
  insertHist.run(r5Id, citizenBinhId, 'CITIZEN', 'SUBMIT', null, 'MOI_GUI', 'Gửi phản ánh điểm rác tự phát.', null, r5Created);
  insertHist.run(r5Id, leaderKp2Id, 'LEADER', 'VERIFY_ASSIGN', 'MOI_GUI', 'DA_TIEP_NHAN', 'Giao chị Lan xử lý thu gom.', null, r5Accepted);
  insertHist.run(r5Id, officerSanitationId, 'OFFICER', 'ACCEPT', 'DA_TIEP_NHAN', 'DANG_XU_LY', 'Đang điều xe thu gom.', null, daysAgo(7));
  insertHist.run(r5Id, officerSanitationId, 'OFFICER', 'COMPLETE', 'DANG_XU_LY', 'HOAN_THANH', 'Đã dọn sạch và xịt khử mùi.', null, r5Done);
  insertHist.run(r5Id, supervisorId, 'SUPERVISOR', 'SUPERVISOR_APPROVE', 'HOAN_THANH', 'HOAN_THANH', 'GSV kiểm tra đạt chuẩn.', null, daysAgo(6));
  insertHist.run(r5Id, citizenBinhId, 'CITIZEN', 'CITIZEN_RATE', 'HOAN_THANH', 'DA_DONG', 'Đánh giá 5/5 sao: Đội vệ sinh đến dọn rất nhanh và sạch sẽ, cảm ơn!', null, r5Closed);

  // Report 6: MO_LAI (Người dân mở lại vì vẫn còn ngập/chưa sạch)
  const r6Created = daysAgo(6);
  const r6Accepted = daysAgo(5.5);
  const r6Done = daysAgo(4);
  const r6Closed = daysAgo(3.5);
  const r6Reopened = daysAgo(1);
  const r6Id = Number(
    insertReport.run(
      'CE-2026-0006',
      'Hố ga bốc mùi và đọng rác sau mưa đường Pasteur',
      'Miệng hố ga bị rác bít kín khiến nước mưa thoát chậm và bốc mùi.',
      catSanitationId,
      kp1Id,
      citizenAnId,
      0,
      0,
      'MO_LAI',
      0,
      null,
      null,
      null,
      'HIGH',
      10.7801,
      106.7008,
      '135 Pasteur, Khu phố 1, Phường Bến Nghé',
      JSON.stringify([SAMPLE_IMAGES.trashBefore]),
      JSON.stringify([computeImageHash(SAMPLE_IMAGES.trashBefore)]),
      JSON.stringify([SAMPLE_IMAGES.potholeAfter]),
      10.7802,
      106.7009,
      14,
      catSanitationId,
      0.86,
      0,
      null,
      officerSanitationId,
      r6Accepted,
      daysFrom(r6Accepted, 2),
      r6Done,
      1,
      null,
      1,
      null,
      null,
      2,
      r6Created,
      r6Reopened,
    ).lastInsertRowid,
  );
  insertHist.run(r6Id, citizenAnId, 'CITIZEN', 'SUBMIT', null, 'MOI_GUI', 'Gửi phản ánh hố ga nghẹt rác.', null, r6Created);
  insertHist.run(r6Id, leaderKp1Id, 'LEADER', 'VERIFY_ASSIGN', 'MOI_GUI', 'DA_TIEP_NHAN', 'Giao xử lý vệ sinh hố ga.', null, r6Accepted);
  insertHist.run(r6Id, officerSanitationId, 'OFFICER', 'COMPLETE', 'DA_TIEP_NHAN', 'HOAN_THANH', 'Đã vớt rác trên bề mặt.', null, r6Done);
  insertHist.run(r6Id, citizenAnId, 'CITIZEN', 'CITIZEN_RATE', 'HOAN_THANH', 'DA_DONG', 'Xác nhận tạm ổn.', null, r6Closed);
  insertHist.run(r6Id, citizenAnId, 'CITIZEN', 'REOPEN', 'DA_DONG', 'MO_LAI', 'Trời mưa lại tiếp tục ngập do chưa khơi thông bên dưới hố ga.', null, r6Reopened);

  // Report 7: Nhóm nhạy cảm + Báo ẩn danh (Trật tự / An ninh)
  const r7Time = daysAgo(0.4);
  const r7Id = Number(
    insertReport.run(
      'CE-2026-0007',
      'Tụ tập hát karaoke công suất lớn quá 23h đêm',
      'Quán nhậu tự phát lấn chiếm vỉa hè mở loa kéo rất lớn sau 23h ảnh hưởng trẻ nhỏ và người cao tuổi.',
      catOrderId,
      kp1Id,
      citizenAnId,
      1, // is_anonymous = 1
      1, // is_sensitive = 1
      'MOI_GUI',
      0,
      null,
      null,
      null,
      'HIGH',
      10.7794,
      106.7014,
      'Khu vực hẻm 12 Lý Tự Trọng, Khu phố 1',
      JSON.stringify([SAMPLE_IMAGES.orderBefore]),
      JSON.stringify([computeImageHash(SAMPLE_IMAGES.orderBefore)]),
      '[]',
      null,
      null,
      null,
      catOrderId,
      0.93,
      0,
      null,
      null,
      null,
      null,
      null,
      0,
      null,
      0,
      null,
      null,
      0,
      r7Time,
      r7Time,
    ).lastInsertRowid,
  );
  insertHist.run(r7Id, citizenAnId, 'CITIZEN', 'SUBMIT', null, 'MOI_GUI', 'Gửi phản ánh ẩn danh nhóm nhạy cảm.', null, r7Time);

  // Report 8: Phản ánh bị AI gắn cờ nghi spam
  const r8Time = daysAgo(0.1);
  const r8Id = Number(
    insertReport.run(
      'CE-2026-0008',
      'Quảng cáo khoan cắt bê tông giá rẻ',
      'Quảng cáo dịch vụ cho vay và khoan cắt giảm giá sốc liên hệ ngay 0999999999.',
      catSanitationId,
      kp2Id,
      citizenBinhId,
      0,
      0,
      'MOI_GUI',
      0,
      null,
      null,
      null,
      'LOW',
      10.7758,
      106.7049,
      'Đường Hàm Nghi, Khu phố 2',
      JSON.stringify([SAMPLE_IMAGES.trashBefore]),
      JSON.stringify([computeImageHash(SAMPLE_IMAGES.trashBefore)]),
      '[]',
      null,
      null,
      null,
      catSanitationId,
      0.45,
      1,
      'Nội dung chứa từ khóa nghi ngờ spam/quảng cáo ("quảng cáo"); Ảnh đính kèm trùng lặp hash với phản ánh đã gửi trước đó',
      null,
      null,
      null,
      null,
      0,
      null,
      0,
      null,
      null,
      0,
      r8Time,
      r8Time,
    ).lastInsertRowid,
  );
  insertHist.run(r8Id, citizenBinhId, 'CITIZEN', 'SUBMIT', null, 'MOI_GUI', 'Phản ánh đã gửi (AI gắn cờ nghi ngờ spam để Tổ trưởng duyệt).', null, r8Time);

  // 6. Seed Votes
  db.prepare(`INSERT INTO report_votes (report_id, user_id, created_at) VALUES (?, ?, ?)`).run(r1Id, citizenBinhId, now);
  db.prepare(`INSERT INTO report_votes (report_id, user_id, created_at) VALUES (?, ?, ?)`).run(r3Id, citizenAnId, now);

  // 7. Seed Notifications
  const insertNotif = db.prepare(
    `INSERT INTO notifications (user_id, report_id, title, message, type, is_read, created_at)
     VALUES (?, ?, ?, ?, ?, 0, ?)`,
  );
  insertNotif.run(leaderKp1Id, r1Id, 'Phản ánh mới cần xác minh', 'Mã CE-2026-0001 tại Khu phố 1 vừa được gửi.', 'INFO', r1Time);
  insertNotif.run(officerElectricId, r2Id, 'Bạn được giao việc mới', 'Tổ trưởng KP1 đã giao phản ánh CE-2026-0002 (Rò rỉ ống nước).', 'ASSIGN', r2Accepted);
  insertNotif.run(supervisorId, r3Id, 'Cảnh báo quá hạn SLA', 'Phản ánh CE-2026-0003 đã quá hạn SLA 2 ngày.', 'SLA_WARNING', now);
  insertNotif.run(supervisorId, r6Id, 'Phản ánh bị mở lại', 'Người dân vừa mở lại phản ánh CE-2026-0006, cần GSV phân công lại.', 'REOPEN', r6Reopened);
  insertNotif.run(citizenAnId, r4Id, 'Phản ánh đã hoàn thành', 'CE-2026-0004 đã có ảnh sau xử lý, mời bạn kiểm tra và đánh giá.', 'COMPLETED', r4Done);

  // 8. Seed Chatbot FAQs
  const insertFaq = db.prepare(
    `INSERT INTO chatbot_faqs (keywords, question, answer, category_hint, is_active, created_at)
     VALUES (?, ?, ?, ?, 1, ?)`,
  );
  insertFaq.run(
    'quy trình,luồng,trạng thái,bao lâu,xử lý',
    'Quy trình xử lý một phản ánh mất bao lâu?',
    'Mỗi phản ánh đi qua 5 bước: Mới gửi → Đã tiếp nhận → Đang xử lý → Hoàn thành → Đã đóng (hoặc Mở lại nếu chưa đạt). SLA mặc định: Điện/Nước 2 ngày, Vệ sinh 2 ngày, Trật tự 2 ngày, Giao thông 5 ngày tính từ lúc Đã tiếp nhận.',
    null,
    now,
  );
  insertFaq.run(
    'ẩn danh,nhạy cảm,an ninh,bảo mật',
    'Tôi có thể gửi phản ánh ẩn danh không?',
    'Có! Với các sự việc nhạy cảm (trật tự, an ninh, tiếng ồn, tệ nạn), bạn bật tùy chọn "Báo ẩn danh". Danh tính của bạn sẽ được che hoàn toàn trước Tổ trưởng, Cán bộ và người dùng khác (chỉ Admin cấp cao mới xem được trong trường hợp cần thiết).',
    'PUBLIC_ORDER',
    now,
  );
  insertFaq.run(
    'mở lại,chưa đạt,không hài lòng',
    'Nếu xử lý chưa đạt tôi có thể mở lại không?',
    'Có. Khi phản ánh ở trạng thái Đã đóng (bình thường hoặc tự đóng), bạn có thể bấm "Mở lại" kèm lý do (tối đa 2 lần). Giám sát viên sẽ kiểm tra và phân công xử lý lại.',
    null,
    now,
  );
  insertFaq.run(
    'gps,vị trí,ảnh sau',
    'Tại sao ảnh sau xử lý phải kiểm tra GPS?',
    'Để đảm bảo cán bộ xử lý đúng tại hiện trường ban đầu, hệ thống dùng công thức Haversine kiểm tra tọa độ ảnh sau phải nằm trong bán kính cho phép (mặc định 200m) so với vị trí phản ánh.',
    null,
    now,
  );

  // 9. Seed initial Audit Log
  db.prepare(
    `INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details_json, ip_address, created_at)
     VALUES (?, 'SYSTEM_SEED', 'SYSTEM', 'init', ?, '127.0.0.1', ?)`,
  ).run(adminId, JSON.stringify({ message: 'Khởi tạo dữ liệu mẫu CityEye' }), now);
}
