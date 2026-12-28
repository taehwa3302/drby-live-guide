"""drby-products 스킬 제품 문서 → 라이브 가이드 제품 초안(drafts.json)
제품 선택 목록에서 지난 방송 이력이 없는 제품을 고르면 이 초안이 채워진다.
사용: python tools/build_drafts.py  (출력: tools/out/drafts.json → live_guides 표의 숨김 행 id=00000000-drafts 의 data 로 올린다)
스킬 문서를 갱신하면 다시 실행해서 올린다."""
from pathlib import Path
import json, re

import os
# drby-products 스킬의 products 폴더. 다른 위치면 환경변수 DRBY_PRODUCTS_DIR 로 지정
SKILL = Path(os.environ.get('DRBY_PRODUCTS_DIR') or (Path.home() / '.aside' / 'u' / '0' / 'skills' / 'user' / 'drby-products' / 'products'))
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



# 계절소구: 기능 카테고리별 계절 문구 (봄 3~5 / 여름 6~8 / 가을 9~10 / 겨울 11~2). 사이트가 회차 날짜로 골라 넣는다.
SEASON = {
  '기관지': {'spring': ['미세먼지·황사, 꽃가루가 많은 봄 → 산책 후 기관지 관리가 필요한 시기', '큰 일교차로 켁켁거림·기침 소리가 신경 쓰이는 환절기'],
            'summer': ['낮엔 더위, 실내는 에어컨 바람 → 실내외 온도 차가 커지는 시기', '에어컨으로 건조해진 실내 공기, 기관지 관리 챙기기'],
            'fall': ['아침·저녁 쌀쌀해지는 큰 일교차 → 기관지가 예민해지기 쉬운 환절기', '건조한 가을 공기, 산책 후 기관지 관리'],
            'winter': ['찬 바깥 공기와 따뜻한 실내, 큰 온도 차 → 기관지 관리가 필요한 시기', '난방으로 건조해진 실내 공기, 창문 닫는 시간이 늘어나는 겨울']},
  '관절': {'spring': ['날이 풀리며 산책·나들이가 늘어나는 봄 → 관절 부담도 함께 증가', '겨우내 줄었던 활동량이 갑자기 늘어나는 시기'],
          'summer': ['더위로 산책이 줄면 근육량이 떨어져 관절 부담이 커지는 시기', '미끄러운 실내 바닥에서 보내는 시간이 늘어나는 여름'],
          'fall': ['선선한 날씨, 산책·나들이로 활동량이 늘어나는 가을 → 관절 부담 증가', '쌀쌀한 아침·저녁 산책, 몸이 덜 풀린 상태의 점프 주의'],
          'winter': ['추위로 산책이 줄어 근육량이 떨어지기 쉬운 겨울 → 관절 부담 증가', '몸이 굳기 쉬운 찬 날씨, 실내 미끄럼·점프 주의']},
  '눈': {'spring': ['미세먼지·황사, 꽃가루로 눈 자극이 늘어나는 봄', '산책이 늘며 눈물·눈곱이 신경 쓰이는 시기'],
        'summer': ['강한 자외선과 에어컨 바람 → 눈 건조·눈물 자극이 늘기 쉬운 여름', '물놀이·습한 날씨로 눈 주변이 축축해지기 쉬운 시기'],
        'fall': ['건조한 가을바람, 낙엽·먼지 등 산책 중 외부 자극 증가', '일교차로 눈물·눈곱이 늘어나는 환절기'],
        'winter': ['건조한 찬바람과 난방기 바람 → 눈 건조·눈물 자극이 늘기 쉬운 겨울', '실내 생활이 길어지며 눈 주변 관리가 필요한 시기']},
  '피부': {'spring': ['환절기 털갈이로 빠지는 털·푸석한 모질 고민이 늘어나는 봄', '꽃가루·먼지가 많아 피부 자극이 신경 쓰이는 시기'],
          'summer': ['덥고 습한 날씨 → 긁고 핥는 행동이 늘기 쉬운 여름', '물놀이·잦은 목욕으로 피부가 건조해지기 쉬운 시기'],
          'fall': ['건조해지는 가을, 각질·비듬·가려움이 늘기 쉬운 환절기', '털갈이 시즌, 푸석한 모질 관리'],
          'winter': ['난방으로 건조한 실내 → 피부 수분이 부족해지고 각질·가려움이 늘기 쉬운 겨울', '정전기·건조한 털, 모질 영양 관리가 필요한 시기']},
  '장': {'spring': ['산책·외출이 늘며 풀·흙 등 이물질을 먹기 쉬운 봄', '환절기 생활 리듬 변화로 장 컨디션이 흐트러지기 쉬운 시기'],
        'summer': ['더위로 식욕이 떨어지고 물을 많이 마시는 여름 → 장 컨디션 관리', '음식이 상하기 쉬운 날씨, 배변 상태가 신경 쓰이는 시기'],
        'fall': ['환절기 일교차로 장 컨디션과 배변 상태가 흔들리기 쉬운 시기', '식욕이 늘어나는 가을, 소화·배변 관리'],
        'winter': ['활동량이 줄고 물을 덜 마시는 겨울 → 장 컨디션·배변 관리가 필요한 시기', '연말 간식이 늘어나는 시기, 소화 부담 관리']},
  '구강': {'spring': ['산책이 늘며 간식 보상이 많아지는 봄 → 치태 관리', '환절기 입냄새가 신경 쓰이는 시기'],
          'summer': ['물을 많이 마시고 간식이 늘어나는 여름 → 입냄새·치태 관리', '더위로 양치를 거부하기 쉬운 시기, 씹는 관리로 보완'],
          'fall': ['식욕이 늘어나는 가을, 치태가 쌓이기 쉬운 시기', '환절기 입냄새 관리'],
          'winter': ['물 마시는 양이 줄어 입안이 건조해지기 쉬운 겨울 → 입냄새·치태 관리', '연말 간식이 늘어나는 시기, 구강 관리 챙기기']},
  '심장': {'spring': ['큰 일교차로 심장에 부담이 가기 쉬운 환절기', '산책·활동량이 갑자기 늘어나는 봄'],
          'summer': ['더위로 헥헥거림이 늘어나는 여름 → 심장 관리가 필요한 시기', '실내외 온도 차가 큰 에어컨 계절'],
          'fall': ['아침·저녁 쌀쌀해지는 일교차, 심장 관리가 필요한 환절기', '활동량이 늘어나는 가을 산책'],
          'winter': ['추운 날씨와 따뜻한 실내의 큰 온도 차 → 심장 관리가 필요한 겨울', '활동량이 줄어 체중이 늘기 쉬운 시기']},
  '간': {'spring': ['환절기 컨디션 변화로 기력이 떨어지기 쉬운 시기', '산책·외출이 늘며 외부 자극이 많아지는 봄'],
        'summer': ['더위로 식욕·기력이 떨어지기 쉬운 여름', '물 섭취 변화가 큰 시기, 몸속 관리 챙기기'],
        'fall': ['환절기 컨디션 관리가 필요한 가을', '식욕이 늘어나는 시기, 몸속 건강 관리'],
        'winter': ['물을 덜 마시고 활동량이 줄어드는 겨울 → 몸속 관리가 필요한 시기', '연말 간식이 늘어나는 시기의 컨디션 관리']},
  '기력': {'spring': ['환절기 일교차로 기력이 떨어지기 쉬운 봄', '활동량이 늘어나는 시기의 영양 관리'],
          'summer': ['더위로 입맛과 기력이 떨어지기 쉬운 여름', '수분·영양 보충이 필요한 시기'],
          'fall': ['환절기 기력 관리가 필요한 가을', '겨울을 앞두고 영양을 챙기는 시기'],
          'winter': ['추위로 활동량이 줄고 기력이 떨어지기 쉬운 겨울', '체온·기력 유지를 위한 영양 관리']},
  '기본': {'spring': ['생활 리듬이 바뀌는 환절기 컨디션 관리', '산책·외출이 늘어나는 봄'],
          'summer': ['더위로 컨디션이 떨어지기 쉬운 여름', '실내 생활이 길어지는 에어컨 계절'],
          'fall': ['일교차가 큰 환절기 컨디션 관리', '활동량이 늘어나는 가을'],
          'winter': ['추위로 활동량이 줄고 실내 생활이 길어지는 겨울', '건조한 난방 환경의 컨디션 관리']},
}
CAT_MAP = [('기관지|면역', '기관지'), ('관절', '관절'), ('눈', '눈'), ('피부|오메가', '피부'), ('장 건강|소화|헤어볼|유산균', '장'), ('구강|치아', '구강'), ('심장', '심장'), ('간|신장|요로', '간'), ('근력|보양|식사|사료|체중', '기력')]


