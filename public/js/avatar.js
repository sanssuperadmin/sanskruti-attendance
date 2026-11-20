// Memoji-style avatars from the Tapback Memojis set (MIT, stored in /assets/memojis, 58 faces). Same name -> same face and colour.
// Works offline and needs no outside service. Falls back to coloured initials if an image is missing.
const COLORS = ['#F794E9', '#FF93B6', '#F5A67E', '#F9C584', '#A5ED9A', '#6CF2A2', '#5FECEE', '#87C6ED', '#AAC7DE', '#B3E0E0', '#C8B7FA', '#C7B8D2', '#DFC39E', '#C1D2BD', '#DCACA8'];
export const MEMOJI_COUNT = 58;
const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
export function avatar(name = '?', size = 36, url = '') {
  if (url && /^https:\/\//.test(url)) return `<img class="avatar" width="${size}" height="${size}" src="${url.replace(/"/g, '')}" referrerpolicy="no-referrer" alt="">`;
  const h = hash(String(name).toLowerCase().trim()), n = (h % MEMOJI_COUNT) + 1, bg = COLORS[(h >>> 8) % COLORS.length], flip = (h >>> 20) % 2 ? 'transform:scaleX(-1)' : '';
  const ini = String(name).split(' ').map((w) => w[0]).filter(Boolean).slice(0, 2).join('').toUpperCase().replace(/[<>&"']/g, '');
  return `<span class="avatar mj" style="width:${size}px;height:${size}px;background:${bg};font-size:${size / 2.8}px;color:transparent"><img src="/assets/memojis/${n}.webp" alt="" loading="lazy" decoding="async" style="${flip}" onerror="this.parentNode.style.color='#fff';this.remove()">${ini}</span>`;
}
