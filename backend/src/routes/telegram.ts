import { Router } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { createNotification } from '../services/notification.js';

export interface TelegramInlineButton {
  text: string;
  callback_data: string;
}

export interface TelegramBotReply {
  chatId: string;
  text: string;
  replyMarkup: {
    inline_keyboard: TelegramInlineButton[][];
  };
  recognized: boolean;
  action: string;
}

const MAIN_MENU_KEYBOARD: TelegramInlineButton[][] = [
  [
    { text: '📝 Gửi phản ánh nhanh', callback_data: 'menu_submit' },
    { text: '🔍 Tra cứu mã phản ánh', callback_data: 'menu_lookup' },
  ],
  [
    { text: '📋 Phản ánh của tôi', callback_data: 'menu_my_reports' },
    { text: '🔗 Liên kết tài khoản', callback_data: 'menu_link' },
  ],
  [{ text: '❓ Hướng dẫn & Câu lệnh', callback_data: 'menu_help' }],
];

const STATUS_LABELS: Record<string, string> = {
  MOI_GUI: 'Mới gửi (chờ Tổ trưởng xác minh)',
  DA_TIEP_NHAN: 'Đã tiếp nhận (chờ Cán bộ nhận việc)',
  DANG_XU_LY: 'Đang xử lý tại hiện trường',
  HOAN_THANH: 'Hoàn thành (chờ đánh giá)',
  DA_DONG: 'Đã đóng',
  MO_LAI: 'Mở lại (chờ Giám sát viên xử lý)',
};

