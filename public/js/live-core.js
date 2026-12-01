/* 닥터바이 라이브 가이드 화면 (사이트와 업체 전달용 파일이 같이 쓰는 코드, 외부 의존 없음)
   LiveCore.mount(root, opts)
   opts = { data, readonly, lives:[{id,label}], currentId, img(src)->url, upload(file,maxW)->Promise<src>,
            onSwitch(id), onNew(), onSave(data)->Promise, onExport(data), onDirty(bool), canDelete, onDelete(id) } */
(function (G) {
  'use strict';
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const won = (n) => (n === '' || n == null || isNaN(n)) ? '-' : Number(n).toLocaleString('ko-KR') + '원';
  const MKR = /\[(3\.0 확인|10\/29 확인|확인 필요|[^\]\n]{1,12} 확인)\]/;
  const MKG = /\[(3\.0 확인|10\/29 확인|확인 필요|[^\]\n]{1,12} 확인)\]\s*/g;
  const hasMk = (s) => MKR.test(String(s || ''));
  // ==글자== 형광펜, **글자** 굵게 (업체 전달용 파일에도 그대로 보임)
  const emph = (h) => String(h).replace(/==(.+?)==/g, '<mark class="em">$1</mark>').replace(/\*\*(.+?)\*\*/g, '<strong class="bd">$1</strong>');
  const withChk = (s) => emph(esc(s).replace(MKG, (m, g) => `<span class="chk">${g}</span>`));
  // 라이브 혜택가 자동 계산 (9/21 엑셀 수식과 같음): (상시가 - 차감액) x (1 - 구간 할인율), 10원 단위 올림
  const DEFAULT_RULE = { minus: 2000, tiers: [{ min: 100000, pct: 15 }, { min: 50000, pct: 10 }], round: 10 };
  let RULE = DEFAULT_RULE;
  const num = (v) => (v === '' || v == null || isNaN(v)) ? null : Number(v);
  const calcLive = (regular) => {
    const g = num(regular); if (g == null) return null;
    const r = RULE || DEFAULT_RULE; const tiers = [...(r.tiers || [])].filter((x) => num(x.min) != null && num(x.pct) != null).sort((a, b) => b.min - a.min);
    const tier = tiers.find((x) => g >= x.min);
    const v = (g - (num(r.minus) || 0)) * (1 - (tier ? tier.pct : 0) / 100);
    const step = num(r.round) || 1;
    return Math.ceil(Math.round(v * 1000) / 1000 / step) * step;
  };
  const isAuto = (x) => num(x.live) == null;
  const liveOf = (x) => isAuto(x) ? calcLive(x.regular) : num(x.live);
  const rate = (x) => { const lv = liveOf(x); const base = num(x.list) || num(x.regular); return (base && lv != null) ? (base - lv) / base * 100 : null; };
  const LAYOUT = ['방송 핵심 포인트', '소구점', '원료정보', '제품정보', '실제 리뷰글', '건강정보', '키워드', '추가 소구점'];
  const SEC_OPTS = LAYOUT;
  const SL_LOGO = `<svg xmlns="http://www.w3.org/2000/svg" width="79" height="28" viewBox="0 0 79 28"><title id="wa_logo_title">쇼핑라이브</title><defs><linearGradient id="lgsl_grad" x1="49.999%" x2="49.999%" y1="4.561%" y2="105.472%"><stop offset="0%" stop-color="#F4361D"></stop><stop offset="100%" stop-color="#F61C00"></stop></linearGradient></defs><g fill="none" fill-rule="evenodd"><path fill="url(#lgsl_grad)" d="M77.605.806l-38.07 2.316a1.007 1.007 0 00-.946 1.006v17.376c0 .533.414.974.946 1.007l4.651.282v4.784c0 .166.188.261.322.163l6.153-4.554 26.944 1.64a1.009 1.009 0 001.07-1.006V1.813a1.01 1.01 0 00-1.07-1.007"></path><path fill="#1E1E1E" d="M13.196 13.841h-2.524a.216.216 0 00-.216.216v3.623H7.885v-3.623a.215.215 0 00-.216-.216H5.145a.216.216 0 00-.216.216v3.623H.354a.215.215 0 00-.215.215v2.122c0 .12.096.216.215.216h17.633a.216.216 0 00.215-.216v-2.122a.215.215 0 00-.215-.215h-4.575v-3.623a.216.216 0 00-.216-.216"></path><path fill="#1E1E1E" d="M2.985 14.204L9.17 9.418l6.186 4.786a.215.215 0 00.303-.041l1.403-1.873a.219.219 0 00-.041-.3L11.34 7.6a1.635 1.635 0 01-.632-1.29V4.222a.215.215 0 00-.215-.215H7.847a.214.214 0 00-.215.215V6.31c0 .505-.234.98-.633 1.29L1.32 11.99a.216.216 0 00-.041.3l1.401 1.873c.072.095.21.115.304.04M31.886 3.414v10.028c0 .12.097.216.217.216h2.544c.12 0 .215-.097.215-.216V3.414a.215.215 0 00-.215-.216h-2.544a.217.217 0 00-.217.216m-8.902 7.28h2.78V6.103h-2.78v4.59zm6.983 0H28.49V6.102h1.478c.12 0 .215-.096.215-.215V3.85a.215.215 0 00-.215-.216H18.706a.216.216 0 00-.215.216v2.037c0 .119.097.215.215.215h1.543v4.592h-1.543a.215.215 0 00-.215.215v2.037c0 .119.097.215.215.215h11.261c.12 0 .215-.096.215-.215v-2.037a.215.215 0 00-.215-.215zm1.237 8.586c0 1.336-1.14 2.424-2.54 2.424-1.401 0-2.54-1.088-2.54-2.424 0-1.336 1.139-2.423 2.54-2.423 1.4 0 2.54 1.087 2.54 2.423m-2.54-5.116c-2.97 0-5.386 2.295-5.386 5.116 0 2.821 2.416 5.116 5.386 5.116 2.969 0 5.385-2.295 5.385-5.116 0-2.821-2.416-5.116-5.385-5.116"></path><path fill="#FFF" d="M46.525 7.175h-2.339v11.012h6.52v-2.319h-4.181zm6.159 11.012h2.339V7.175h-2.339zm21.067-8.693V7.175h-6.882v11.012h6.882v-2.319h-4.544v-2.104h3.8v-2.319h-3.8V9.494zM63.035 7.175l-1.954 8.223-1.953-8.223h-2.467l3.01 11.012h2.821l3.009-11.012z"></path></g></svg>`;

  function normalize(D) {
    D.products = D.products || [];
    D.products.forEach((p) => {
      p.key = p.key || ('p' + Math.random().toString(36).slice(2, 8));
      p.prices = p.prices || []; p.banners = p.banners || []; p.sections = p.sections || [];
      p.prices.forEach((x) => { if (!x.opt) x.opt = /3개/.test(x.name || '') ? '3개 세트' : '1개'; });
      p.color = p.color || '#6B7280';
    });
    D.price_rule = D.price_rule || JSON.parse(JSON.stringify(DEFAULT_RULE));
    D.pip = D.pip || { note: '라이브 화면 위에 작게 띄우는 문구예요. 문구는 20자 이내로 짧게, 해당 제품 설명할 때 띄워 주세요.', items: [] };
    D.pip.items = D.pip.items || []; D.pip.items.forEach((x) => { x.images = x.images || []; });
    D.pop = D.pop || { title: '', images: [] }; D.pop.images = D.pop.images || [];
    D.common_banners = D.common_banners || []; D.events = D.events || []; D.top_rows = D.top_rows || [];
    D.notice = D.notice || []; D.brand = D.brand || [];
    return D;
  }

  function mount(root, opts) {
    if (root.__lgAbort) root.__lgAbort.abort();
    const AC = new AbortController(); root.__lgAbort = AC; const SIG = { signal: AC.signal };
    const D = normalize(opts.data);
    RULE = D.price_rule;
    const IMG = (s) => (s ? (opts.img ? opts.img(s) : s) : '');
    // 영상(mp4 등)도 이미지 칸에 같이 넣을 수 있다
    const isVid = (s) => /^data:video\//.test(String(s || '')) || /\.(mp4|webm|mov|m4v)(\?|#|$)/i.test(String(s || ''));
    const MEDIA = (s, lazy = true) => isVid(s) ? `<video src="${esc(IMG(s))}" controls muted loop playsinline preload="metadata"></video>` : `<img ${lazy ? 'loading="lazy" ' : ''}src="${esc(IMG(s))}" alt="">`;
    let EDIT = false, CUR = 'overview', DIRTY = false;
    const $ = (sel) => root.querySelector(sel);

    // ---------- shell ----------
    const lives = opts.lives || [];
    root.innerHTML = `
<header class="lg-top"><div class="lg-wrap lg-hd">
  <div class="lg-logo"><span class="lg-dr">Dr<span>.</span>BY</span><span class="lg-x">×</span><span class="lg-sl">${SL_LOGO}</span></div>
  <div class="lg-ttl"><h1 data-r="title"></h1><div class="lg-meta" data-r="meta"></div></div>
  <a class="lg-btn" data-r="live" target="_blank" rel="noopener">라이브 페이지 열기 ↗</a>
  ${opts.readonly ? '' : '<label class="lg-toggle"><input type="checkbox" data-r="chk" checked> 확인 필요 표시</label>'}
</div>
${lives.length ? `<div class="lg-wrap"><div class="lg-lives" data-r="lives"></div></div>` : ''}
${opts.readonly ? '' : `<div class="lg-wrap"><div class="lg-toolbar">
  <button class="lg-btn blue" data-r="mode">✏️ 편집하기</button>
  ${opts.onSave ? '<button class="lg-btn line" data-r="save">💾 저장</button>' : ''}
  ${opts.onSeason ? '<button class="lg-btn line" data-act="season" title="이 회차 날짜 기준으로 계절 문구를 맞춰요">🍂 계절 문구 맞추기</button>' : ''}
  ${opts.onExport ? '<button class="lg-btn" data-r="export">업체 전달용 파일 받기</button>' : ''}
  ${opts.onDelete ? '<button class="lg-btn danger" data-act="delLive">🗑 이 회차 삭제</button>' : ''}
  <span class="lg-st" data-r="status"></span></div>
  <div class="lg-legend">주황 표시 = 내부 확인 필요 항목. 업체 전달용 파일에서는 표시와 편집 기능이 빠집니다.</div></div>`}
</header>
<nav class="lg-tabs"><div class="lg-wrap" data-r="tabs"></div></nav>
<main class="lg-main"><div class="lg-wrap" data-r="panels"></div></main>
<footer class="lg-foot" data-r="foot"></footer>
<div class="lg-zoom" data-r="zoom"><img alt=""></div>
<div class="lg-fmt" data-r="fmt"><button data-fmt="**" title="굵게"><b>B</b> 굵게</button><button data-fmt="==" title="형광펜"><span class="hl">🖍 형광펜</span></button><button data-fmt="clear" title="서식 지우기">✕ 지우기</button></div>
<div class="lg-modal" data-r="modal"><div class="lg-mbox"><div class="lg-micon">🗑</div><div class="lg-mtitle">정말로 이 회차를 삭제하시겠습니까?</div><div class="lg-mdesc" data-r="mdesc"></div><div class="lg-mbtns"><button class="lg-btn line" data-r="mno">아니요</button><button class="lg-btn red" data-r="myes">삭제</button></div></div></div>`;
    const R = (k) => root.querySelector(`[data-r="${k}"]`);
    if (opts.readonly) root.classList.add('hide-chk');

    // ---------- view helpers ----------
    function lineHTML(raw) {
      const s = String(raw).replace(/\s+$/, '');
      if (!s.trim()) return '<div class="gap"></div>';
      const m = s.match(MKR); const mk = !!m;
      const core = s.replace(MKG, '').trim(); let cls = 'p', txt = core;
      if (/^<.*>$/.test(core)) { cls = 'h'; txt = core.replace(/^<|>$/g, ''); }
      else if (/^•/.test(core)) { cls = 'b'; txt = core.replace(/^•\s*/, ''); }
      else if (/^-\s?/.test(core)) { cls = 'd'; txt = core.replace(/^-\s*/, ''); }
      else if (/^·/.test(core)) { cls = 's'; txt = core.replace(/^·\s*/, ''); }
      else if (/^:/.test(core)) { cls = 'n'; txt = core.replace(/^:\s*/, ''); }
      else if (/^(→|->|🡢)/.test(core)) { cls = 'ar'; }
      else if (/^\/==/.test(core)) { cls = 'hl'; txt = core.replace(/^\/==\s*/, ''); }
      else if (/^※/.test(core)) { cls = 'note'; }
      return `<div class="ln ${cls}${mk ? ' mk' : ''}">${mk ? `<span class="chk">${esc(m[1])}</span>` : ''}${emph(esc(txt))}</div>`;
    }
    const linesHTML = (arr) => (arr || []).map(lineHTML).join('');
    function splitAppeal(lines) {
      const g = []; let cur = null;
      (lines || []).forEach((l) => {
        const t = String(l).replace(MKG, '').trim();
        const isH = /^<.*>$/.test(t) || /^(•\s*)?[^,.:()]{1,16}소구$/.test(t);
        if (isH) { cur = { title: t.replace(/^<|>$/g, '').replace(/^•\s*/, ''), lines: [] }; g.push(cur); }
        else { if (!cur) { cur = { title: '', lines: [] }; g.push(cur); } cur.lines.push(l); }
      });
      return g.filter((x) => x.lines.some((y) => String(y).trim()));
    }
    const photo = (src) => src ? `<img src="${esc(IMG(src))}" alt="">` : '<div class="ph0">사진 없음</div>';
    function bannerCard(b) {
      const im = (b.images && b.images.length) ? `<div class="imgs">${b.images.map((s) => MEDIA(s)).join('')}</div>` : `<div class="noimg">${esc(b.note || '시안 준비 중').replace(/\n/g, '<br>')}</div>`;
      return `<div class="bc">${im}<div class="bd"><div class="ty">${esc(b.type || '')}${b.group ? ' · ' + esc(b.group) : ''}</div><div class="tt">${withChk(b.title)}</div><div class="dt">${withChk(b.detail)}</div>${b.images && b.images.length && b.note ? `<div class="muted" style="margin-top:6px">${esc(b.note)}</div>` : ''}</div></div>`;
    }

    function productView(p, idx) {
      const secs = p.sections; const find = (k) => secs.find((s) => s.label === k);
      const sid = (s) => `${p.key}-s${secs.indexOf(s)}`;
      const priceCards = p.prices.map((x) => `<div class="pcard"><div class="o">${esc(x.opt)} 라이브 혜택가</div><div class="lp">${won(liveOf(x))}</div><div class="rp"><span class="strike">${won(x.list)}</span> · 상시 ${won(x.regular)}${rate(x) != null ? ` · <b>${Math.round(rate(x))}%</b>` : ''}</div></div>`).join('');
      const links = p.prices.filter((x) => x.link).map((x) => `<a class="lg-btn line" href="${esc(x.link)}" target="_blank" rel="noopener">${esc(x.opt)} 상품 페이지 ↗</a>`).join(' ');
      const ordered = [...LAYOUT.map(find).filter(Boolean), ...secs.filter((s) => !LAYOUT.includes(s.label))];
      const jump = `<a href="#${p.key}-top">제품 요약·가격</a>` + ordered.map((s) => `<a href="#${sid(s)}">${s.important ? '⭐ ' : ''}${esc(s.label.replace('실제 리뷰글', '리뷰'))}</a>`).join('') + (p.banners.length ? `<a href="#${p.key}-banner">송출 배너·영상</a>` : '');
      let h = `<section class="hero" id="${p.key}-top"><div class="ph">${photo(p.photo)}</div>
        <div><span class="badge">${idx + 1}번째 제품${p.tag ? ' · ' + esc(p.tag) : ''}</span><h2>${esc(p.name)}</h2><div class="sbt">${esc(p.sub)}</div>
        ${p.summary ? `<div class="sum ${hasMk(p.summary) ? 'mk' : ''}">${withChk(p.summary)}</div>` : ''}<div class="pc">${priceCards}</div>${links}</div></section>`;
      const title = (s, extra = '') => `<h2 class="sec ${s.important ? 'impt' : ''}" id="${sid(s)}">${esc(s.label)}${s.important ? '<span class="impb">⭐ 꼭 강조해 주세요</span>' : ''}${extra}</h2>`;
      const lw = (s) => (s.lines || []).reduce((a, l) => a + Math.max(1, Math.ceil(String(l).length / 38)), 0);
      let two = [];
      const flushTwo = () => {
        if (!two.length) return;
        const ws = two.map(lw); const split = two.length === 2 && Math.abs(ws[0] - ws[1]) <= 0.35 * Math.max(...ws);
        if (split) h += `<div class="grid2">${two.map((s) => `<div>${title(s)}<div class="card">${linesHTML(s.lines)}</div></div>`).join('')}</div>`;
        else h += two.map((s) => title(s) + `<div class="card">${linesHTML(s.lines)}</div>`).join('');
        two = [];
      };
      ordered.forEach((s) => {
        const L = s.label;
        if (L === '원료정보' || L === '제품정보') { two.push(s); if (two.length === 2) flushTwo(); return; }
        flushTwo();
        if (/키워드/.test(L)) {
          const kw = s.keywords || []; const mx = Math.max(1, ...kw.map((x) => x[1] || 0));
          h += title(s, ' <span class="muted" style="font-weight:500">방송 멘트 참고용 · 월간 검색 수</span>') + `<div class="card"><div class="kw">${kw.map(([k, n]) => `<div class="r"><span>${esc(k)}</span><span class="bar"><i style="width:${Math.max(3, (n || 0) / mx * 100)}%"></i></span><span class="n">${n != null && n !== '' ? Number(n).toLocaleString() : ''}</span></div>`).join('')}</div>${(s.lines || []).filter((x) => String(x).trim()).length ? `<div style="margin-top:12px">${linesHTML(s.lines)}</div>` : ''}</div>`;
        } else if (L === '소구점') {
          const gs = splitAppeal(s.lines);
          const wt = (g) => 2 + g.lines.reduce((a, l) => a + Math.max(1, Math.ceil(String(l).length / 38)), 0);
          const card = (g) => `<div class="card">${g.title ? `<h4>${emph(esc(g.title))}</h4>` : ''}${linesHTML(g.lines)}</div>`;
          const cols = [[], []], sum = [0, 0];
          gs.forEach((g) => { const i = sum[0] <= sum[1] ? 0 : 1; cols[i].push(g); sum[i] += wt(g); });
          const one = gs.length < 2 || Math.abs(sum[0] - sum[1]) > 0.35 * Math.max(sum[0], sum[1]);
          h += title(s) + (one ? `<div class="appeal one fixed1"><div class="acol">${gs.map(card).join('')}</div></div>` : `<div class="appeal">${cols.map((c) => `<div class="acol">${c.map(card).join('')}</div>`).join('')}</div>`);
        } else if (/리뷰/.test(L)) {
          h += title(s) + `<div class="rv">${(s.lines || []).filter((x) => String(x).trim()).map((x) => /^※/.test(String(x).trim()) ? `<div class="q" style="border-style:dashed"><p class="muted">${withChk(x)}</p></div>` : `<div class="q ${hasMk(x) ? 'mk' : ''}"><p>${withChk(x)}</p></div>`).join('')}</div>`;
        } else {
          h += title(s) + `<div class="card ${/핵심|추가/.test(L) ? 'key' : ''} ${s.important ? 'imp' : ''}">${linesHTML(s.lines)}</div>`;
        }
      });
      flushTwo();
      if (p.banners.length) h += `<h2 class="sec" id="${p.key}-banner">송출 배너·영상</h2><div class="bn">${p.banners.map(bannerCard).join('')}</div>`;
      return `<div class="pwrap"><aside class="side"><div class="sh">${idx + 1}. ${esc(p.name)}</div>${jump}<a class="top" href="#${p.key}-top">↑ 맨 위로</a></aside><div class="pmain">${h}</div></div>`;
    }

    function overviewView() {
      const ps = D.products;
      let h = `<div class="info">
        <div class="card"><div class="k">라이브 일시</div><div class="v">${esc(D.date)}\n${esc(D.time)}</div></div>
        <div class="card"><div class="k">라이브 제품</div><div class="v">${ps.length}개 제품</div></div>
        <div class="card"><div class="k">혜택 유지 기간</div><div style="font-weight:600;font-size:15px;margin-top:4px">${String(D.period || '').split('\n').map((l) => `<div class="${hasMk(l) ? 'ln mk' : ''}">${withChk(l)}</div>`).join('') || '<span class="muted">-</span>'}</div></div></div>`;
      if (ps.length) {
        h += `<h2 class="sec">진행 순서 <span class="muted" style="font-weight:500">누르면 제품별 가이드로 이동</span></h2><div class="order">${ps.map((p, i) => `<button class="oc" style="--c:${p.color}" data-go="${p.key}"><span class="num">${i + 1}</span>${photo(p.photo)}<div class="nm">${esc(p.name)}</div><div class="sb">${esc(p.sub)} ${p.tag ? `<span class="badge">${esc(p.tag)}</span>` : ''}</div></button>`).join('')}</div>`;
        const rows = ps.map((p) => p.prices.map((x, j) => `<tr>${j == 0 ? `<td class="l" rowspan="${p.prices.length}"><div class="pname">${p.photo ? `<img src="${esc(IMG(p.photo))}" alt="">` : ''}${esc(p.name)}</div></td>` : ''}<td>${esc(x.opt)}</td><td class="hide-m strike">${won(x.list)}</td><td>${won(x.regular)}</td><td class="live">${won(liveOf(x))}</td><td><b>${rate(x) != null ? Math.round(rate(x)) + '%' : '-'}</b></td><td class="hide-m">${x.link ? `<a href="${esc(x.link)}" target="_blank" rel="noopener">열기 ↗</a>` : ''}</td></tr>`).join('')).join('');
        if (rows) h += `<h2 class="sec">가격표</h2><table class="price"><thead><tr><th style="text-align:left">제품</th><th>구성</th><th class="hide-m">정가</th><th>상시가</th><th>라이브 혜택가</th><th>할인율</th><th class="hide-m">링크</th></tr></thead><tbody>${rows}</tbody></table>`;
      } else h += `<div class="card" style="margin-top:20px">아직 등록된 제품이 없어요.${opts.readonly ? '' : ' 편집하기 → 라이브 제품 순서에서 제품을 추가해 주세요.'}</div>`;
      const evs = D.events.filter((e, i) => !D.events.some((o, j) => j !== i && String(o.text).length > String(e.text).length && String(o.text).includes(e.text) && e.text));
      const evHTML = (arr) => arr.map((e) => `<div class="ev"><span class="k">${e.kind === '구매 혜택' ? '혜택' : '이벤트'}</span><div class="t ${hasMk(e.text) ? 'mk' : ''}">${withChk(e.text)}${e.link ? ` <a class="muted" href="${esc(e.link)}" target="_blank" rel="noopener">상품 보기 ↗</a>` : ''}</div></div>`).join('') || '<span class="muted">-</span>';
      h += `<div class="grid2"><div><h2 class="sec">구매 혜택</h2><div class="card">${evHTML(evs.filter((e) => e.kind === '구매 혜택'))}</div></div><div><h2 class="sec">시청자 이벤트</h2><div class="card">${evHTML(evs.filter((e) => e.kind !== '구매 혜택'))}</div>
        ${D.top_rows.length ? `<h2 class="sec">공통 멘트</h2><div class="card">${D.top_rows.map((r) => `<div class="ev"><span class="k">${esc(r.label)}</span><div class="t ${hasMk(r.text) ? 'mk' : ''}">${withChk(r.text)}</div></div>`).join('')}</div>` : ''}</div></div>`;
      if (D.notice.length || D.brand.length) h += `<div class="grid2">${D.notice.length ? `<div><h2 class="sec">진행 톤 · 공지</h2><div class="card">${linesHTML(D.notice)}</div></div>` : ''}${D.brand.length ? `<div><h2 class="sec">브랜드 소개</h2><div class="card">${linesHTML(D.brand)}</div></div>` : ''}</div>`;
      return h;
    }
    function pipView() {
      const it = D.pip.items;
      return `<h2 class="sec">PIP 요청 <span class="muted" style="font-weight:500">라이브 화면 위 작은 문구</span></h2>
        ${D.pip.note ? `<div class="pipnote ${hasMk(D.pip.note) ? 'mk' : ''}">${withChk(D.pip.note)}</div>` : ''}
        ${it.length ? `<div class="pipgrid">${it.map((x, i) => `<div class="pipc ${hasMk(x.text + x.sub + x.note) ? 'mk' : ''}">
          <div class="piph"><span class="pipn">PIP ${i + 1}</span>${x.product ? `<span class="pipp">${esc(x.product)}</span>` : ''}</div>
          <div class="pipt">${withChk(x.text || '')}</div>${x.sub ? `<div class="pips">${withChk(x.sub)}</div>` : ''}
          ${x.note ? `<div class="pipm">${withChk(x.note)}</div>` : ''}
          ${x.images && x.images.length ? `<div class="pipimgs">${x.images.map((s) => MEDIA(s)).join('')}</div>` : ''}</div>`).join('')}</div>` : '<div class="card muted">등록된 PIP가 없어요.</div>'}`;
    }
    function bannerView() {
      return pipView() + `<h2 class="sec">공통 배너 · 오프닝</h2>${D.common_banners.length ? `<div class="bn">${D.common_banners.map(bannerCard).join('')}</div>` : '<div class="card muted">등록된 공통 배너가 없어요.</div>'}
        <h2 class="sec">POP 판넬</h2><div class="card"><div class="muted" style="margin-bottom:12px;white-space:pre-line">${esc(D.pop.title)}</div>${D.pop.images.length ? `<div class="bn">${D.pop.images.map((s) => `<div class="bc"><div class="imgs"><img loading="lazy" src="${esc(IMG(s))}" alt=""></div></div>`).join('')}</div>` : '<span class="muted">등록된 POP 이미지가 없어요.</span>'}</div>`;
    }

    // ---------- editors ----------
    const fIn = (p, label, val, type = 'text') => `<label class="fld"><span>${label}</span><input type="${type === 'num' ? 'number' : (type === 'color' ? 'color' : 'text')}" data-p="${p}" data-t="${type}" value="${esc(val ?? '')}"></label>`;
    const fTa = (p, label, val, kind = 'text', hint = '') => { const v = kind === 'lines' ? (val || []).join('\n') : kind === 'kw' ? (val || []).map((x) => x[0] + ' | ' + (x[1] ?? '')).join('\n') : (val || ''); const rows = Math.min(24, Math.max(2, String(v).split('\n').length + 1)); return `<label class="fld"><span>${label}</span><textarea rows="${rows}" data-p="${p}" data-t="${kind}">${esc(v)}</textarea></label>${hint ? `<div class="edhint">${hint}</div>` : ''}`; };
    const ctl = (p) => `<button class="lg-btn sm line" data-act="up" data-p="${p}" title="위로">↑</button><button class="lg-btn sm line" data-act="down" data-p="${p}" title="아래로">↓</button><button class="lg-btn sm danger" data-act="del" data-p="${p}">삭제</button>`;
    const imgList = (p, arr, single = false) => `<div class="thumbs" data-dropp="${p}" data-single="${single ? 1 : 0}">${(single ? (arr ? [arr] : []) : (arr || [])).map((s, i) => `<div class="th">${MEDIA(s, false)}<div class="x">${single ? '' : `<button data-act="up" data-p="${p}.${i}" title="앞으로">←</button><button data-act="down" data-p="${p}.${i}" title="뒤로">→</button>`}<button data-act="${single ? 'clear' : 'del'}" data-p="${single ? p : p + '.' + i}" title="삭제">✕</button></div></div>`).join('')}<label class="up">＋ 이미지·영상<br>${single ? '교체' : '추가'}<input type="file" accept="${single ? 'image/*' : 'image/*,video/mp4,video/webm,video/quicktime'}" ${single ? '' : 'multiple'} data-up="${p}" data-single="${single ? 1 : 0}"></label></div>`;
    const HELP = `<div class="help"><b>편집 방법</b> · 글 상자 한 줄 = 화면 한 줄. 줄 맨 앞 기호로 모양이 정해져요: <code>&lt;제목&gt;</code> 소제목 · <code>•</code> 굵은 항목 · <code>-</code> 점 항목 · <code>·</code> 들여쓴 항목 · <code>:</code> 설명 · <code>/==</code> 강조 상자 · <code>※</code> 작은 메모 · <code>[확인 필요]</code> 주황 표시(업체 파일에선 숨김) · <b>굵게·형광펜:</b> 글 상자에서 글자를 드래그하면 바로 옆에 <b>B 굵게 / 🖍 형광펜 / ✕ 지우기</b> 버튼이 떠요 (업체 파일에도 보여요).<br>이미지는 ＋ 칸을 누르거나 끌어다 놓으면 돼요. 다 고친 뒤 <b>💾 저장</b>을 눌러야 팀원 화면에도 반영돼요.</div>`;
    function bannerEditor(p, b, i, withGroup = false) {
      return `<div class="ecard"><h3>배너 ${i + 1}<span class="sp"></span>${ctl(p + '.' + i)}</h3>
        <div class="row c3">${fIn(p + '.' + i + '.type', '종류 (상단배너·GIF·영상 등)', b.type)}${withGroup ? fIn(p + '.' + i + '.group', '구분', b.group) : ''}${fIn(p + '.' + i + '.note', '메모 (이미지 없을 때 표시)', b.note)}</div>
        <div class="row c2">${fTa(p + '.' + i + '.title', '배너 문구', b.title)}${fTa(p + '.' + i + '.detail', '설명·멘트', b.detail)}</div>
        <div class="fld"><span>배너 이미지</span></div>${imgList(p + '.' + i + '.images', b.images)}</div>`;
    }
    function productEditor(p, idx) {
      const P = `products.${idx}`;
      let h = HELP + `<div class="ecard"><h3>제품 기본 정보<span class="sp"></span><button class="lg-btn sm line" data-act="up" data-p="${P}">순서 ←</button><button class="lg-btn sm line" data-act="down" data-p="${P}">순서 →</button>${opts.draftFor ? `<button class="lg-btn sm emb2" data-act="fillDraft" data-p="${P}">📘 상세페이지 학습 초안 채우기</button>` : ''}<button class="lg-btn sm danger" data-act="del" data-p="${P}">이 제품 삭제</button></h3>
        <div class="row" style="grid-template-columns:150px 1fr;gap:16px"><div><div class="fld"><span>제품 사진</span></div>${imgList(P + '.photo', p.photo, true)}</div>
        <div><div class="row c4">${fIn(P + '.name', '제품명', p.name)}${fIn(P + '.sub', '한 줄 설명', p.sub)}${fIn(P + '.tag', '뱃지 (BEST·신제품 등)', p.tag)}${fIn(P + '.color', '대표 색', p.color, 'color')}</div>
        ${fTa(P + '.summary', '핵심 요약 (맨 위 회색 상자)', p.summary)}</div></div></div>`;
      h += `<div class="ecard"><h3>가격 <span class="muted" style="font-weight:500">할인율은 정가·라이브 혜택가로 자동 계산</span><span class="sp"></span><button class="lg-btn sm line" data-act="push" data-p="${P}.prices" data-tpl="price">＋ 구성 추가</button></h3>
        ${p.prices.map((x, i) => `<div class="row c5">${fIn(`${P}.prices.${i}.opt`, '구성', x.opt)}${fIn(`${P}.prices.${i}.list`, '정가', x.list, 'num')}${fIn(`${P}.prices.${i}.regular`, '상시가', x.regular, 'num')}${fIn(`${P}.prices.${i}.live`, '라이브 혜택가 (비우면 자동)', x.live, 'num')}${fIn(`${P}.prices.${i}.link`, '상품 링크', x.link)}<div style="padding-top:22px">${ctl(`${P}.prices.${i}`)}</div></div><div class="autohint" data-auto="${P}.prices.${i}"></div>`).join('')}</div>`;
      p.sections.forEach((s, i) => {
        const sp = `${P}.sections.${i}`;
        h += `<div class="ecard"><h3><input class="secname" data-p="${sp}.label" data-t="text" value="${esc(s.label)}"><label class="impchk"><input type="checkbox" data-p="${sp}.important" data-t="bool" ${s.important ? 'checked' : ''}> ⭐ 업체에 강조할 항목</label><span class="sp"></span>${ctl(sp)}</h3>
          ${/키워드/.test(s.label) ? fTa(sp + '.keywords', '키워드 | 검색 수 (한 줄에 하나)', s.keywords, 'kw') + fTa(sp + '.lines', '키워드 아래 메모', s.lines, 'lines') : fTa(sp + '.lines', '내용', s.lines, 'lines', s.label === '소구점' ? '&lt;위협소구&gt; 처럼 꺾쇠로 감싼 줄마다 카드가 나뉘어요.' : (/리뷰/.test(s.label) ? '한 줄 = 리뷰 카드 하나' : ''))}</div>`;
      });
      h += `<div class="ecard addrow"><b>항목 추가</b>${SEC_OPTS.map((o) => `<button class="lg-btn sm ghost" data-act="push" data-p="${P}.sections" data-tpl="section" data-label="${o}">＋ ${o}</button>`).join('')}<button class="lg-btn sm ghost" data-act="push" data-p="${P}.sections" data-tpl="section" data-label="새 항목">＋ 직접 입력</button></div>`;
      h += `<h2 class="sec">송출 배너·영상 <button class="lg-btn sm blue" data-act="push" data-p="${P}.banners" data-tpl="banner">＋ 배너 추가</button></h2>` + p.banners.map((b, i) => bannerEditor(P + '.banners', b, i)).join('');
      return h;
    }
    function overviewEditor() {
      let h = HELP + `<div class="ecard"><h3>라이브 기본 정보</h3><div class="row c3">${fIn('title', '페이지 제목', D.title)}${fIn('date', '라이브 날짜', D.date)}${fIn('time', '시간', D.time)}</div>
        <div class="row c2">${fIn('live_url', '라이브 페이지 링크', D.live_url)}<label class="fld"><span>업데이트 날짜 (저장하면 오늘 날짜로 자동 변경)</span><input type="text" value="${esc(D.updated || '')}" disabled style="background:#F1EEEA;color:#5D6470"></label></div>${fTa('period', '혜택 유지 기간', D.period)}</div>`;
      const PR = D.price_rule;
      h += `<div class="ecard"><h3>라이브 혜택가 자동 계산 규칙 <span class="muted" style="font-weight:500">이 회차 모든 제품에 적용</span></h3>
        <div class="row c3">${fIn('price_rule.minus', '기본 차감액 (원) · 예: 라이브 1,000 + 알림쿠폰 1,000', PR.minus, 'num')}${fIn('price_rule.round', '올림 단위 (원)', PR.round, 'num')}<div></div></div>
        ${(PR.tiers || []).map((x, i) => `<div class="row c3">${fIn(`price_rule.tiers.${i}.min`, `구간 ${i + 1}: 상시가가 이 금액 이상이면`, x.min, 'num')}${fIn(`price_rule.tiers.${i}.pct`, '추가 할인율 (%)', x.pct, 'num')}<div style="padding-top:22px">${ctl('price_rule.tiers.' + i)}</div></div>`).join('')}
        <button class="lg-btn sm ghost" data-act="push" data-p="price_rule.tiers" data-tpl="tier">＋ 할인 구간 추가</button>
        <div class="edhint" style="margin-top:10px">계산: (상시가 − 차감액) × (1 − 구간 할인율), ${esc(PR.round || 10)}원 단위 올림 · 할인율 = (정가 − 라이브 혜택가) ÷ 정가. 제품 가격 칸의 "라이브 혜택가"를 비워두면 이 규칙으로 자동 계산되고, 숫자를 넣으면 그 값이 우선이에요.</div></div>`;
      const cat = opts.catalog || [];
      const pick = cat.length ? `<select class="pick" data-r="pick"><option value="">＋ 제품 선택해서 추가</option>${['강아지', '고양이'].map((sp) => `<optgroup label="${sp}">${cat.filter((c) => c.species === sp).map((c) => `<option value="${esc(c.slug)}">${esc(c.name)}${c.sub ? ' · ' + esc(c.sub) : ''}${D.products.some((p) => p.name === c.name) ? ' (이미 있음)' : ''}</option>`).join('')}</optgroup>`).join('')}</select>` : '';
      h += `<div class="ecard"><h3>라이브 제품 순서<span class="sp"></span>${pick}<button class="lg-btn sm ghost" data-act="push" data-p="products" data-tpl="product">＋ 직접 입력</button></h3>${cat.length ? '<div class="edhint">목록에서 고르면 제품명·사진·정가·상시가·상품 링크가 자동으로 채워지고, 지난 회차에 같은 제품이 있으면 가장 최근 가이드 내용(소구점·원료·리뷰·배너)도 같이 불러와요. 라이브 혜택가만 직접 넣어 주세요.</div>' : ''}${D.products.map((p, i) => `<div class="prow"><b>${i + 1}</b>${p.photo ? `<img src="${esc(IMG(p.photo))}" alt="">` : ''}<span>${esc(p.name)}</span>${ctl('products.' + i)}</div>`).join('')}<div class="edhint" style="margin-top:8px">가격·내용은 각 제품 탭에서 고쳐요.</div></div>`;
      h += `<div class="ecard"><h3>구매 혜택 · 시청자 이벤트<span class="sp"></span><button class="lg-btn sm line" data-act="push" data-p="events" data-tpl="event">＋ 추가</button></h3>${D.events.map((e, i) => `<div class="row ev4"><label class="fld"><span>구분</span><select data-p="events.${i}.kind" data-t="text"><option ${e.kind === '구매 혜택' ? 'selected' : ''}>구매 혜택</option><option ${e.kind !== '구매 혜택' ? 'selected' : ''}>시청자 이벤트</option></select></label>${fTa(`events.${i}.text`, '내용', e.text)}${fIn(`events.${i}.link`, '링크 (선택)', e.link)}<div style="padding-top:22px">${ctl('events.' + i)}</div></div>`).join('')}</div>`;
      h += `<div class="ecard"><h3>공통 멘트<span class="sp"></span><button class="lg-btn sm line" data-act="push" data-p="top_rows" data-tpl="toprow">＋ 추가</button></h3>${D.top_rows.map((r, i) => `<div class="row ev3">${fIn(`top_rows.${i}.label`, '제목', r.label)}${fTa(`top_rows.${i}.text`, '내용', r.text)}<div style="padding-top:22px">${ctl('top_rows.' + i)}</div></div>`).join('')}</div>`;
      h += `<div class="row c2"><div class="ecard">${fTa('notice', '진행 톤 · 공지', D.notice, 'lines')}</div><div class="ecard">${fTa('brand', '브랜드 소개', D.brand, 'lines')}</div></div>`;
      return h;
    }
    function pipEditor() {
      return `<h2 class="sec">PIP 요청 <button class="lg-btn sm blue" data-act="push" data-p="pip.items" data-tpl="pip">＋ PIP 추가</button></h2>
        <div class="ecard">${fTa('pip.note', 'PIP 안내 문구 (맨 위에 보여요)', D.pip.note)}</div>
        ${D.pip.items.map((x, i) => `<div class="ecard"><h3>PIP ${i + 1}<span class="sp"></span>${ctl('pip.items.' + i)}</h3>
          <div class="row c2">${fIn(`pip.items.${i}.product`, '어느 제품 / 언제 띄울지 (예: 브레스 소개 중)', x.product)}<label class="fld"><span>PIP 문구 <b class="cnt" data-cnt="pip.items.${i}.text"></b></span><input type="text" data-p="pip.items.${i}.text" data-t="text" value="${esc(x.text ?? '')}" placeholder="20자 이내 권장"></label></div>
          <div class="row c2">${fIn(`pip.items.${i}.sub`, '보조 문구 (선택)', x.sub)}${fTa(`pip.items.${i}.note`, '업체 전달 메모 (선택)', x.note)}</div>
          <div class="fld"><span>참고 이미지 (선택)</span></div>${imgList(`pip.items.${i}.images`, x.images)}</div>`).join('')}`;
    }
    function bannerPanelEditor() {
      return HELP + pipEditor() + `<h2 class="sec">공통 배너 · 오프닝 <button class="lg-btn sm blue" data-act="push" data-p="common_banners" data-tpl="banner">＋ 배너 추가</button></h2>${D.common_banners.map((b, i) => bannerEditor('common_banners', b, i, true)).join('')}
        <h2 class="sec">POP 판넬</h2><div class="ecard">${fTa('pop.title', 'POP 안내 문구', D.pop.title)}<div class="fld"><span>POP 이미지</span></div>${imgList('pop.images', D.pop.images)}</div>`;
    }

    // ---------- render ----------
    function fitCols() {
      if (innerWidth <= 760) return;
      root.querySelectorAll('.pmain .grid2').forEach((g) => { g.classList.remove('stack'); const cs = [...g.querySelectorAll(':scope>div>.card')]; if (cs.length !== 2) return; cs.forEach((c) => (c.style.flex = 'none')); const [a, b] = cs.map((c) => c.getBoundingClientRect().height); cs.forEach((c) => (c.style.flex = '')); if (Math.abs(a - b) > 110) g.classList.add('stack'); });
      root.querySelectorAll('.pmain .appeal:not(.fixed1)').forEach((ap) => { ap.classList.remove('one'); const cols = [...ap.querySelectorAll(':scope>.acol')]; if (cols.length !== 2) return; const [a, b] = cols.map((c) => c.getBoundingClientRect().height); if (Math.abs(a - b) > 160) ap.classList.add('one'); });
    }
    function spy() {
      const as = [...root.querySelectorAll('.side a:not(.top)')]; if (!as.length) return;
      let cur = as[0];
      for (const a of as) { const el = root.querySelector(a.getAttribute('href')); if (el && el.getBoundingClientRect().top < (innerWidth <= 900 ? 190 : 170)) cur = a; }
      if (innerHeight + scrollY >= document.documentElement.scrollHeight - 4) cur = as[as.length - 1];
      as.forEach((a) => a.classList.toggle('on', a === cur));
    }
    function render() {
      root.classList.toggle('editor', !opts.readonly); root.classList.toggle('ed', EDIT);
      R('title').textContent = D.title || '라이브 가이드';
      R('meta').innerHTML = `<span class="chip hot">LIVE ${esc(D.date)}</span>${D.time ? `<span class="chip">${esc(D.time)}</span>` : ''}${D.updated ? `<span class="chip">업데이트 ${esc(D.updated)}</span>` : ''}`;
      const lb = R('live'); lb.href = D.live_url || '#'; lb.style.display = D.live_url ? '' : 'none';
      R('foot').textContent = `닥터바이 · ${D.title || '라이브 가이드'} · 해당 제품은 치료 목적의 의약품이 아닙니다.`;
      if (R('mode')) R('mode').textContent = EDIT ? '👀 미리보기' : '✏️ 편집하기';
      if (R('lives')) {
        const recent = lives.slice(0, 6); const inRecent = recent.some((l) => l.id === opts.currentId);
        const years = new Map(); [...lives].sort((a, b) => String(b.id).localeCompare(String(a.id))).forEach((l) => { const y = String(l.id).slice(0, 4); if (!years.has(y)) years.set(y, []); years.get(y).push(l); });
        R('lives').innerHTML = `<span class="lbl">회차</span>` + recent.map((l) => `<button class="lv ${l.id === opts.currentId ? 'on' : ''}" data-live="${esc(l.id)}">${esc(l.label)}</button>`).join('') +
          (lives.length > 6 ? `<select class="lv sel ${inRecent ? '' : 'on'}" data-r="livesel"><option value="">${inRecent ? `이전 회차 (${lives.length - 6}) ▾` : esc((lives.find((l) => l.id === opts.currentId) || {}).label || '')}</option>${[...years.entries()].sort((a, b) => b[0].localeCompare(a[0])).map(([y, arr]) => `<optgroup label="${y}년">${arr.map((l) => `<option value="${esc(l.id)}" ${l.id === opts.currentId ? 'selected' : ''}>${esc(l.label)}</option>`).join('')}</optgroup>`).join('')}</select>` : '') +
          (opts.onNew ? '<button class="lv add" data-act="newLive">＋ 새 회차</button>' : '');
      }
      const tabs = [{ key: 'overview', name: '라이브 개요' }, ...D.products.map((p) => ({ key: p.key, name: p.name, photo: p.photo, color: p.color })), { key: 'banner', name: '배너 · POP' }];
      if (!tabs.some((t) => t.key === CUR)) CUR = 'overview';
      R('tabs').innerHTML = tabs.map((t) => `<button class="tab ${t.photo === undefined ? 'text' : ''} ${t.key === CUR ? 'on' : ''}" data-k="${t.key}" style="${t.color ? `--c:${t.color}` : ''}">${t.photo !== undefined ? `<span class="no">${t.photo ? `<img src="${esc(IMG(t.photo))}" alt="">` : ''}</span>` : ''}${esc(t.name)}</button>`).join('');
      const p = D.products.find((x) => x.key === CUR);
      root.style.setProperty('--accent', p ? p.color : '#F0652F');
      let html;
      if (CUR === 'overview') html = EDIT ? overviewEditor() : overviewView();
      else if (CUR === 'banner') html = EDIT ? bannerPanelEditor() : bannerView();
      else { const i = D.products.indexOf(p); html = EDIT ? productEditor(p, i) : productView(p, i); }
      R('panels').innerHTML = `<div class="panel on" style="${p ? `--accent:${p.color};--c:${p.color}` : ''}">${html}</div>`;
      fitCols(); spy(); updateAuto();
    }
    function go(k) { CUR = k; render(); window.scrollTo({ top: 0 }); root.querySelector(`.tab[data-k="${k}"]`)?.scrollIntoView({ inline: 'center', block: 'nearest' }); }

    // ---------- data ops ----------
    function resolve(path) { const ks = path.split('.'); let o = D; for (let i = 0; i < ks.length - 1; i++) o = o[ks[i]]; return [o, ks[ks.length - 1]]; }
    function setDirty(v) { DIRTY = v; if (opts.onDirty) opts.onDirty(v); status(v ? '저장 안 된 수정이 있어요' : ''); if (R('save')) R('save').classList.toggle('warn', v); }
    function setVal(el) {
      const [o, k] = resolve(el.dataset.p); const t = el.dataset.t; let v = el.value;
      if (t === 'num') v = v === '' ? null : Number(v);
      else if (t === 'bool') v = !!el.checked;
      else if (t === 'lines') v = v.split('\n');
      else if (t === 'kw') v = v.split('\n').filter((x) => x.trim()).map((x) => { const [a, b] = x.split('|'); const n = (b || '').replace(/[^0-9]/g, ''); return [a.trim(), n ? Number(n) : null]; });
      o[k] = v; setDirty(true);
    }
    function updateCounts() {
      root.querySelectorAll('[data-cnt]').forEach((el) => {
        let v = ''; try { const [o, k] = resolve(el.dataset.cnt); v = String(o[k] || ''); } catch (e) { return; }
        const n = [...v.replace(/\*\*|==|\[[^\]]{1,12} 확인\]\s*/g, '')].length;
        el.textContent = `${n} / 20자`; el.classList.toggle('over', n > 20);
      });
    }
    function updateAuto() {
      updateCounts();
      root.querySelectorAll('[data-auto]').forEach((el) => {
        let x; try { const [o, k] = resolve(el.dataset.auto); x = o[k]; } catch (e) { return; }
        if (!x) return;
        const c = calcLive(x.regular); const r = rate(x);
        el.innerHTML = isAuto(x)
          ? (c == null ? '상시가를 넣으면 라이브 혜택가가 자동 계산돼요' : `자동 계산 → 라이브 혜택가 <b>${won(c)}</b> · 할인율 <b>${r != null ? Math.round(r) + '%' : '-'}</b>`)
          : `직접 입력한 값을 써요 (자동 계산이면 ${won(c)}) · 할인율 <b>${r != null ? Math.round(r) + '%' : '-'}</b> · 칸을 비우면 자동으로 돌아가요`;
        el.classList.toggle('manual', !isAuto(x));
      });
    }
    let fmtField = null;
    const PREFIX = /^(\s*(?:[•\-·:※]\s*|\/==\s*)?)(.*?)(\s*)$/;
    function applyFmt(kind) {
      const el = fmtField; hideFmt();
      if (!el || !root.contains(el)) return;
      const s = el.selectionStart, e = el.selectionEnd, v = el.value;
      if (s == null || s === e) return;
      const sel = v.slice(s, e);
      let w, ns = s, ne;
      const strip = (x) => x.replace(/\*\*|==/g, '');
      if (kind === 'clear') {
        let a = s, b = e;
        while (/^(\*\*|==)$/.test(v.slice(a - 2, a)) && v.slice(a - 2, a) === v.slice(b, b + 2)) { a -= 2; b += 2; }
        w = strip(v.slice(a, b)); ns = a; el.value = v.slice(0, a) + w + v.slice(b); ne = a + w.length;
      } else {
        const mk = kind;
        if (v.slice(s - 2, s) === mk && v.slice(e, e + 2) === mk) { el.value = v.slice(0, s - 2) + sel + v.slice(e + 2); ns = s - 2; ne = e - 2; }
        else if (sel.startsWith(mk) && sel.endsWith(mk) && sel.length > 4) { w = sel.slice(2, -2); el.value = v.slice(0, s) + w + v.slice(e); ne = s + w.length; }
        else {
          w = sel.split('\n').map((l) => { if (!l.trim()) return l; const m = l.match(PREFIX); const lt = l.match(/^<(.*)>(\s*)$/); if (lt) return `<${mk}${lt[1]}${mk}>${lt[2]}`; return m && m[2] ? `${m[1]}${mk}${m[2]}${mk}${m[3]}` : l; }).join('\n');
          el.value = v.slice(0, s) + w + v.slice(e); ne = s + w.length;
        }
      }
      el.focus(); el.setSelectionRange(ns, ne);
      el.dispatchEvent(new Event('input', { bubbles: true }));
      status(kind === 'clear' ? '서식을 지웠어요' : (kind === '**' ? '굵게 바꿨어요' : '형광펜을 칠했어요') + ' · 미리보기에서 확인해 보세요');
    }
    const isTextField = (el) => el && el.dataset && el.dataset.p && (el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && el.dataset.t === 'text'));
    function hideFmt() { R('fmt').classList.remove('on'); }
    function maybeShowFmt(el, x, y) {
      if (!EDIT || !isTextField(el) || el.selectionStart === el.selectionEnd) { hideFmt(); return; }
      fmtField = el; const f = R('fmt'); f.classList.add('on');
      const r = el.getBoundingClientRect(); const fw = f.offsetWidth || 230, fh = f.offsetHeight || 38;
      let left = x != null ? x - fw / 2 : r.right - fw; let top = y != null ? y - fh - 12 : r.top - fh - 6;
      if (top < 8) top = (y != null ? y : r.bottom) + 14;
      left = Math.max(8, Math.min(left, innerWidth - fw - 8));
      f.style.left = left + 'px'; f.style.top = top + 'px';
    }
    const TPL = {
      banner: () => ({ type: '상단배너', title: '', detail: '', note: '', images: [] }),
      price: () => ({ opt: '1개', list: null, regular: null, live: null, link: '' }),
      event: () => ({ kind: '구매 혜택', text: '', link: '' }),
      toprow: () => ({ label: '', text: '' }),
      tier: () => ({ min: 30000, pct: 5 }),
      pip: () => ({ product: '', text: '', sub: '', note: '', images: [] }),
      section: (lab) => ({ label: lab, lines: [''], keywords: [] }),
      product: () => ({ key: 'p' + Date.now().toString(36), name: '새 제품', sub: '', tag: '', color: '#6B7280', summary: '', photo: '', prices: [TPL.price(), Object.assign(TPL.price(), { opt: '3개 세트' })], sections: [{ label: '방송 핵심 포인트', lines: [''] }, { label: '소구점', lines: ['<위협소구>', ''] }, { label: '원료정보', lines: [''] }, { label: '제품정보', lines: [''] }, { label: '실제 리뷰글', lines: [''] }], banners: [] }),
    };
    function act(btn) {
      const a = btn.dataset.act, path = btn.dataset.p;
      if (a === 'newLive') return opts.onNew && opts.onNew();
      if (a === 'season') {
        if (!confirm(`이 회차 날짜(${D.date || ''}) 기준으로 각 제품의 <계절소구>를 그 계절 문구로 바꾸고, 다른 계절·다른 달 표현이 남은 곳에 [계절 확인] 표시를 붙일까요?\n(배너·가격·사진은 그대로, 저장 전까지는 새로고침으로 되돌릴 수 있어요)`)) return;
        status('계절 문구 맞추는 중...');
        Promise.resolve(opts.onSeason(D)).then((msg) => { setDirty(true); const y = scrollY; render(); window.scrollTo({ top: y }); status('계절 문구를 맞췄어요 · 주황 표시 확인 후 저장해 주세요'); alert(msg); })
          .catch((e) => status('⚠ 계절 문구를 맞추지 못했어요: ' + (e && e.message ? e.message : e)));
        return;
      }
      if (a === 'fillDraft') {
        const [o, k] = resolve(path); const p = o[k];
        const filled = (p.sections || []).some((s) => (s.lines || []).filter((l) => String(l).trim()).length > 1);
        if (filled && !confirm(`${p.name}에 이미 내용이 있어요. 상세페이지 학습 초안으로 항목 내용을 바꿀까요? (배너·가격·사진은 그대로, 저장 전까지는 되돌릴 수 있어요)`)) return;
        status('초안 불러오는 중...');
        Promise.resolve(opts.draftFor(p.name)).then((d) => {
          if (!d) { status('이 제품은 학습 초안이 없어요 (제품 선택 목록 이름과 같아야 해요)'); return; }
          p.sections = d.sections; if (!p.summary || filled) p.summary = d.summary;
          setDirty(true); const y = scrollY; render(); window.scrollTo({ top: y });
          status(`${p.name} 초안을 채웠어요 · 확인 후 저장해 주세요`);
        }).catch((e) => status('⚠ 초안을 불러오지 못했어요: ' + (e && e.message ? e.message : e)));
        return;
      }
      if (a === 'delLive') {
        const lb = (lives.find((l) => l.id === opts.currentId) || {}).label || opts.currentId;
        R('mdesc').textContent = `[${lb}] 회차 전체가 삭제돼요. 삭제한 내용은 기록으로 남아서 나중에 되살릴 수 있어요.`;
        R('modal').classList.add('on'); R('mno').focus();
        return;
      }
      if (a === 'push') { const [o, k] = resolve(path); const item = TPL[btn.dataset.tpl](btn.dataset.label); o[k].push(item); if (btn.dataset.tpl === 'product') CUR = item.key; }
      else if (a === 'clear') { const [o, k] = resolve(path); o[k] = ''; }
      else {
        const [arr, i0] = resolve(path); const i = Number(i0);
        if (a === 'del') { if (!confirm('삭제할까요?')) return; arr.splice(i, 1); }
        if (a === 'up' && i > 0) [arr[i - 1], arr[i]] = [arr[i], arr[i - 1]];
        if (a === 'down' && i < arr.length - 1) [arr[i + 1], arr[i]] = [arr[i], arr[i + 1]];
      }
      setDirty(true); const y = scrollY; render(); window.scrollTo({ top: y });
    }
    function shrinkDataURL(file, maxW) {
      return new Promise((res, rej) => {
        const fr = new FileReader();
        fr.onload = () => { const im = new Image(); im.onload = () => { const sc = Math.min(1, maxW / im.width); const c = document.createElement('canvas'); c.width = Math.round(im.width * sc); c.height = Math.round(im.height * sc); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); let out = c.toDataURL('image/webp', 0.85); if (!out.startsWith('data:image/webp')) out = c.toDataURL('image/jpeg', 0.85); res(out); }; im.onerror = rej; im.src = fr.result; };
        fr.onerror = rej; fr.readAsDataURL(file);
      });
    }
    async function upload(path, files, single) {
      const list = [...files].filter((f) => f.type.startsWith('image/') || (!single && f.type.startsWith('video/'))); if (!list.length) return;
      const big = list.find((f) => f.type.startsWith('video/') && f.size > 50 * 1024 * 1024); if (big) { status(`⚠ 영상은 50MB까지 올릴 수 있어요 (${big.name})`); return; }
      status(list.some((f) => f.type.startsWith('video/')) ? '영상 올리는 중... (크기에 따라 시간이 걸려요)' : '이미지 올리는 중...');
      try {
        const up = opts.upload || ((f, w) => shrinkDataURL(f, w));
        const imgs = []; for (const f of list) imgs.push(f.type.startsWith('video/') ? (opts.uploadVideo ? await opts.uploadVideo(f) : await new Promise((res) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.readAsDataURL(f); })) : await up(f, single ? 900 : 1200, shrinkDataURL));
        const [o, k] = resolve(path);
        if (single) o[k] = imgs[0]; else o[k].push(...imgs);
        setDirty(true); const y = scrollY; render(); window.scrollTo({ top: y });
      } catch (e) { status('⚠ 이미지를 올리지 못했어요: ' + (e && e.message ? e.message : e)); }
    }
    function status(t) { if (R('status')) R('status').textContent = t; }

    // ---------- events ----------
    root.addEventListener('click', (e) => {
      const fb = e.target.closest('[data-fmt]'); if (fb) { applyFmt(fb.dataset.fmt); return; }
      const z = e.target.closest('[data-r="zoom"]'); if (z) { z.classList.remove('on'); return; }
      const sa = e.target.closest('.side a'); if (sa) { e.preventDefault(); const el = root.querySelector(sa.getAttribute('href')); if (el) window.scrollTo({ top: el.getBoundingClientRect().top + scrollY - (innerWidth <= 900 ? 170 : 130), behavior: 'smooth' }); return; }
      const t = e.target.closest('[data-k],[data-go],[data-act],[data-live],.bc .imgs img,.pipimgs img');
      if (!t) return;
      if (t.dataset.live) { if (t.dataset.live !== opts.currentId) { if (DIRTY && !confirm('저장 안 된 수정이 있어요. 저장하지 않고 다른 회차로 갈까요?')) return; opts.onSwitch && opts.onSwitch(t.dataset.live); } return; }
      if (t.dataset.k) return go(t.dataset.k);
      if (t.dataset.go) return go(t.dataset.go);
      if (t.dataset.act) { e.preventDefault(); return act(t); }
      if (t.matches('.bc .imgs img,.pipimgs img') && !EDIT) { R('zoom').querySelector('img').src = t.src; R('zoom').classList.add('on'); }
    }, SIG);
    root.addEventListener('mouseup', (e) => { if (e.target.closest('[data-r="fmt"]')) return; const el = e.target; setTimeout(() => maybeShowFmt(el, e.clientX, e.clientY), 0); }, SIG);
    root.addEventListener('keyup', (e) => { const el = e.target; if (isTextField(el)) { if (e.shiftKey || e.key === 'Shift' || (e.ctrlKey && e.key === 'a')) maybeShowFmt(el); else hideFmt(); } }, SIG);
    root.addEventListener('mousedown', (e) => { if (e.target.closest('[data-r="fmt"]')) e.preventDefault(); else hideFmt(); }, SIG);
    addEventListener('scroll', hideFmt, { passive: true, signal: AC.signal });
    root.addEventListener('input', (e) => { const el = e.target; if (el.dataset.p && el.dataset.t) { setVal(el); updateAuto(); if (el.tagName === 'TEXTAREA') el.rows = Math.min(24, Math.max(2, el.value.split('\n').length + 1)); } }, SIG);
    root.addEventListener('change', (e) => { const el = e.target; if (el.dataset.up) upload(el.dataset.up, el.files, el.dataset.single === '1'); else if (el.tagName === 'SELECT' && el.dataset.p) setVal(el); else if (el.dataset.r === 'chk') root.classList.toggle('hide-chk', !el.checked);
      else if (el.dataset.r === 'pick' && el.value) {
        const slug = el.value; el.disabled = true; status('제품 불러오는 중...');
        Promise.resolve(opts.pickProduct(slug, D)).then((np) => {
          if (!np) { status('제품을 불러오지 못했어요'); el.disabled = false; return; }
          np.key = 'p' + Date.now().toString(36);
          D.products.push(np); setDirty(true); CUR = 'overview'; render();
          status(`${np.name} 추가했어요${np._from ? (/초안/.test(np._from) ? ` (${np._from})` : ` (${np._from} 회차 가이드 내용 불러옴)`) : ''} · 저장을 눌러야 반영돼요`); delete np._from;
        }).catch((e) => { status('⚠ 제품을 불러오지 못했어요: ' + (e && e.message ? e.message : e)); el.disabled = false; });
      }
      else if (el.dataset.r === 'livesel' && el.value && el.value !== opts.currentId) { if (DIRTY && !confirm('저장 안 된 수정이 있어요. 저장하지 않고 다른 회차로 갈까요?')) { el.value = ''; return; } opts.onSwitch && opts.onSwitch(el.value); } }, SIG);
    root.addEventListener('dragover', (e) => { const z = e.target.closest('[data-dropp]'); if (z && EDIT) { e.preventDefault(); z.classList.add('drop'); } }, SIG);
    root.addEventListener('dragleave', (e) => { const z = e.target.closest('[data-dropp]'); if (z) z.classList.remove('drop'); }, SIG);
    root.addEventListener('drop', (e) => { const z = e.target.closest('[data-dropp]'); if (z && EDIT) { e.preventDefault(); z.classList.remove('drop'); upload(z.dataset.dropp, e.dataTransfer.files, z.dataset.single === '1'); } }, SIG);
    addEventListener('scroll', spy, { passive: true, signal: AC.signal });
    let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(fitCols, 150); }, SIG);
    const closeModal = () => R('modal').classList.remove('on');
    R('mno').onclick = closeModal;
    R('modal').onclick = (e) => { if (e.target === R('modal')) closeModal(); };
    R('myes').onclick = () => { closeModal(); opts.onDelete && opts.onDelete(opts.currentId); };
    addEventListener('keydown', (e) => { if (e.key === 'Escape') closeModal(); }, SIG);
    if (R('mode')) R('mode').onclick = () => { hideFmt(); EDIT = !EDIT; render(); window.scrollTo({ top: 0 }); };
    if (R('save')) R('save').onclick = async () => { status('저장 중...'); try { await opts.onSave(D); setDirty(false); const y = scrollY; render(); window.scrollTo({ top: y }); status('저장했어요 ' + new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })); } catch (e) { status('⚠ 저장 실패: ' + (e && e.message ? e.message : e)); } };
    if (R('export')) R('export').onclick = async () => {
      const n = JSON.stringify(D).match(MKG) || [];
      if (DIRTY && !confirm('저장 안 된 수정도 파일에 들어가요. 계속할까요?')) return;
      if (n.length && !confirm(`아직 확인 표시가 ${n.length}곳 남아 있어요. 업체용 파일에서는 표시만 숨겨지고 문구는 그대로 보여요. 그래도 만들까요?`)) return;
      status('업체 전달용 파일 만드는 중...'); try { await opts.onExport(JSON.parse(JSON.stringify(D))); status('업체 전달용 파일을 받았어요'); } catch (e) { status('⚠ 파일을 만들지 못했어요: ' + (e && e.message ? e.message : e)); }
    };
    const start = (location.hash || '').slice(1);
    CUR = D.products.some((p) => p.key === start) || start === 'banner' ? start : 'overview';
    render();
    return { get data() { return D; }, render, isDirty: () => DIRTY, status };
  }

  G.LiveCore = { mount, normalize };
})(typeof window !== 'undefined' ? window : this);
