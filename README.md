# 닥터바이 라이브 가이드 (전용 사이트)

라이브 업체(원아워)에 전달하는 회차별 라이브 가이드를 보고, 고치고, 업체 전달용 파일로 내려받는 사이트.

- 로그인: 광고 대시보드와 같은 Supabase 프로젝트(drbuy-dashboard)의 승인제 계정(이메일 + 숫자 6자리 비밀번호). 승인은 대시보드 관리자 화면에서.
- 데이터: `live_guides` 표(회차별 JSON) + 비공개 Storage 버킷 `live-guide`(이미지). 저장할 때마다 `live_guide_versions`에 이전 내용 보관. 설정 SQL은 `supabase/live_guides.sql`.
- 화면: `public/js/live-core.js`(화면 그리기, 업체 전달용 파일에도 그대로 들어감), `public/js/live-guide.js`(Supabase 읽기/저장/이미지/내보내기), `public/css/live-guide.css`.
- 환경변수(Vercel): `SUPABASE_URL`, `SUPABASE_ANON_KEY` (공개용 anon 키만. service_role 키는 넣지 않는다).

- 제품 초안: `tools/build_drafts.py`가 drby-products 스킬 문서로 제품별 초안을 만들어 `tools/out/drafts.json`에 저장 → live_guides 표의 `00000000-drafts` 행에 올림(회차 목록에는 안 보임). 스킬을 다시 학습하면 다시 실행해서 올린다.

