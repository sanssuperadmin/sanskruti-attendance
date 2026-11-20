// Memoji-style avatars from DiceBear (free, loads in the browser). Falls back to coloured initials if offline.
const COLORS = ['#ff8a65', '#4db6ac', '#7986cb', '#f06292', '#ffb74d', '#64b5f6', '#a1887f', '#81c784'];
export function avatar(name = '?', size = 36, url = '') {
  if (url && /^https:\/\//.test(url)) return `<img class="avatar" width="${size}" height="${size}" src="${url.replace(/"/g, '')}" referrerpolicy="no-referrer" alt="">`;
  const seed = encodeURIComponent(name), ini = name.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase();
  const bg = COLORS[[...name].reduce((a, c) => a + c.charCodeAt(0), 0) % COLORS.length];
  return `<img class="avatar" width="${size}" height="${size}" loading="lazy" src="https://api.dicebear.com/9.x/avataaars/svg?seed=${seed}&backgroundColor=ffd9b3,c0e8ff,d5f5d0,ffd5dc,e5dcff"
   onerror="this.outerHTML='<span class=avatar style=&quot;width:${size}px;height:${size}px;background:${bg};font-size:${size / 2.8}px&quot;>${ini}</span>'" alt="">`;
}