def season_group(cat):
    for pat, g in CAT_MAP:
        if re.search(pat, cat or ''):
            return g
    return '기본'


TRUST = r'리뷰|1위|판매|재구매|평점|수상|최다|수의사|아마존|해외|보호자가 먼저|인기'
SAFE = r'부담|저열량|저나트륨|무첨가|휴지기|안전|매일|정량|FREE'
TASTE = r'기호성|잘 먹|간식|제형|맛|짜 먹|뿌려|말랑|바삭|씹|급여 편|편하게'
THREAT = r'없다|없어|적다|늦|부족|어려|고민|반복|위험|라면|면\?|때$|이미|쌓|약해|떨어|줄어|나이'
INGR = r'원료|성분|특허|독점|함량|mg|추출|효소|유산균|업그레이드|\d\.0|기술|연구|임상|균|콜라겐|비타민|소재'


def appeal_groups(kp_lines, diff_lines, copy_lines):
    items, cur = [], None
    for l in kp_lines:
        m = re.match(r'^\s*\d+\.\s*\*\*(.+?)\*\*\s*:?\s*(.*)$', l)
        if m:
            items.append((clean(m.group(1)), clean(m.group(2))))
    G = {'위협소구': [], '원료소구': [], '기능 소구': [], '제형·기호성 소구': [], '안전·급여 소구': [], '신뢰 소구': []}
    for title, rest in items:
        txt = f'· {title}' + (f' : {rest}' if rest else '')
        if len(txt) > 140:
            txt = txt[:138].rstrip() + '…'
        if re.search(TRUST, title):
            G['신뢰 소구'].append(txt)
        elif re.search(SAFE, title):
            G['안전·급여 소구'].append(txt)
        elif re.search(TASTE, title):
            G['제형·기호성 소구'].append(txt)
        elif re.search(THREAT, title):
            G['위협소구'].append(txt)
        elif re.search(INGR, title + rest):
            G['원료소구'].append(txt)
        else:
            G['기능 소구'].append(txt)
    if not G['원료소구']:
        G['원료소구'] = ['· ' + x[2:] for x in bullets(diff_lines, limit=2)]
    if not G['위협소구']:
        prob = [c for c in copy_lines if re.search(r'\?|고민|힘들|어려|때', c)][:2]
        G['위협소구'] = ['· ' + re.sub(r'^·\s*', '', c) for c in prob]
    out = []
    order = [('위협소구', G['위협소구']), ('계절소구', ['@@SEASON@@']), ('원료소구', G['원료소구']), ('기능 소구', G['기능 소구']), ('제형·기호성 소구', G['제형·기호성 소구']), ('안전·급여 소구', G['안전·급여 소구']), ('신뢰 소구', G['신뢰 소구'])]
    for name, lines in order:
        if lines:
            out += [f'<{name}>'] + lines
    return out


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
    if not copy:
        copy = bullets(get('완성 상세페이지', '상세페이지 시나리오 흐름'), '·', limit=12)
    cat = re.search(r'기능 카테고리:\s*([^·\n]+)', md)
    appeal = appeal_groups(get('핵심 소구점'), get('차별점과 근거'), copy)
    secs.append({'label': '소구점', 'lines': appeal + (['<상세페이지 카피 참고>'] + copy[:6] if copy else [])})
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
    g = season_group(cat.group(1) if cat else '')
    return {'summary': MARK + clean(one.group(1)) if one else MARK + name, 'sections': secs, 'seasons': SEASON[g], 'season_group': g, 'source': f'{slug}.md'}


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
