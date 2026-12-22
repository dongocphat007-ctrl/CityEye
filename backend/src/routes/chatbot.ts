import { Router } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { createAuthMiddleware, type AuthedRequest } from '../utils/auth.js';
import { analyzeReportContent } from '../utils/ai.js';
import type { CategoryRow } from '../types.js';

const STATUS_LABELS: Record<string, string> = {
  MOI_GUI: 'Mới gửi',
  DA_TIEP_NHAN: 'Đã tiếp nhận',
  DANG_XU_LY: 'Đang xử lý',
  HOAN_THANH: 'Hoàn thành',
  DA_DONG: 'Đã đóng',
  MO_LAI: 'Mở lại',
};

export function createChatbotRouter(db: DatabaseSync): Router {
  const router = Router();
  const { optionalAuth } = createAuthMiddleware(db);

  router.post('/ask', optionalAuth, (req: AuthedRequest, res) => {
    const { message } = req.body ?? {};
    if (typeof message !== 'string' || !message.trim()) {
      res.status(400).json({ error: 'Vui lòng nhập câu hỏi.' });
      return;
    }
    const text = message.trim();
    const lower = text.toLowerCase();

    // 1. Check if user asks about a report code (e.g. CE-2026-0001)
    const codeMatch = text.match(/CE-\d{4}-\d{4}/i);
    if (codeMatch) {
      const code = codeMatch[0].toUpperCase();
      const row = db
        .prepare(
          `SELECT r.code, r.title, r.status, r.is_sensitive, r.area_id, r.reporter_id,
                  r.assigned_officer_id, r.sla_deadline_at, r.updated_at,
                  c.name AS category_name, a.name AS area_name
           FROM reports r
           JOIN categories c ON c.id = r.category_id
           JOIN areas a ON a.id = r.area_id
           WHERE r.code = ?`,
        )
        .get(code) as
        | {
            code: string;
            title: string;
            status: string;
            is_sensitive: number;
            area_id: number;
            reporter_id: number;
            assigned_officer_id: number | null;
            sla_deadline_at: string | null;
            updated_at: string;
            category_name: string;
            area_name: string;
          }
        | undefined;

      if (!row) {
        res.json({
          reply: `Không tìm thấy phản ánh có mã ${code}. Bạn vui lòng kiểm tra lại mã tra cứu nhé.`,
          type: 'LOOKUP',
        });
        return;
      }

      const canViewSensitive =
        row.is_sensitive === 0 ||
        (req.user != null &&
          (req.user.role === 'ADMIN' ||
            req.user.role === 'SUPERVISOR' ||
            row.reporter_id === req.user.id ||
            (req.user.role === 'LEADER' && req.user.area_id === row.area_id) ||
            (req.user.role === 'OFFICER' && row.assigned_officer_id === req.user.id)));

      const statusLabel = STATUS_LABELS[row.status] ?? row.status;

      if (!canViewSensitive) {
        res.json({
          reply: `Phản ánh ${row.code} thuộc nhóm nhạy cảm. Hiện ở trạng thái: ${statusLabel}. Vui lòng đăng nhập đúng tài khoản có quyền để xem chi tiết.`,
          type: 'LOOKUP',
        });
        return;
      }

      res.json({
        reply: `Phản ánh ${row.code} ("${row.title}") — Lĩnh vực: ${row.category_name}, Khu vực: ${row.area_name}.\nTrạng thái hiện tại: ${statusLabel}${row.sla_deadline_at ? `\nHạn xử lý SLA: ${new Date(row.sla_deadline_at).toLocaleString('vi-VN')}` : ''}.`,
        type: 'LOOKUP',
        reportSummary: row,
      });
      return;
    }

    // 2. Match FAQ table
    const faqs = db
      .prepare('SELECT id, keywords, question, answer, category_hint FROM chatbot_faqs WHERE is_active = 1')
      .all() as {
      id: number;
      keywords: string;
      question: string;
      answer: string;
      category_hint: string | null;
    }[];

    let bestFaq: (typeof faqs)[number] | null = null;
    let bestHits = 0;
    for (const faq of faqs) {
      const kws = faq.keywords
        .split(',')
        .map((k) => k.trim().toLowerCase())
        .filter(Boolean);
      const hits = kws.filter((k) => lower.includes(k)).length;
      if (hits > bestHits) {
        bestHits = hits;
        bestFaq = faq;
      }
    }

    if (bestFaq && bestHits > 0) {
      res.json({
        reply: bestFaq.answer,
        type: 'FAQ',
        matchedQuestion: bestFaq.question,
      });
      return;
    }

    // 3. Otherwise offer smart form pre-fill suggestion using AI analyzer
    const categories = db
      .prepare('SELECT * FROM categories WHERE is_active = 1')
      .all() as unknown as CategoryRow[];
    const ai = analyzeReportContent({
      title: text,
      description: text,
      images: [],
      categories,
      existingHashes: new Set(),
    });

    if (ai.suggestedCategoryId) {
      res.json({
        reply: `Mình gợi ý bạn có thể gửi phản ánh vào lĩnh vực ${ai.suggestedCategoryName} (mức khẩn cấp dự kiến: ${ai.urgency}). Bạn bấm nút "Gửi phản ánh" và đính kèm ảnh + vị trí GPS để hệ thống chuyển ngay cho Tổ trưởng khu phố nhé!`,
        type: 'DRAFT_SUGGESTION',
        draft: {
          title: text.slice(0, 80),
          description: text,
          categoryId: ai.suggestedCategoryId,
          urgency: ai.urgency,
        },
      });
      return;
    }

    res.json({
      reply:
        'Xin chào! Mình là trợ lý CityEye. Bạn có thể:\n1. Nhập mã phản ánh (ví dụ `CE-2026-0001`) để tra cứu nhanh trạng thái.\n2. Hỏi về quy trình, SLA, báo ẩn danh, mở lại phản ánh, hoặc kiểm tra GPS.\n3. Mô tả sự cố (vd: "đèn đường hỏng tối om") để mình gợi ý lĩnh vực gửi phản ánh.',
      type: 'HELP',
    });
  });

  return router;
}
