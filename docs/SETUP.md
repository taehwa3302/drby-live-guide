# 라이브 가이드 사이트 새로 세우기 (Aside 에이전트용 순서)

받는 사람의 Aside에게 "이 폴더의 SETUP_에이전트용.md대로 라이브 가이드 사이트를 세워 줘"라고 하면 된다.
에이전트는 아래 순서대로 진행한다. **로그인·결제·비밀번호·키 입력은 사람이 직접** 하고, 에이전트는 값을 읽거나 적지 않는다.

## 준비물 (사람)
- GitHub, Vercel, Supabase 계정 각 1개. 무료 플랜이면 충분하다. 가능하면 회사 메일로 만든다.
- 이 인수인계 폴더 전체를 PC에 복사해 둔다.
- 회사 NAS 콘텐츠 드라이브(`Z:\`)가 연결돼 있어야 한다(배너 원본).

## 1. 스킬 넣기
- 이 저장소의 `docs/aside-skill` 폴더(이름을 drby-live-guide로)와 인수인계 zip의 `skills\drby-products` 폴더를 내 Aside 계정 스킬 폴더(`%USERPROFILE%\.aside\u\0\skills\user\`)에 복사한다.
- `drby-live-guide\SKILL.md` 1번 표의 빈칸(사이트 주소·저장소·작업 폴더·Supabase 프로젝트)은 아래 단계가 끝난 뒤 채운다.

## 2. Supabase 프로젝트 만들기
1. 사람이 supabase.com에서 새 프로젝트를 만든다(리전 Seoul 권장).
2. SQL Editor에서 아래 순서대로 실행한다.
   - `supabase/00_login.sql`: **실행 전에 `ADMIN_EMAIL@anbio.kr` 두 곳을 관리자(받는 사람) 이메일로 바꾼다.**
   - `supabase/live_guides.sql`: 회차 표, 이전 버전 보관, 비공개 이미지 버킷 `live-guide`. 첫 줄 주석에 적힌 "image_requests.sql 먼저"는 01에 포함돼 있어서 무시한다.
   - `supabase/live_guides_delete.sql`: 삭제 전 자동 보관.
3. Authentication 설정
   - Email 로그인을 켠다(기본값).
   - Emails > **Confirm signup**과 **Magic Link** 두 템플릿 본문에 인증번호 `{{ .Token }}`이 보이게 한다. 처음 쓰는 사람은 Confirm signup 메일, 비밀번호를 다시 만드는 사람은 Magic Link 메일을 받는다. 사이트의 "비밀번호 만들기"가 메일의 숫자 인증번호를 입력하는 방식이다.
   - (권장) Hooks > Before User Created에 `hook_dashboard_before_user_created`를 연결한다. 승인 안 된 이메일은 계정이 만들어지지 않는다.
   - 기본 메일 발송은 시간당 몇 통으로 제한된다. 팀이 소수면 그대로 써도 된다.
4. Project Settings > API에서 **Project URL**과 **anon(public) 키**를 확인한다. 이 값은 사람이 직접 Vercel에 넣는다. service_role 키는 어디에도 쓰지 않는다.

## 3. 코드 올리기 (GitHub)
1. 이 저장소를 Fork 하거나 내려받아(clone) 내 작업 폴더에 둔다.
2. 사람이 GitHub에 **비공개(Private)** 저장소를 만든다.
3. `git init` → 커밋 → 그 저장소로 push한다.
4. `hooks/pre-commit`을 `.git/hooks/`에 복사한다. 키가 커밋되는 것을 막아 준다.

## 4. 배포 (Vercel)
1. 사람이 Vercel에서 위 GitHub 저장소를 Import한다. 빌드 설정은 그대로 두면 된다(`vercel.json`이 `public` 폴더를 씀).
2. Environment Variables에 사람이 직접 두 개를 넣는다.
   - `SUPABASE_URL`
   - `SUPABASE_ANON_KEY`
3. 배포 후 `https://<주소>/api/config`가 `{"url":…}`로 응답하면 연결된 것이다. `config_missing`이면 환경변수를 다시 확인한다.

## 5. 첫 로그인
1. 관리자 이메일은 01 SQL에서 이미 승인돼 있다.
2. 사이트 로그인 화면에서 "비밀번호 만들기"를 누르고, 메일로 온 인증번호와 숫자 6자리 비밀번호를 입력한다.
3. 다른 팀원은 "열람 신청"을 하게 한다. 관리자가 Supabase Table Editor > `dashboard_members`에서 status를 `approved`로 바꾸면 승인된다.

## 6. 기존 데이터 옮기기
- `data\live_guides.json`: 지금까지의 회차 27개 + 제품 초안 숨김 행.
- `data\storage\`: 이미지 887장(약 40MB).
- 사이트에 관리자로 로그인한 Aside 브라우저에서, `tools/import_in_aside.js`(DIR은 인수인계 zip의 data 폴더) 맨 위 `SITE`, `DIR` 두 줄을 고치고 REPL에서 실행한다.
  - 120초 제한이 있으니 "이미지 끝"이 나올 때까지 여러 번 실행한다. 이미 올린 것은 건너뛴다.
  - 마지막에 "회차 N개 저장됨"이 나오면 끝이다.
- 확인: 사이트에서 최근 회차(예: `?live=20261206`)를 열어 사진·배너가 보이는지 본다.

## 7. 제품 초안 갱신 (필요할 때)
- `python tools/build_drafts.py`를 실행한다. 스킬 위치가 기본 경로와 다르면 환경변수 `DRBY_PRODUCTS_DIR`로 지정한다.
- 결과 `tools/out/drafts.json` 내용을 `live_guides` 표 `00000000-drafts` 행의 `data`로 저장한다. 사이트 탭에서 `s.from('live_guides').upsert({id:'00000000-drafts', label:'제품 초안', data:…})`.

## 알려진 제한
- 이미지 버킷은 사진(jpg·png·webp·gif)만 받는다. 영상은 캡처 이미지로 넣고, 메모에 NAS 원본 경로를 적는다. 영상 표시 코드는 들어 있어서, 나중에 버킷 허용 형식에 `video/mp4` 등을 추가하면 영상도 쓸 수 있다.
- 지난 회차 이전 버전(`live_guide_versions`)은 옮기지 않았다. 새 사이트에서는 저장할 때부터 다시 쌓인다.

