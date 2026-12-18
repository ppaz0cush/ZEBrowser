/** Deterministic pseudo-random content so screenshots and reviews are repeatable. */

function hashString(value: string): number {
  let hash = 2166136261
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }
  return hash >>> 0
}

export interface Rng {
  next: () => number
  int: (max: number) => number
  pick: <T>(items: readonly T[]) => T
  /** Up to `count` distinct items in random order. */
  sample: <T>(items: readonly T[], count: number) => T[]
}

export function createRng(seed: string): Rng {
  let state = hashString(seed) || 1
  const next = () => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  return {
    next,
    int: (max) => Math.floor(next() * max),
    pick: (items) => items[Math.floor(next() * items.length)],
    sample: (items, count) => {
      const pool = [...items]
      for (let index = pool.length - 1; index > 0; index -= 1) {
        const swap = Math.floor(next() * (index + 1))
        ;[pool[index], pool[swap]] = [pool[swap], pool[index]]
      }
      return pool.slice(0, count)
    },
  }
}

/** Human-friendly relative time for mock posts. */
export function relativeTime(minutes: number): string {
  if (minutes < 2) return 'Just now'
  if (minutes < 60) return `${minutes} min`
  if (minutes < 24 * 60) return `${Math.floor(minutes / 60)} h`
  return minutes < 48 * 60 ? 'Yesterday' : `${Math.floor(minutes / (24 * 60))} days`
}

/** Muted, theme-aware placeholder colour for mock images. */
export function swatch(hue: number): string {
  return `color-mix(in oklch, oklch(0.62 0.08 ${hue}) 42%, var(--canvas))`
}

export const PEOPLE = [
  'Trần Minh Khoa',
  'Lê Thu Hà',
  'Phạm Quốc Bảo',
  'Nguyễn Hoàng Yến',
  'Đỗ Gia Huy',
  'Võ Ngọc Ánh',
  'Bùi Thanh Tâm',
  'Hoàng Đức Anh',
  'Alex Morgan',
  'Priya Raman',
  'Daniel Weber',
  'Mai Linh Studio',
] as const

export const SOCIAL_POSTS = [
  'Cuối tuần này ai đi cà phê sách ở quận 3 không? Mình mới tìm được một quán rất yên tĩnh.',
  'Just finished migrating our team wiki. Took longer than expected, but search finally works.',
  'Thanh lý màn hình 27 inch, còn bảo hành 8 tháng. Ưu tiên giao dịch trực tiếp.',
  'Photos from the Đà Lạt trip are up — the weather was perfect for once.',
  'Nhóm mình đang tuyển thêm 2 bạn frontend, ưu tiên biết React và TypeScript.',
  'Reminder: community meetup moved to Thursday 7 PM. Same place, bring a friend.',
  'Có ai dùng thử bàn phím cơ low-profile chưa? Gõ lâu có mỏi tay không?',
  'New recipe night: bánh xèo with a crispy twist. Recipe in the comments.',
] as const

export const FORUM_REPLIES = [
  'Theo kinh nghiệm của mình thì nên chờ thêm vài tuần, cuối năm giá thường giảm nhẹ.',
  'Fen check lại nguồn trước đã, nguồn yếu thì nâng cấp gì cũng không ổn định.',
  'Mình dùng con này được 2 năm rồi, chạy mát, không có vấn đề gì đáng kể.',
  'Thớt cho xin thêm thông tin cấu hình hiện tại với ngân sách dự kiến nhé.',
  'Hóng thêm review thực tế, mấy bài quảng cáo đọc mãi cũng chán.',
  'Chuẩn bài, đầu tư thì cứ đều đặn, đừng tất tay theo tin đồn.',
  'Góc này đẹp quá, cho mình xin tên quán với địa chỉ được không?',
  'Mình nghĩ nên tách nhỏ vấn đề ra, thử từng bước một sẽ dễ tìm lỗi hơn.',
] as const

export const FORUM_THREADS = [
  'Bàn về RAM DDR5 giá rẻ cuối năm',
  'Tư vấn build PC 25 triệu cho đồ họa nhẹ',
  'Hỏi về đầu tư chứng khoán 2027 cho người mới',
  'Review tai nghe chống ồn tầm trung',
  'Kinh nghiệm thuê nhà gần trung tâm',
  'Chia sẻ lộ trình học lập trình web',
  'Giá vàng hôm nay — cập nhật liên tục',
  'Góc khoe góc làm việc cuối năm',
  'Laptop văn phòng pin trâu dưới 20 triệu',
  'Thảo luận phim cuối tuần',
] as const

export const SWATCH_HUES = [40, 150, 230, 90, 300, 200, 20, 120] as const
