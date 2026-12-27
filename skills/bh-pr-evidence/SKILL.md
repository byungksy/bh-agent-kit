---
name: bh-pr-evidence
description: |
  결함 수정·동작 변경 PR 본문에 넣을 수정 전·후 근거 이미지를 실측으로 만든다.
  같은 장면을 PR 타겟 커밋(전)과 PR 커밋(후)에서 격리 브라우저로 재고, 문제 구간·결과를 덧그려 한 장으로 합친 뒤 PR 레포의 Bitbucket Downloads에 올린다.
  "전후 캡처", "수정 전 후 이미지", "증상 이미지", "PR 근거 이미지", "before after 캡처" 요청 시,
  또는 output-writing §4(증상·원인 근거)에서 화면·로그 동작 변경 PR을 쓸 때 실행.

  Do NOT use for: 스크린샷 한 장만 필요한 경우, 사용자 브라우저 조작(격리 브라우저 원칙 위반), PR 본문 문장 작성 자체(output-writing)
---

# bh-pr-evidence — PR 수정 전·후 근거 이미지

PR 리뷰어가 "무엇이 문제였고 무엇이 바뀌었나"를 한 장으로 보게 한다. 숫자 없는 이미지는 만들지 않는다.

## 원칙

| 항목 | 기준 |
|------|------|
| 같은 장면 | 전·후 모두 같은 fixture·화면 폭·입력(끌기·자동 롤링)·시점 |
| 비교 기준(전) | PR의 **타겟 브랜치 head** (스택 PR이면 바로 아래 PR). 원인이 더 아래 PR에 있어도 이 PR만의 차이를 보여 준다 |
| 측정 먼저 | 스크립트로 수치를 먼저 잰다 → 이미지는 그 수치를 보여 주는 용도. 라벨 숫자는 측정 JSON에서 생성 (손으로 쓰지 않음) |
| 정직한 캡처 | 장면을 멈추거나 모듈을 바꿨으면 본문에 그대로 적는다 ("전환 290ms 시점에 멈춰 찍음", "실제 전송 없음") |
| 격리 | 격리 Chromium만. 비GET·로그·광고·추적(DMP 포함)·외부 이동 차단 → `GOTCHAS.md` |
| 호스팅 | **PR과 같은 레포의 Bitbucket Downloads**. 사설 IP로 해석되는 사내 호스트(파일 보드·위키)는 리뷰어 화면에서 "새 창에서는 열리는데 PR 화면 안에서는 안 뜨는" 증상이 났다 (원인은 Chrome Local Network Access 권한으로 추정). 다른 레포 Downloads에 올리면 그 레포 읽기 권한이 없는 리뷰어에게 안 보인다 |

## 절차

1. **증상 수치 재현**: 측정 스크립트로 문제 값을 숫자로 얻는다 (예: 빈칸 811px, 노출 5건). 재현이 안 되면 이미지 작업을 멈추고 보고한다.
2. **전·후 커밋 고정**: 작업 워크트리가 clean인지 확인 → `git checkout --detach {전 커밋}`. dist를 소비하는 공용 패키지는 그 커밋으로 다시 빌드한다. 개발 서버는 커밋마다 다시 띄운다.
3. **장면 고정**
   - 끄는 중: 터치를 화면 끝까지 옮긴 뒤 **손을 떼기 전**에 찍는다
   - 짧은 전환(수백 ms): Web Animations API로 `pause()` 후 `currentTime`을 같은 값으로 맞춘다. 그동안 `setTimeout` 콜백을 미뤄 앱이 전환을 끝내지 못하게 한다. 끝 시점(duration)까지 가면 애니메이션이 사라지므로 직전까지만
   - 로그 동작: 앱이 운영 CDN에서 받는 로그 SDK는 레포 빌드로 `route.fulfill`, 전송 모듈은 기록용 가짜로 바꿔 "보내려 한 로그"를 요소별로 기록
4. **덧그림 범례** (고정)
   - 빨간 점선 + 수치 라벨 = 문제 구간 (빈칸 811px)
   - 초록 실선 = 정상·보냄 / 회색 점선 = 안 보냄·제외
   - 위 띠: `수정 전 (타겟 커밋) · 조건 → 결과` (분홍) / `수정 후 (PR 커밋) · 같은 조건 → 결과` (연두)
