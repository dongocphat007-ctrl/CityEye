import crypto from 'node:crypto';
import type { CategoryRow, Urgency } from '../types.js';

export function computeImageHash(imageData: string): string {
  return crypto.createHash('sha256').update(imageData.trim()).digest('hex');
}

export interface AiAnalysisResult {
  suggestedCategoryId: number | null;
  suggestedCategoryName: string | null;
  confidence: number;
  urgency: Urgency;
  flagged: boolean;
  flagReason: string | null;
  imageHashes: string[];
  tags: string[];
}

const CATEGORY_KEYWORDS: Record<string, string[]> = {
  ELECTRIC_WATER: [
    'điện',
    'đèn',
    'cột điện',
    'dây điện',
    'chập',
    'mất điện',
    'nước',
    'ống nước',
    'rò rỉ',
    'vỡ ống',
    'cống',
    'ngập',
    'hố ga',
    'chiếu sáng',
  ],
  SANITATION: [
    'rác',
    'bẩn',
    'mùi hôi',
    'vệ sinh',
    'xà bần',
    'xác động vật',
    'nước thải',
    'bãi rác',
    'thu gom',
    'ô nhiễm',
    'cây đổ',
  ],
  TRAFFIC: [
    'ổ gà',
    'đường',
    'vỉa hè',
    'giao thông',
    'đèn tín hiệu',
    'biển báo',
    'sụt lún',
    'kẹt xe',
    'nắp cống',
    'cầu',
    'hẻm',
    'lấn chiếm lòng đường',
  ],
  PUBLIC_ORDER: [
    'trật tự',
    'an ninh',
    'ồn ào',
    'karaoke',
    'đánh nhau',
    'tệ nạn',
    'cờ bạc',
    'ma túy',
    'trộm',
    'cướp',
    'lấn chiếm',
    'hành hung',
    'đỗ xe trái phép',
  ],
};

const SPAM_PATTERNS = [
  'quảng cáo',
  'bán hàng',
  'cho vay',
  'tín dụng đen',
  'cá độ',
  'nhà cái',
  'khiêu dâm',
  '18+',
  'spam',
  'lừa đảo',
  'khuyến mãi',
  'giảm giá sốc',
];

const CRITICAL_PATTERNS = [
  'chập điện',
  'cháy',
  'rò rỉ gas',
  'sụt lún',
  'đứt dây điện',
  'hành hung',
  'tai nạn',
  'nguy hiểm tính mạng',
];

const HIGH_PATTERNS = [
  'vỡ ống',
  'ngập',
  'mất điện',
  'nắp cống mất',
  'ổ gà lớn',
  'tệ nạn',
  'trộm',
  'cướp',
  'khẩn cấp',
];

export function analyzeReportContent(params: {
  title: string;
  description: string;
  images: string[];
  categories: CategoryRow[];
  existingHashes: Set<string>;
}): AiAnalysisResult {
  const text = `${params.title} ${params.description}`.toLowerCase();
  const imageHashes = params.images.map(computeImageHash);

  let bestCategory: CategoryRow | null = null;
  let bestScore = 0;
  const matchedTags: string[] = [];

  for (const cat of params.categories) {
    const keywords = CATEGORY_KEYWORDS[cat.code] ?? [];
    let hits = 0;
    for (const kw of keywords) {
      if (text.includes(kw)) {
        hits += 1;
        matchedTags.push(kw);
      }
    }
    if (hits > bestScore) {
      bestScore = hits;
      bestCategory = cat;
    }
  }

  const confidence = bestScore > 0 ? Math.min(0.96, 0.62 + bestScore * 0.1) : 0.45;

  let urgency: Urgency = 'MEDIUM';
  if (CRITICAL_PATTERNS.some((p) => text.includes(p))) {
    urgency = 'CRITICAL';
  } else if (HIGH_PATTERNS.some((p) => text.includes(p))) {
    urgency = 'HIGH';
  } else if (text.length < 25) {
    urgency = 'LOW';
  }

  const flagReasons: string[] = [];
  const spamMatch = SPAM_PATTERNS.find((p) => text.includes(p));
  if (spamMatch) {
    flagReasons.push(`Nội dung chứa từ khóa nghi ngờ spam/quảng cáo ("${spamMatch}")`);
  }

  const normalizedChars = params.description.replace(/\s+/g, '');
  if (normalizedChars.length < 10) {
    flagReasons.push('Mô tả quá ngắn hoặc thiếu thông tin thực tế');
  }
  if (/(.)\1{6,}/.test(normalizedChars)) {
    flagReasons.push('Phát hiện chuỗi ký tự lặp bất thường nghi là spam');
  }

  const duplicateHash = imageHashes.find((h) => params.existingHashes.has(h));
  if (duplicateHash) {
    flagReasons.push('Ảnh đính kèm trùng lặp hash với phản ánh đã gửi trước đó');
  }

  // Check malformed or suspiciously tiny placeholder images (< 40 bytes)
  if (params.images.some((img) => img.startsWith('data:image/') && img.length < 60)) {
    flagReasons.push('Ảnh có kích thước bất thường hoặc không hợp lệ');
  }

  return {
    suggestedCategoryId: bestCategory ? bestCategory.id : null,
    suggestedCategoryName: bestCategory ? bestCategory.name : null,
    confidence: Number(confidence.toFixed(2)),
    urgency,
    flagged: flagReasons.length > 0,
    flagReason: flagReasons.length > 0 ? flagReasons.join('; ') : null,
    imageHashes,
    tags: Array.from(new Set(matchedTags)),
  };
}
