"""drby-products 스킬 제품 문서 → 라이브 가이드 제품 초안(drafts.json)
제품 선택 목록에서 지난 방송 이력이 없는 제품을 고르면 이 초안이 채워진다.
사용: python tools/build_drafts.py  (출력: tools/out/drafts.json → Supabase 비공개 버킷 live-guide/drafts/products.json 에 업로드)
스킬 문서를 갱신하면 다시 실행해서 올린다."""
from pathlib import Path
import json, re

SKILL = Path(r'C:\Users\anbio\.aside\u\0\skills\user\drby-products\products')
CATALOG = Path(__file__).resolve().parent.parent / 'public' / 'data' / 'products.json'
OUT = Path(__file__).resolve().parent / 'out' / 'drafts.json'
MARK = '[초안 확인] '


def clean(s):
    s = re.sub(r'`[^`]*`', '', s)                       # 파일명 참조 제거
    s = s.replace('**', '')
    s = re.sub(r'\s*\(근거:.*$', '', s)
    s = re.sub(r',\s*\)', ')', s)
    s = re.sub(r'\(\s*\)', '', s)
    s = re.sub(r'→\s*$', '', s)
    s = re.sub(r'\s{2,}', ' ', s).strip(' ,')
    return s


def sections(md):
    out, cur = {}, None
    for line in md.split('\n'):
        m = re.match(r'^##\s+(.+?)\s*$', line)
        if m:
            cur = re.sub(r'\s*\(.*?\)\s*$', '', m.group(1)).strip()
            out.setdefault(cur, [])
            continue
        if cur:
            out[cur].append(line)
    return out


def bullets(lines, prefix='-', limit=None):
    res = []
    for l in lines:
        t = l.strip()
        if not t:
            continue
        t = re.sub(r'^(\d+\.|[-*])\s*', '', t)
        sub = l.startswith('  ')
        t = clean(t)
        if not t:
            continue
        res.append(('· ' if sub else prefix + ' ') + t)
        if limit and len(res) >= limit:
            break
    return res


def key_points(lines):
    res = []
    for l in lines:
        m = re.match(r'^\s*\d+\.\s*\*\*(.+?)\*\*\s*:?\s*(.*)$', l)
        if m:
            res.append('• ' + clean(m.group(1)))
            rest = clean(m.group(2))
            if rest:
                res.append('- ' + rest)
    return res


def quotes(lines, limit=6):
    q = []
    for l in lines:
        for m in re.findall(r'"([^"]{8,120})"', l):
            if not re.search(r'췌장염|암 |암이|병이|나았|완치|치료|수치|정상화|개선|없어졌|사라졌', m):
                q.append(m.strip())
    seen, res = set(), []
    for x in q:
        if x not in seen:
            seen.add(x); res.append(x)
    return res[:limit]


def build(slug, name):
    f = SKILL / f'{slug}.md'
    if not f.exists():
        return None
    md = f.read_text(encoding='utf-8')
    S = sections(md)
    one = re.search(r'^>\s*한 줄 정의:\s*(.+)$', md, re.M)
    tags = re.search(r'판매자 태그[^:]*:\s*(.+)$', md, re.M)
    get = lambda *ks: next((S[k] for k in ks if k in S), [])
    secs = []
    kp = key_points(get('핵심 소구점'))
    change = bullets(get('변경 이력'), limit=6)
    secs.append({'label': '방송 핵심 포인트', 'lines': [MARK + '• 상세페이지 학습 내용으로 만든 자동 초안 · 방송 전 직접 확인하고 다듬어 주세요'] + kp})
    copy = bullets(get('상세페이지 주요 카피'), '·', limit=10)
    angles = []
    for l in get('광고 앵글 제안'):
        m = re.match(r'^\s*-\s*앵글\s*\d+\s*:\s*(.+)$', l)
        if m:
            parts = [clean(x) for x in m.group(1).split('/')]
            angles.append(f'<{parts[0]}>')
            angles += ['· ' + p for p in parts[1:2] if p]
    if not copy:
        copy = bullets(get('완성 상세페이지', '상세페이지 시나리오 흐름'), '·', limit=12)
    secs.append({'label': '소구점', 'lines': (['<상세페이지 핵심 카피>'] + copy if copy else []) + angles})
    secs.append({'label': '원료정보', 'lines': bullets(get('차별점과 근거'), limit=14) + bullets(get('성분', '성분·규격'), limit=10)})
    info = (['• 최신 변경 (스토어 재학습)'] + change if change else []) + bullets(get('급여 방법·형태·기호성', '가격·구성'), limit=8) + bullets(get('버전·히스토리'), limit=5)
    secs.append({'label': '제품정보', 'lines': info})
    secs.append({'label': '추천 대상', 'lines': bullets(get('추천 대상'), limit=10)})
    rv = quotes(get('고객 반응 표현'))
    secs.append({'label': '실제 리뷰글', 'lines': rv + (['※ 실제 후기 일부 발췌 · 스토어 밖 사용은 작성자 동의 확인'] if rv else [])})
    if tags:
        kw = [[clean(t), None] for t in tags.group(1).split(',') if clean(t)][:16]
        secs.append({'label': '키워드', 'lines': ['※ 판매자 검색 태그 (검색 수는 키워드 도구로 확인)'], 'keywords': kw})
    caution = bullets(get('광고 표현 주의', '광고·문구 주의', '외부 명칭'), limit=10)
    cross = bullets(get('병행 급여·크로스셀'), limit=4)
    secs.append({'label': '추가 소구점', 'lines': (['<병행 급여>'] + cross if cross else []) + (['<방송 시 주의>'] + caution if caution else [])})
    secs = [s for s in secs if any(str(x).strip() for x in s['lines']) or s.get('keywords')]
    return {'summary': MARK + clean(one.group(1)) if one else MARK + name, 'sections': secs, 'source': f'{slug}.md'}


def main():
    cat = json.loads(CATALOG.read_text(encoding='utf-8'))['items']
    out, miss = {}, []
    for c in cat:
        d = build(c['slug'], c['name'])
        if d:
            out[c['slug']] = d
        else:
            miss.append(c['slug'])
    OUT.parent.mkdir(exist_ok=True)
    OUT.write_text(json.dumps({'built': __import__('datetime').date.today().isoformat(), 'items': out}, ensure_ascii=False), encoding='utf-8')
    print('drafts', len(out), 'missing', miss, 'KB', round(OUT.stat().st_size / 1024))


if __name__ == '__main__':
    main()
