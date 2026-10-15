// 라이브 가이드 사이트: Supabase(live_guides 표 + live-guide 비공개 버킷)에 읽고 저장한다.
// 화면 그리기는 /js/live-core.js(LiveCore), 디자인은 /css/live-guide.css (업체 전달용 파일도 같은 코드를 그대로 넣는다)
const BUCKET = 'live-guide';

function todayId() { const d = new Date(); const p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}`; }
function collectPaths(obj, out = new Set()) {
  if (typeof obj === 'string') { if (obj.startsWith('lg:')) out.add(obj.slice(3)); }
  else if (Array.isArray(obj)) obj.forEach((x) => collectPaths(x, out));
  else if (obj && typeof obj === 'object') Object.values(obj).forEach((x) => collectPaths(x, out));
  return out;
}
function mapStrings(obj, fn) {
  if (typeof obj === 'string') return fn(obj);
  if (Array.isArray(obj)) return Promise.all(obj.map((x) => mapStrings(x, fn)));
  if (obj && typeof obj === 'object') return Promise.all(Object.entries(obj).map(async ([k, v]) => [k, await mapStrings(v, fn)])).then(Object.fromEntries);
  return Promise.resolve(obj);
}
const blobToDataURL = (b) => new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = rej; fr.readAsDataURL(b); });
const dataURLToBlob = async (u) => (await fetch(u)).blob();

export async function initLiveGuide({ s, email, isAdmin }) {
  if (!window.LiveCore) await import('/js/live-core.js');
  const app = document.getElementById('lg-app');
  const nav = document.querySelector('body > nav');
  if (nav) app.style.setProperty('--navh', nav.offsetHeight + 'px');
  const urls = new Map(); // storage path -> url
  let catalog = [];
  try { const cr = await fetch('/data/products.json', { cache: 'no-store' }); if (cr.ok) catalog = (await cr.json()).items || []; } catch (e) {}
  let allData = null; // 지난 회차 내용 (제품 선택 때 한 번만 불러옴)
  async function pickProduct(slug, D) {
    const c = catalog.find((x) => x.slug === slug); if (!c) return null;
    if (!allData) { const { data, error } = await s.from('live_guides').select('id,label,data').order('id', { ascending: false }); if (error) throw error; allData = data || []; }
    const norm = (n) => String(n || '').replace(/\s/g, '');
    let past = null, from = '';
    for (const g of allData) { if (g.id === current.id) continue; const hit = ((g.data && g.data.products) || []).find((pp) => norm(pp.name) === norm(c.name)); if (hit) { past = JSON.parse(JSON.stringify(hit)); from = g.label; break; } }
    const np = past ? Object.assign(past, { name: c.name, color: past.color || c.color }) : { name: c.name, tag: '', summary: '', sections: [{ label: '방송 핵심 포인트', lines: [''] }, { label: '소구점', lines: ['<위협소구>', ''] }, { label: '원료정보', lines: [''] }, { label: '제품정보', lines: [''] }, { label: '실제 리뷰글', lines: [''] }], banners: [] };
    np.sub = np.sub || c.sub; np.photo = c.photo; np.color = np.color || c.color;
    np.prices = c.prices.map((x) => ({ ...x }));
    if (from) np._from = from;
    await sign(collectPaths(np));
    return np;
  }
  let current = null; let view = null; let lives = [];
  const msg = (t) => { app.innerHTML = `<div style="padding:60px 20px;text-align:center;color:#5D6470">${t}</div>`; };

  async function listLives() {
    const { data, error } = await s.from('live_guides').select('id,label,updated_at').order('id', { ascending: false });
    if (error) throw error;
    lives = data || [];
  }
  async function sign(paths) {
    const need = [...paths].filter((p) => !urls.has(p));
    for (let i = 0; i < need.length; i += 100) {
      const chunk = need.slice(i, i + 100);
      const { data, error } = await s.storage.from(BUCKET).createSignedUrls(chunk, 60 * 60 * 6);
      if (!error && data) data.forEach((d, j) => { if (d.signedUrl) urls.set(chunk[j], d.signedUrl); });
    }
  }
  const img = (src) => (src && src.startsWith('lg:') ? (urls.get(src.slice(3)) || '') : src);

  async function open(id) {
    allData = null;
    msg('라이브 가이드를 불러오는 중...');
    const { data, error } = await s.from('live_guides').select('id,label,data,updated_at,updated_by').eq('id', id).maybeSingle();
    if (error || !data) { msg('이 회차를 불러오지 못했어요. 새로고침해 주세요.'); return; }
    current = data;
    await sign(new Set([...collectPaths(data.data), ...collectPaths(catalog)]));
    const u = new URL(location.href); u.searchParams.delete('tab'); u.searchParams.set('live', id); u.hash = ''; history.replaceState(null, '', u);
    view = window.LiveCore.mount(app, {
      data: data.data, readonly: false,
      lives: lives.map((l) => ({ id: l.id, label: l.label })), currentId: id,
      img,
      upload: async (file, maxW, shrink) => {
        const durl = await shrink(file, maxW);
        const blob = await dataURLToBlob(durl);
        const ext = blob.type === 'image/webp' ? 'webp' : 'jpg';
        const path = `lives/${id}/${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}.${ext}`;
        const { error: ue } = await s.storage.from(BUCKET).upload(path, blob, { contentType: blob.type, upsert: false });
        if (ue) throw ue;
        urls.set(path, durl);
        return 'lg:' + path;
      },
      onSwitch: (nid) => open(nid),
      onNew: () => createLive(),
      onSave: async (d) => {
        const { data: rows, error: se } = await s.from('live_guides').update({ data: d, label: makeLabel(d, current.label) }).eq('id', id).eq('updated_at', current.updated_at).select('updated_at,label');
        if (se) throw se;
        if (!rows || !rows.length) {
          const { data: now } = await s.from('live_guides').select('updated_at,updated_by').eq('id', id).maybeSingle();
          if (!confirm(`${now ? now.updated_by : '다른 사람'}님이 먼저 이 회차를 저장했어요. 내 수정으로 덮어쓸까요? (덮어쓰기 전 내용은 기록으로 남아요)`)) throw new Error('저장을 취소했어요');
          const r2 = await s.from('live_guides').update({ data: d, label: makeLabel(d, current.label) }).eq('id', id).select('updated_at,label');
          if (r2.error) throw r2.error;
          current.updated_at = r2.data[0].updated_at;
        } else current.updated_at = rows[0].updated_at;
        await listLives();
      },
      onExport: (d) => exportVendor(d, id),
      catalog, pickProduct,
      onDelete: async (did) => {
        const { data: gone, error: de } = await s.from('live_guides').delete().eq('id', did).select('id');
        if (de || !gone || !gone.length) { alert('삭제하지 못했어요' + (de ? ': ' + de.message : ' (권한을 확인해 주세요)')); return; }
        await listLives(); if (lives.length) open(lives[0].id); else msg('회차가 없어요. 새로고침 후 "＋ 새 회차"로 만들어 주세요.');
      },
    });
  }
  function makeLabel(d, fallback) {
    const m = String(d.date || '').match(/(\d{4})\D+(\d{1,2})\D+(\d{1,2})/);
    if (!m) return fallback;
    const wd = (String(d.date).match(/\((.)\)/) || [])[1];
    return `${m[1].slice(2)}.${m[2].padStart(2, '0')}.${m[3].padStart(2, '0')}${wd ? ` (${wd})` : ''}${/고양이/.test(fallback) ? ' 고양이' : ''}`;
  }
  async function createLive() {
    const date = prompt('새 라이브 날짜를 숫자 8자리로 적어 주세요 (예: 20261117)', '');
    if (!date) return;
    if (!/^\d{8}$/.test(date)) { alert('숫자 8자리로 적어 주세요. 예: 20261117'); return; }
    let id = date; let n = 2; while (lives.some((l) => l.id === id)) id = `${date}-${n++}`;
    const copy = current && confirm(`지금 보고 있는 회차(${current.label}) 내용을 복사해서 시작할까요?\n취소를 누르면 빈 회차로 만들어요.`);
    const y = date.slice(0, 4), mo = +date.slice(4, 6), d = +date.slice(6, 8);
    const wd = '일월화수목금토'[new Date(+y, mo - 1, d).getDay()];
    const base = copy ? JSON.parse(JSON.stringify(current.data)) : { title: '닥터바이 라이브 가이드', products: [], events: [], top_rows: [], notice: [], brand: [], common_banners: [], pop: { title: '', images: [] } };
    Object.assign(base, { date: `${y}년 ${mo}월 ${d}일 (${wd})`, updated: new Date().toLocaleDateString('ko-KR').replace(/\s/g, '').replace(/\.$/, ''), live_url: copy ? '' : '' });
    const label = `${y.slice(2)}.${String(mo).padStart(2, '0')}.${String(d).padStart(2, '0')} (${wd})`;
    const { error } = await s.from('live_guides').insert({ id, label, data: base });
    if (error) { alert('회차를 만들지 못했어요: ' + error.message); return; }
    await listLives(); open(id);
  }
  async function exportVendor(d, id) {
    const [css, core] = await Promise.all([fetch('/css/live-guide.css').then((r) => r.text()), fetch('/js/live-core.js').then((r) => r.text())]);
    const conv = await mapStrings(d, async (str) => {
      if (!str.startsWith('lg:')) return str;
      const { data: blob, error } = await s.storage.from(BUCKET).download(str.slice(3));
      return error ? '' : blobToDataURL(blob);
    });
    const json = JSON.stringify(conv).replace(/</g, '\\u003c');
    const title = (conv.title || '닥터바이 라이브 가이드') + ' · ' + (conv.date || '');
    const html = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>${title.replace(/</g, '&lt;')}</title><link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/static/pretendard.min.css"><style>body{margin:0}${css}</style></head><body><div id="lg-app" class="lg"></div><script id="lg-data" type="application/json">${json}<\/script><script>${core.replace(/<\/script/gi, '<\\/script')}<\/script><script>LiveCore.mount(document.getElementById('lg-app'),{data:JSON.parse(document.getElementById('lg-data').textContent),readonly:true});<\/script></body></html>`;
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([html], { type: 'text/html' }));
    a.download = `닥터바이_라이브가이드_${id}_업체전달.html`; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  }

  addEventListener('beforeunload', (e) => { if (view && view.isDirty()) { e.preventDefault(); e.returnValue = ''; } });
  try {
    await listLives();
    if (!lives.length) { msg('아직 등록된 라이브 가이드가 없어요.'); return; }
    const want = new URLSearchParams(location.search).get('live');
    const t = todayId();
    const upcoming = [...lives].filter((l) => l.id.slice(0, 8) >= t).sort((a, b) => a.id.localeCompare(b.id))[0];
    open(lives.some((l) => l.id === want) ? want : (upcoming ? upcoming.id : lives[0].id));
  } catch (e) {
    msg('라이브 가이드 기능이 아직 준비되지 않았어요. (DB 설정 필요)');
  }
}
