import { useState } from 'react';
import { Bot, Send, X } from 'lucide-react';
import { apiRequest } from '../api/client';

interface ChatMsg {
  sender: 'bot' | 'user';
  text: string;
  draft?: { title: string; description: string; categoryId: number };
}

export function ChatbotWidget({
  onUseDraft,
  isMockMode = false,
}: {
  onUseDraft?: (draft: { title: string; description: string; categoryId: number }) => void;
  isMockMode?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMsg[]>([
    {
      sender: 'bot',
      text: 'Xin chào! Mình là trợ lý CityEye. Bạn có thể hỏi quy trình, nhập mã (vd: CE-2026-0001) để tra cứu, hoặc mô tả sự cố để gợi ý gửi phản ánh.',
    },
  ]);

  const send = async (textToSend?: string) => {
    const msg = (textToSend ?? input).trim();
    if (!msg || loading) return;
    setMessages((prev) => [...prev, { sender: 'user', text: msg }]);
    if (!textToSend) setInput('');
    setLoading(true);
    if (isMockMode) {
      const lower = msg.toLowerCase();
      let reply =
        'Bạn đang ở chế độ dữ liệu giả. Vòng đời CityEye: Mới gửi → Đã tiếp nhận → Đang xử lý → Hoàn thành → Đã đóng (hoặc Mở lại tối đa 2 lần).';
      let draft: { title: string; description: string; categoryId: number } | undefined;
      if (lower.includes('ce-2026-0001')) {
        reply = 'Mã CE-2026-0001: "Ổ gà lớn trước số nhà 45 Lê Lợi" — Trạng thái: Mới gửi.';
      } else if (lower.includes('ẩn danh')) {
        reply =
          'Báo ẩn danh dành cho nhóm Trật tự/An ninh. Danh tính được ẩn với mọi vai trò (chỉ Admin cấp cao xem được).';
      } else if (msg.length > 12 && !msg.endsWith('?')) {
        reply = 'Mình đã gợi ý sẵn nội dung để bạn điền nhanh vào biểu mẫu phản ánh:';
        draft = { title: msg.slice(0, 60), description: msg, categoryId: 3 };
      }
      setMessages((prev) => [...prev, { sender: 'bot', text: reply, draft }]);
      setLoading(false);
      return;
    }
    try {
      const res = await apiRequest<{
        reply: string;
        draft?: { title: string; description: string; categoryId: number };
      }>('/chatbot/ask', {
        method: 'POST',
        body: JSON.stringify({ message: msg }),
      });
      setMessages((prev) => [
        ...prev,
        { sender: 'bot', text: res.reply, draft: res.draft },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          sender: 'bot',
          text: err instanceof Error ? err.message : 'Không thể kết nối trợ lý.',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {open && (
        <div className="chatbot-panel">
          <div
            style={{
              background: 'linear-gradient(135deg, #0d9488, #0284c7)',
              color: '#fff',
              padding: '12px 14px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600 }}>
              <Bot size={18} /> Trợ lý CityEye
            </div>
            <button
              onClick={() => setOpen(false)}
              style={{
                background: 'transparent',
                border: 'none',
                color: '#fff',
                cursor: 'pointer',
              }}
            >
              <X size={18} />
            </button>
          </div>

          <div
            style={{
              padding: '8px 10px',
              display: 'flex',
              gap: 6,
              flexWrap: 'wrap',
              borderBottom: '1px solid var(--border)',
              background: 'var(--surface-alt)',
            }}
          >
            {[
              { label: 'Tra cứu CE-2026-0001', value: 'CE-2026-0001' },
              { label: 'Quy trình & SLA', value: 'Quy trình xử lý?' },
              { label: 'Báo ẩn danh', value: 'Báo ẩn danh?' },
              { label: 'Mở lại phản ánh', value: 'Mở lại phản ánh như thế nào?' },
              { label: 'Kiểm tra GPS', value: 'Tại sao kiểm tra GPS?' },
              { label: 'Gợi ý: Đèn đường hỏng', value: 'Đèn đường trước ngõ 12 bị tắt tối om' },
            ].map((q) => (
              <button key={q.label} className="btn btn-sm" onClick={() => send(q.value)}>
                {q.label}
              </button>
            ))}
          </div>

          <div
            style={{
              flex: 1,
              overflowY: 'auto',
              padding: 12,
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
            }}
          >
            {messages.map((m, idx) => (
              <div
                key={idx}
                style={{
                  alignSelf: m.sender === 'user' ? 'flex-end' : 'flex-start',
                  maxWidth: '86%',
                  background: m.sender === 'user' ? '#0d9488' : '#f1f5f9',
                  color: m.sender === 'user' ? '#fff' : '#0f172a',
                  padding: '8px 11px',
                  borderRadius: 10,
                  fontSize: '0.86rem',
                  whiteSpace: 'pre-wrap',
                }}
              >
                {m.text}
                {m.draft && onUseDraft && (
                  <div style={{ marginTop: 8 }}>
                    <button
                      className="btn btn-sm btn-primary"
                      onClick={() => {
                        onUseDraft(m.draft!);
                        setOpen(false);
                      }}
                    >
                      Điền sẵn vào form phản ánh
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              send();
            }}
            style={{
              padding: 10,
              borderTop: '1px solid var(--border)',
              display: 'flex',
              gap: 8,
            }}
          >
            <input
              className="input"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Nhập câu hỏi hoặc mã CE-..."
            />
            <button className="btn btn-primary" type="submit" disabled={loading}>
              <Send size={15} />
            </button>
          </form>
        </div>
      )}

      <button className="btn btn-primary chatbot-fab" onClick={() => setOpen((v) => !v)}>
        <Bot size={18} /> Trợ lý AI
      </button>
    </>
  );
}