export function handleTelegramBotInput(
  db: DatabaseSync,
  chatId: string,
  rawText: string,
  callbackData?: string,
): TelegramBotReply {
  const input = (callbackData || rawText || '').trim();
  const normalized = input.toLowerCase();

  // 1. Start / Menu
  if (!input || normalized === '/start' || normalized === '/menu' || normalized === 'menu_main') {
    return {
      chatId,
      text:
        '👋 Chào mừng bạn đến với **CityEye Bot**!\n' +
        'Vui lòng chọn chức năng bên dưới hoặc dùng các lệnh:\n' +
        '• `/tracuu CE-2026-0001` — Tra cứu trạng thái phản ánh\n' +
        '• `/link <MÃ_LIÊN_KẾT>` — Liên kết tài khoản CityEye để nhận thông báo đẩy\n' +
        '• `/phananh` — Hướng dẫn gửi phản ánh mới',
      replyMarkup: { inline_keyboard: MAIN_MENU_KEYBOARD },
      recognized: true,
      action: 'MAIN_MENU',
    };
  }

  // 2. Callback: Submit guide
  if (normalized === 'menu_submit' || normalized === '/phananh') {
    return {
      chatId,
      text:
        '📝 **Hướng dẫn gửi phản ánh qua CityEye:**\n' +
        '1. Chọn lĩnh vực sự cố (Điện/Nước, Vệ sinh, Giao thông, Trật tự).\n' +
        '2. Nhập mô tả ngắn gọn và gửi kèm ảnh hiện trường + vị trí GPS.\n' +
        '3. Bạn có thể gửi trực tiếp trên ứng dụng web CityEye hoặc nhập lệnh `/tracuu <MÃ>` sau khi tạo để theo dõi tiến độ.',
      replyMarkup: {
        inline_keyboard: [
          [{ text: '🔍 Tra cứu mã phản ánh', callback_data: 'menu_lookup' }],
          [{ text: '⬅️ Quay lại Menu chính', callback_data: 'menu_main' }],
        ],
      },
      recognized: true,
      action: 'SUBMIT_GUIDE',
    };
  }

  // 3. Callback: Lookup prompt
  if (normalized === 'menu_lookup' || normalized === '/tracuu') {
    return {
      chatId,
      text: '🔍 Vui lòng nhập lệnh theo cú pháp: `/tracuu CE-2026-0001` để kiểm tra trạng thái xử lý mới nhất.',
      replyMarkup: {
        inline_keyboard: [[{ text: '⬅️ Quay lại Menu chính', callback_data: 'menu_main' }]],
      },
      recognized: true,
      action: 'LOOKUP_PROMPT',
    };
  }

  // 4. Command: /tracuu <CODE>
  if (normalized.startsWith('/tracuu ')) {
    const code = input.slice(8).trim().toUpperCase();
    if (!code) {
      return {
        chatId,
        text: '⚠️ Bạn chưa nhập mã phản ánh. Ví dụ đúng: `/tracuu CE-2026-0001`.',
        replyMarkup: { inline_keyboard: MAIN_MENU_KEYBOARD },
        recognized: false,
        action: 'INVALID_LOOKUP',
      };
    }

    const report = db
      .prepare(
        `SELECT r.id, r.code, r.title, r.status, r.is_sensitive, r.reporter_id, r.updated_at,
                a.name AS area_name, c.name AS category_name
         FROM reports r
         JOIN areas a ON a.id = r.area_id
         JOIN categories c ON c.id = r.category_id
         WHERE upper(r.code) = ?`,
      )
      .get(code) as
      | {
          id: number;
          code: string;
          title: string;
          status: string;
          is_sensitive: number;
          reporter_id: number;
          updated_at: string;
          area_name: string;
          category_name: string;
        }
      | undefined;

    if (!report) {
      return {
        chatId,
        text: `❌ Không tìm thấy phản ánh có mã **${code}**. Vui lòng kiểm tra lại mã và thử lại.`,
        replyMarkup: { inline_keyboard: MAIN_MENU_KEYBOARD },
        recognized: true,
        action: 'LOOKUP_NOT_FOUND',
      };
    }

    // Protect sensitive reports: only linked owner can query via Telegram
    if (report.is_sensitive === 1) {
      const linkedUser = db
        .prepare('SELECT id FROM users WHERE telegram_chat_id = ?')
        .get(chatId) as { id: number } | undefined;
      if (!linkedUser || linkedUser.id !== report.reporter_id) {
        return {
          chatId,
          text:
            `🔒 Phản ánh **${report.code}** thuộc nhóm nhạy cảm. ` +
            'Chỉ chủ phản ánh đã liên kết tài khoản Telegram mới có thể tra cứu chi tiết.',
          replyMarkup: { inline_keyboard: MAIN_MENU_KEYBOARD },
          recognized: true,
          action: 'LOOKUP_FORBIDDEN_SENSITIVE',
        };
      }
    }

    return {
      chatId,
      text:
        `📌 **Kết quả tra cứu ${report.code}**\n` +
        `• Tiêu đề: ${report.title}\n` +
        `• Lĩnh vực: ${report.category_name} · Khu vực: ${report.area_name}\n` +
        `• Trạng thái: **${STATUS_LABELS[report.status] ?? report.status}**\n` +
        `• Cập nhật: ${new Date(report.updated_at).toLocaleString('vi-VN')}`,
      replyMarkup: {
        inline_keyboard: [
          [{ text: '📋 Phản ánh của tôi', callback_data: 'menu_my_reports' }],
          [{ text: '⬅️ Quay lại Menu chính', callback_data: 'menu_main' }],
        ],
      },
      recognized: true,
      action: 'LOOKUP_SUCCESS',
    };
  }

  // 5. Link account: /link <CODE> or callback menu_link
  if (normalized === 'menu_link' || normalized === '/link') {
    return {
      chatId,
      text:
        '🔗 Để liên kết tài khoản CityEye nhận thông báo đẩy tự động:\n' +
        '1. Vào trang **Hồ sơ cá nhân** trên web CityEye → bấm **Tạo mã liên kết Telegram**.\n' +
        '2. Gửi lệnh `/link <MÃ_XÁC_NHẬN>` tại đây.',
      replyMarkup: {
        inline_keyboard: [[{ text: '⬅️ Quay lại Menu chính', callback_data: 'menu_main' }]],
      },
      recognized: true,
      action: 'LINK_PROMPT',
    };
  }

  if (normalized.startsWith('/link ')) {
    const linkCode = input.slice(6).trim().toUpperCase();
    const user = db
      .prepare('SELECT id, full_name FROM users WHERE upper(telegram_link_code) = ?')
      .get(linkCode) as { id: number; full_name: string } | undefined;

    if (!user) {
      return {
        chatId,
        text: `❌ Mã liên kết **${linkCode}** không hợp lệ hoặc đã hết hạn. Vui lòng tạo mã mới trong Hồ sơ cá nhân.`,
        replyMarkup: { inline_keyboard: MAIN_MENU_KEYBOARD },
        recognized: true,
        action: 'LINK_INVALID',
      };
    }

    db.prepare(
      'UPDATE users SET telegram_chat_id = ?, telegram_link_code = NULL, updated_at = ? WHERE id = ?',
    ).run(chatId, new Date().toISOString(), user.id);

    // Push unified notification through the shared notification event service
    createNotification(db, {
      userId: user.id,
      title: 'Liên kết Telegram thành công',
      message: `Tài khoản ${user.full_name} đã kết nối Telegram (chat_id: ${chatId}) để nhận thông báo trạng thái phản ánh.`,
      type: 'SUCCESS',
    });

    return {
      chatId,
      text: `✅ Liên kết thành công cho tài khoản **${user.full_name}**! Từ nay mọi cập nhật trạng thái phản ánh sẽ được đẩy tự động tới Telegram này.`,
      replyMarkup: { inline_keyboard: MAIN_MENU_KEYBOARD },
      recognized: true,
      action: 'LINK_SUCCESS',
    };
  }

  // 6. My reports
  if (normalized === 'menu_my_reports' || normalized === '/cuatoi') {
    const user = db
      .prepare('SELECT id, full_name FROM users WHERE telegram_chat_id = ?')
      .get(chatId) as { id: number; full_name: string } | undefined;
    if (!user) {
      return {
        chatId,
        text: '🔗 Bạn chưa liên kết tài khoản CityEye. Hãy dùng lệnh `/link <MÃ>` để xem danh sách phản ánh của mình.',
        replyMarkup: {
          inline_keyboard: [
            [{ text: '🔗 Hướng dẫn liên kết', callback_data: 'menu_link' }],
            [{ text: '⬅️ Quay lại Menu chính', callback_data: 'menu_main' }],
          ],
        },
        recognized: true,
        action: 'MY_REPORTS_UNLINKED',
      };
    }

    const rows = db
      .prepare(
        `SELECT code, title, status FROM reports WHERE reporter_id = ? ORDER BY created_at DESC LIMIT 5`,
      )
      .all(user.id) as { code: string; title: string; status: string }[];

    if (rows.length === 0) {
      return {
        chatId,
        text: `📋 Xin chào **${user.full_name}**, bạn chưa gửi phản ánh nào trên hệ thống.`,
        replyMarkup: { inline_keyboard: MAIN_MENU_KEYBOARD },
        recognized: true,
        action: 'MY_REPORTS_EMPTY',
      };
    }

    const lines = rows.map(
      (r, idx) => `${idx + 1}. **${r.code}** — ${r.title} (${STATUS_LABELS[r.status] ?? r.status})`,
    );
    return {
      chatId,
      text: `📋 **5 phản ánh gần nhất của ${user.full_name}:**\n${lines.join('\n')}`,
      replyMarkup: { inline_keyboard: MAIN_MENU_KEYBOARD },
      recognized: true,
      action: 'MY_REPORTS_LIST',
    };
  }

  // 7. Help
  if (normalized === 'menu_help' || normalized === '/help') {
    return {
      chatId,
      text:
        '❓ **Danh sách lệnh hỗ trợ của CityEye Bot:**\n' +
        '• `/start` hoặc `/menu` — Mở menu nút bấm chính\n' +
        '• `/phananh` — Hướng dẫn gửi phản ánh mới\n' +
        '• `/tracuu <MÃ>` — Tra cứu tiến độ phản ánh (vd: `/tracuu CE-2026-0001`)\n' +
        '• `/cuatoi` — Xem 5 phản ánh gần nhất của tài khoản đã liên kết\n' +
        '• `/link <MÃ>` — Liên kết tài khoản CityEye để nhận thông báo đẩy',
      replyMarkup: { inline_keyboard: MAIN_MENU_KEYBOARD },
      recognized: true,
      action: 'HELP',
    };
  }

  // 8. Invalid / unrecognized command fallback
  return {
    chatId,
    text:
      `⚠️ Xin lỗi, CityEye Bot chưa hiểu câu lệnh "${input}".\n` +
      'Vui lòng chọn một chức năng bằng nút bấm bên dưới hoặc gõ `/help` để xem cú pháp hợp lệ.',
    replyMarkup: { inline_keyboard: MAIN_MENU_KEYBOARD },
    recognized: false,
    action: 'UNKNOWN_COMMAND',
  };
}

export function createTelegramRouter(db: DatabaseSync): Router {
  const router = Router();

  // Telegram Webhook endpoint (supports standard Telegram Update payload & direct simulator payload)
  router.post('/webhook', (req, res) => {
    const body = req.body ?? {};
    const callback = body.callback_query;
    const message = body.message;

    const chatId = String(
      callback?.message?.chat?.id ??
        message?.chat?.id ??
        body.chatId ??
        '',
    ).trim();

    if (!chatId) {
      res.status(400).json({ error: 'Thiếu chatId trong dữ liệu Telegram webhook.' });
      return;
    }

    const text = String(message?.text ?? body.text ?? '');
    const callbackData = typeof callback?.data === 'string'
      ? callback.data
      : typeof body.callbackData === 'string'
        ? body.callbackData
        : undefined;

    const reply = handleTelegramBotInput(db, chatId, text, callbackData);
    res.json({ ok: true, reply });
  });

  // Return bot menu metadata for documentation / frontend helper
  router.get('/menu', (_req, res) => {
    res.json({
      commands: ['/start', '/menu', '/phananh', '/tracuu <mã>', '/cuatoi', '/link <mã>', '/help'],
      inlineKeyboard: MAIN_MENU_KEYBOARD,
    });
  });

  return router;
}