5. **합성**: 전(위)·후(아래) 한 장. PIL + 한글 폰트(macOS `AppleSDGothicNeo.ttc`). 좁은 조각(옆 배너 등)의 라벨은 양옆 여백에 둔다.
6. **업로드·검증**: `bitbucket-api.sh upload-download {workspace} {PR 레포} {파일} [{파일명}]`으로 **PR과 같은 레포**의 Downloads에 올린다. 파일명은 `{티켓}_{장면}_w{폭}.png`처럼 고유하게 짓는다 (같은 이름은 덮어쓴다). 비공개 레포 파일은 비로그인 요청에 401이므로, 확인은 목록 API(`GET /repositories/{workspace}/{repo}/downloads`)에서 이름·크기가 로컬 파일과 같은지로 한다.
7. **본문 반영**: output-writing §4 순서(원인 → 증상 → 해결) 바로 뒤에 이미지 + 측정 방법·한계 1~2줄. 반영 전 PR OPEN·본문 미변경 확인과 백업, 반영 후 다시 받아 본문 일치와 렌더(img·표·코드 블록)를 확인한다.
8. **복구**: 워크트리를 원래 브랜치로 돌리고, 공용 패키지를 원래 커밋 기준으로 다시 빌드, 개발 서버·잔여 프로세스를 정리한다.

## 예시 (캐러셀 배너 스택 PR 2건, 2026-11-26)

| 이미지 | 무엇을 보여 주나 |
|--------|-----------------|
| [배너 2개 자동 롤링](https://dev-fe.11stcorp.com/feboard/files/bhkim/MPSR-177077_pr-e_gap_2banners_autoplay_w1366.png) | 레이아웃 수정 PR: 전환 290ms에 멈춰 찍음, 오른쪽 295px 빔 → 빈칸 없음 |
| [배너 3개 끄는 중](https://dev-fe.11stcorp.com/feboard/files/bhkim/MPSR-177077_pr-e_gap_3banners_drag_w1366.png) | 레이아웃 수정 PR: 손을 떼기 전, 왼쪽 811px 빔 → 빈칸 없음 |
| [진입 직후 노출](https://dev-fe.11stcorp.com/feboard/files/bhkim/MPSR-177077_pr-f_imp_entry_w390.png) | 노출 로그 기준 변경 PR: 배너별 보이는 너비·노출 보냄 여부, #1·#2(8%) → #1 |
| [빠르게 5번 넘긴 뒤](https://dev-fe.11stcorp.com/feboard/files/bhkim/MPSR-177077_pr-f_imp_swipe_w390.png) | 노출 로그 기준 변경 PR: 넘기는 동안 보낸 노출 5건 → 1건 |

이미지는 PR 레포 Downloads에 둔다 (화면에 광고 소재가 찍혀 있어 저장소에 PNG를 커밋하지 않음 — Downloads는 git 히스토리에 남지 않고 레포 읽기 권한을 따른다). 위 예시 링크는 Downloads로 바꾸기 전 사내 호스팅에 올린 것이다.

예시 스크립트: `references/examples/` — 마크업 선택자·URL·fixture 경로는 환경 변수와 상단 상수로 바꿔 쓴다.

| 파일 | 용도 |
|------|------|
| `gap-shots.mjs` | 끄는 중 / 전환 시점 고정 캡처 + 빈칸 측정·덧그림 |
| `compose-gap.py` | 빈칸 캡처 전·후를 위아래로 붙이고 조건·결과 띠를 단다 |
| `impression-shots.mjs` | 로그 SDK 레포 빌드 + 기록용 전송 모듈로 요소별 노출 기록, 2배 캡처 |
| `compose-impression.py` | 측정 JSON으로 테두리·라벨을 그려 전·후 한 장으로 합성 |

## 관련

- `output-writing` §4 — PR 본문 서술 순서 (이 스킬은 이미지 절차만)
- 격리 브라우저 원칙 — 사용자 브라우저는 읽기 전용, 조작은 별도 Chromium
- `hooks/bitbucket-api.sh upload-download` — 업로드 (사내 파일 보드 업로드 스킬은 PR 이미지에 쓰지 않는다)
