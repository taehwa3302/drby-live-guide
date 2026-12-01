// 라이브 가이드 사이트: Supabase(live_guides 표 + live-guide 비공개 버킷)에 읽고 저장한다.
// 화면 그리기는 /js/live-core.js(LiveCore), 디자인은 /css/live-guide.css (업체 전달용 파일도 같은 코드를 그대로 넣는다)
const BUCKET = 'live-guide';
const DRAFT_ID = '00000000-drafts'; // 제품 초안 보관용 행 (회차 목록에는 안 보임)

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
  let drafts = null; // 상세페이지 학습 초안 (비공개 보관함 drafts/products.json)
  async function loadDrafts() {
    if (drafts) return drafts;
    const { data, error } = await s.from('live_guides').select('data').eq('id', DRAFT_ID).maybeSingle();
    if (error || !data) throw new Error('초안 파일을 불러오지 못했어요');
    drafts = data.data.items || {};
    return drafts;
  }
  // ---------- 계절 ----------
  // 달 → 계절 키(초안 계절 문구 묶음)와 이름. 봄 3~5 / 여름 6~8 / 가을 9~11 / 겨울 12~2
  const SEASON_KEY = (mm) => (mm >= 3 && mm <= 5 ? 'spring' : mm >= 6 && mm <= 8 ? 'summer' : mm >= 9 && mm <= 11 ? 'fall' : 'winter');
  const SEASON_NAME = ['', '한겨울', '한겨울', '초봄', '봄', '늦봄', '초여름', '한여름', '한여름', '초가을', '가을', '늦가을', '초겨울'];
  const SEASON_WORDS = { spring: /봄|벚꽃|꽃가루|황사/, summer: /여름|무더위|폭염|장마|휴가철|물놀이|에어컨|냉방|열대야/, fall: /가을|단풍|낙엽|추석|할로윈|핼러윈/, winter: /겨울|난방|크리스마스|연말|성탄/ };
  const monthOf = (id, D) => Number((String(id || '').match(/^\d{4}(\d{2})/) || [])[1]) || Number((String((D && D.date) || '').match(/\d{4}\D+(\d{1,2})/) || [])[1]) || (new Date().getMonth() + 1);
  const normName = (n) => String(n || '').replace(/\s/g, '');
  const HAS_MARK = /\[[^\]\n]{1,12} 확인\]/;
  // 회차 날짜에 맞춰 각 제품의 <계절소구>를 바꾸고, 다른 계절·다른 달 표현이 남은 곳에 [계절 확인] 표시를 붙인다
  async function applySeason(D, id) {
    const mm = monthOf(id, D), key = SEASON_KEY(mm), label = SEASON_NAME[mm];
    const dr = await loadDrafts();
    const replaced = [], noDraft = [];
    let flagged = 0;
    const other = Object.entries(SEASON_WORDS).filter(([k]) => k !== key).map(([, re]) => re);
    const isOff = (t) => { const str = String(t || ''); if (!str.trim() || HAS_MARK.test(str)) return false; if (other.some((re) => re.test(str))) return true; const ms = [...str.matchAll(/(?:^|[^\d])(\d{1,2})월/g)].map((m) => +m[1]).filter((x) => x >= 1 && x <= 12); return ms.some((x) => x !== mm); };
    const flag = (o, k) => { if (isOff(o[k])) { o[k] = '[계절 확인] ' + o[k]; flagged++; } };
    for (const p of D.products || []) {
      const c = catalog.find((x) => normName(x.name) === normName(p.name));
      const sea = c && dr[c.slug] && dr[c.slug].seasons && dr[c.slug].seasons[key];
      let keep = null;
      const sec = (p.sections || []).find((x) => /소구점/.test(x.label) && !/추가/.test(x.label)) || (p.sections || []).find((x) => /소구/.test(x.label));
      if (sea && sea.length && sec) {
        const L = sec.lines || (sec.lines = []);
        const block = [`<계절소구 · ${label}>`, ...sea.map((x, i) => (i === 0 ? '[계절 확인] ' : '') + '· ' + x)];
        const h = L.findIndex((l) => /^\s*<\s*계절\s*소구/.test(String(l)));
        if (h >= 0) { let e = h + 1; while (e < L.length && !/^\s*</.test(String(L[e]))) e++; L.splice(h, e - h, ...block); keep = [h, h + block.length]; }
        else { const i2 = L.findIndex((l, i) => i > 0 && /^\s*</.test(String(l))); const at = i2 > 0 ? i2 : L.length; L.splice(at, 0, ...block); keep = [at, at + block.length]; }
        replaced.push(p.name);
      } else if (!sea) noDraft.push(p.name);
      flag(p, 'summary');
      for (const s2 of p.sections || []) (s2.lines || []).forEach((l, i) => { if (s2 === sec && keep && i >= keep[0] && i < keep[1]) return; flag(s2.lines, i); });
      for (const b of p.banners || []) { flag(b, 'title'); flag(b, 'detail'); }
    }
    for (const b of D.common_banners || []) { flag(b, 'title'); flag(b, 'detail'); }
    (D.notice || []).forEach((l, i) => flag(D.notice, i));
    for (const r of D.top_rows || []) flag(r, 'text');
    for (const e of D.events || []) flag(e, 'text');
    for (const it of (D.pip && D.pip.items) || []) flag(it, 'text');
    return { mm, label, replaced, noDraft, flagged };
  }
  const seasonReport = (r) => `${r.mm}월(${r.label}) 기준으로 계절 문구를 맞췄어요.\n· <계절소구> 바꾼 제품: ${r.replaced.join(', ') || '없음'}${r.noDraft.length ? `\n· 학습 초안이 없어 못 바꾼 제품: ${r.noDraft.join(', ')}` : ''}\n· 다른 계절·다른 달 표현이 남아 [계절 확인] 표시를 붙인 곳: ${r.flagged}곳 (주황 표시)\n확인 후 표시를 지우고 저장해 주세요.`;
  async function draftFor(name) {
    const norm = (n) => String(n || '').replace(/\s/g, '');
    const c = catalog.find((x) => norm(x.name) === norm(name)); if (!c) return null;
    const d0 = (await loadDrafts())[c.slug]; if (!d0) return null;
    const d = JSON.parse(JSON.stringify(d0));
    // 계절소구: 이 회차 날짜의 달로 계절을 골라 넣는다 (봄 3~5 / 여름 6~8 / 가을 9~10 / 겨울 11~2)
    const mm = Number((String((current && current.id) || '').match(/^\d{4}(\d{2})/) || [])[1]) || (new Date().getMonth() + 1);
    const key = SEASON_KEY(mm);
    const lines = ((d.seasons || {})[key] || []).map((x, i) => (i === 0 ? '[초안 확인] ' : '') + '· ' + x);
    (d.sections || []).forEach((sec) => { const i = (sec.lines || []).indexOf('@@SEASON@@'); if (i >= 0) { if (lines.length) sec.lines.splice(i, 1, ...lines); else sec.lines.splice(i - 1, 2); } });
    delete d.seasons; delete d.season_group;
    return d;
  }
  async function pickProduct(slug, D) {
    const c = catalog.find((x) => x.slug === slug); if (!c) return null;
    if (!allData) { const { data, error } = await s.from('live_guides').select('id,label,data').order('id', { ascending: false }); if (error) throw error; allData = data || []; }
    const norm = (n) => String(n || '').replace(/\s/g, '');
    let past = null, from = '';
    for (const g of allData) { if (g.id === current.id || String(g.id).startsWith('00000000')) continue; const hit = ((g.data && g.data.products) || []).find((pp) => norm(pp.name) === norm(c.name)); if (hit) { past = JSON.parse(JSON.stringify(hit)); from = g.label; break; } }
    let np;
    if (past) np = Object.assign(past, { name: c.name, color: past.color || c.color });
    else {
      let d = null; try { d = await draftFor(c.name); } catch (e) {}
      np = d ? { name: c.name, tag: '', summary: d.summary, sections: d.sections, banners: [] } : { name: c.name, tag: '', summary: '', sections: [{ label: '방송 핵심 포인트', lines: [''] }, { label: '소구점', lines: ['<위협소구>', ''] }, { label: '원료정보', lines: [''] }, { label: '제품정보', lines: [''] }, { label: '실제 리뷰글', lines: [''] }], banners: [] };
      if (d) from = '방송 이력 없음 → 상세페이지 학습 초안';
    }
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
    lives = (data || []).filter((l) => !String(l.id).startsWith('00000000'));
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

  async function saveNow(d) {
    const id = current.id;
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
      }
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
      uploadVideo: async (file) => {
        const ext = ((file.name.match(/\.(mp4|webm|mov|m4v)$/i) || [])[1] || 'mp4').toLowerCase();
        const path = `lives/${id}/vid/${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}.${ext}`;
        const { error: ue } = await s.storage.from(BUCKET).upload(path, file, { contentType: file.type || 'video/mp4', upsert: false });
        if (ue) throw new Error(/mime/i.test(ue.message) ? '보관함이 아직 영상 파일을 받지 않아요 (설정 필요)' : ue.message);
        urls.set(path, URL.createObjectURL(file));
        return 'lg:' + path;
      },
      onSwitch: (nid) => open(nid),
      onNew: () => createLive(),
      onSave: async (d) => {
        const prevUpdated = d.updated;
        d.updated = new Date().toLocaleDateString('ko-KR', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' }).replace(/\s/g, '').replace(/\.$/, '');
        try { await saveNow(d); } catch (e) { d.updated = prevUpdated; throw e; }
      },
      onExport: (d) => exportVendor(d, id),
      catalog, pickProduct, draftFor,
      onSeason: async (d) => seasonReport(await applySeason(d, id)),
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
    let rep = '';
    if (copy) { try { rep = seasonReport(await applySeason(base, id)); } catch (e) { rep = '계절 문구는 자동으로 맞추지 못했어요: ' + (e && e.message ? e.message : e); } }
    const { error } = await s.from('live_guides').insert({ id, label, data: base });
    if (error) { alert('회차를 만들지 못했어요: ' + error.message); return; }
    await listLives(); await open(id);
    if (rep) setTimeout(() => alert(rep), 300);
  }
  async function exportVendor(d, id) {
    const [css, core] = await Promise.all([fetch('/css/live-guide.css').then((r) => r.text()), fetch('/js/live-core.js').then((r) => r.text())]);
    // 큰 영상(15MB 넘는 라이브 영상)은 파일이 너무 커져서 업체용 파일에 넣지 않고 '별도 전달' 안내로 바꾼다
    const VID = /\.(mp4|webm|mov|m4v)$/i, BIG = 15 * 1024 * 1024;
    const conv0 = await mapStrings(d, async (str) => {
      if (!str.startsWith('lg:')) return str;
      const { data: blob, error } = await s.storage.from(BUCKET).download(str.slice(3));
      if (error) return '';
      if (VID.test(str) && blob.size > BIG) return 'skipvid:' + Math.round(blob.size / 1048576) + 'MB';
      return blobToDataURL(blob);
    });
    const dropBig = (o) => { if (Array.isArray(o)) { o.forEach(dropBig); return; } if (!o || typeof o !== 'object') return; for (const [k, v] of Object.entries(o)) { if (Array.isArray(v) && v.some((x) => typeof x === 'string' && x.startsWith('skipvid:'))) { const n = v.filter((x) => typeof x === 'string' && x.startsWith('skipvid:')); o[k] = v.filter((x) => !(typeof x === 'string' && x.startsWith('skipvid:'))); o.note = ((o.note ? o.note + '\n' : '') + `※ 영상 ${n.length}개는 용량이 커서 별도 파일로 전달드려요 (${n.map((x) => x.slice(8)).join(', ')})`); } else dropBig(v); } };
    dropBig(conv0); const conv = conv0;
    const json = JSON.stringify(conv).replace(/</g, '\\u003c');
    const title = (conv.title || '닥터바이 라이브 가이드') + ' · ' + (conv.date || '');
    const html = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><link rel="icon" href="data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%2237.6%20-6.2%2041.6%2041.6%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22logo_svg__a%22%20x1%3D%2249.999%25%22%20x2%3D%2249.999%25%22%20y1%3D%224.561%25%22%20y2%3D%22105.472%25%22%3E%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%23F4361D%22%3E%3C/stop%3E%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%23F61C00%22%3E%3C/stop%3E%3C/linearGradient%3E%3C/defs%3E%3Cpath%20fill%3D%22url%28%23logo_svg__a%29%22%20d%3D%22M77.605.806l-38.07%202.316a1.007%201.007%200%2000-.946%201.006v17.376c0%20.533.414.974.946%201.007l4.651.282v4.784c0%20.166.188.261.322.163l6.153-4.554%2026.944%201.64a1.009%201.009%200%20001.07-1.006V1.813a1.01%201.01%200%2000-1.07-1.007%22%3E%3C/path%3E%3Cpath%20fill%3D%22%23FFF%22%20d%3D%22M46.525%207.175h-2.339v11.012h6.52v-2.319h-4.181zm6.159%2011.012h2.339V7.175h-2.339zm21.067-8.693V7.175h-6.882v11.012h6.882v-2.319h-4.544v-2.104h3.8v-2.319h-3.8V9.494zM63.035%207.175l-1.954%208.223-1.953-8.223h-2.467l3.01%2011.012h2.821l3.009-11.012z%22%3E%3C/path%3E%3C/svg%3E"><title>${title.replace(/</g, '&lt;')}</title><link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/static/pretendard.min.css"><style>body{margin:0}${css}</style></head><body><div id="lg-app" class="lg"></div><script id="lg-data" type="application/json">${json}<\/script><script>${core.replace(/<\/script/gi, '<\\/script')}<\/script><script>LiveCore.mount(document.getElementById('lg-app'),{data:JSON.parse(document.getElementById('lg-data').textContent),readonly:true});<\/script></body></html>`;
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
