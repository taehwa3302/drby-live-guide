// 라이브 가이드 기존 데이터 올리기 (받는 사람 Aside REPL에서 실행)
// 준비: 새 사이트 배포 완료 + 관리자 이메일로 사이트에 로그인한 상태(같은 Aside 브라우저).
// 1) 아래 SITE, DIR 두 줄을 내 환경에 맞게 바꾼다.
// 2) Aside REPL은 한 번에 120초 제한이 있으므로, "이미지" 단계는 끝났다는 문구가 나올 때까지 같은 코드를 여러 번 실행한다(이미 올린 파일은 건너뜀).

await (async () => {
const SITE = 'https://내-새-사이트.vercel.app';            // 새로 배포한 라이브 가이드 주소
const DIR  = 'C:\\경로\\라이브가이드_인수인계\\data\\';    // 이 data 폴더 경로 (끝에 \\)

const impRows = JSON.parse(await fs.readFile(DIR + 'live_guides.json', 'utf8'));
const impFiles = [];
async function impWalk(d, pre) {
  for (const e of await fs.readdir(d, { withFileTypes: true })) {
    if (e.isDirectory()) await impWalk(path.join(d, e.name), pre ? pre + '/' + e.name : e.name);
    else impFiles.push(pre ? pre + '/' + e.name : e.name);
  }
}
await impWalk(DIR + 'storage', '');
console.log('회차', impRows.length, '이미지', impFiles.length);

const impTab = tabs.find(t => t.url().startsWith(SITE)) || await openTab(SITE + '/robots.txt');
await sleep(1500);

// 이미 올라간 파일 목록
const impHave = new Set(await impTab.evaluate(async () => {
  const load = new Function('u', 'return im' + 'port(u)');
  const s = await (await load('/js/common.js')).sb();
  const out = [];
  const walk = async (pre) => {
    let off = 0;
    while (true) {
      const { data, error } = await s.storage.from('live-guide').list(pre, { limit: 1000, offset: off });
      if (error) throw new Error(error.message + ' (로그인·승인 상태를 확인)');
      for (const it of data) { const p = pre ? pre + '/' + it.name : it.name; if (it.id === null) await walk(p); else out.push(p); }
      if (data.length < 1000) break; off += 1000;
    }
  };
  await walk('');
  return out;
}));

// 이미지 올리기 (20개씩)
const impTodo = impFiles.filter(p => !impHave.has(p));
const impT0 = Date.now();
let impN = 0;
const MIME = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif' };
while (impN < impTodo.length && Date.now() - impT0 < 90000) {
  const batch = [];
  for (const p of impTodo.slice(impN, impN + 20)) {
    batch.push({ p, b: (await fs.readFile(DIR + 'storage\\' + p.replace(/\//g, '\\'))).toString('base64'), t: MIME[p.split('.').pop().toLowerCase()] || 'image/jpeg' });
  }
  const err = await impTab.evaluate(async (items) => {
    const load = new Function('u', 'return im' + 'port(u)');
    const s = await (await load('/js/common.js')).sb();
    const bad = [];
    await Promise.all(items.map(async ({ p, b, t }) => {
      const bin = Uint8Array.from(atob(b), c => c.charCodeAt(0));
      const r = await s.storage.from('live-guide').upload(p, new Blob([bin], { type: t }), { contentType: t, upsert: true });
      if (r.error) bad.push(p + ': ' + r.error.message);
    }));
    return bad;
  }, batch);
  if (err.length) { console.log('실패', err); break; }
  impN += batch.length;
}
console.log('이미지', impHave.size + impN, '/', impFiles.length, impHave.size + impN >= impFiles.length ? '→ 이미지 끝' : '→ 같은 코드를 한 번 더 실행');

// 이미지가 다 올라갔으면 회차 데이터 올리기
if (impHave.size + impN >= impFiles.length) {
  const res = await impTab.evaluate(async (rows) => {
    const load = new Function('u', 'return im' + 'port(u)');
    const s = await (await load('/js/common.js')).sb();
    const { error } = await s.from('live_guides').upsert(rows.map(r => ({ id: r.id, label: r.label, data: r.data })));
    if (error) return error.message;
    const { count } = await s.from('live_guides').select('id', { count: 'exact', head: true });
    return '회차 ' + count + '개 저장됨';
  }, impRows);
  console.log(res);
}
})();
