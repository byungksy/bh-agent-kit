# bh-agent-kit

개인용 코딩 에이전트 **룰·스킬** 모음. Cursor / Claude / Codex 등에 복사하거나 `~/.agents` sync 파이프라인에 연결해 사용한다.

## 구조

| 경로 | 설명 |
|------|------|
| `rules/` | 에이전트에 주입할 룰 본문 (`.md`) |
| `rules-meta.json` | 룰별 `alwaysApply`·`description` (Cursor frontmatter 생성용) |
| `skills/` | 온디맨드 스킬 (`*/SKILL.md`) |
| `hooks/` | 에이전트 훅 스크립트(`*.sh`)와 `hooks.json`(이벤트별 등록 레퍼런스) |
| `scripts/` | 로컬 및 에이전트 유틸리티 스크립트 (`bh-alert`, `bh-create-pr`, `bh-til`, `bh-gif` 등). 스크립트별 상세는 같은 이름의 `.md` 참고 |
| `docs/agent-compatibility.md` | 에이전트별 호환성 매트릭스 및 다중 에이전트 연동 가이드 |
| `docs/kiro-porting.md` | Kiro CLI 포팅 및 심볼릭 링크 연동 상세 가이드 |
| `etc/mac-setup.md` | 작업 PC 필수 소프트웨어 구성 및 가이드 (SSOT) |
| `etc/bh-onboarding.md` | 로컬 복습용 온보딩 가이드 문서 |
| `etc/ghostty/` | Ghostty 터미널 테마·폰트·탭 설정 |
| `etc/README.md` | `etc/` 디렉터리 안내 |
| `etc/sources/` | 각 룰·스킬의 출처·참고 링크·내부 통합 메모 |


## 설치 및 동기화

### 1. ~/.agents SSOT 동기화 (Cursor / Claude / Codex)
```bash
# ~/.agents SSOT에 반영
cp rules/*.md ~/.agents/rules/
cp rules-meta.json ~/.agents/rules-meta.json   # 기존 meta와 merge 필요 시 수동 병합
cp -R skills/* ~/.agents/skills/             # 스킬 추가·갱신
bash ~/.agents/scripts/sync-to-agents.sh --full
```

### 2. Kiro CLI 동기화 (심볼릭 링크)
```bash
# rules 심볼릭 링크
for f in ~/bh-agent-kit/rules/*.md; do
  ln -sf "$f" ~/.kiro/steering/$(basename "$f")
done

# skills 심볼릭 링크
for d in ~/bh-agent-kit/skills/*/; do
  ln -snf "$d" ~/.kiro/skills/$(basename "$d")
done
```

## 에이전트 호환성

`bh-agent-kit`은 Cursor, Kiro CLI, Antigravity, Claude Code, Codex 등 다양한 에이전트를 공용 지원합니다.

| 에이전트 | 규칙(Rules) 로드 방식 | 스킬(Skills) 연동 | CLI 도구 실행 |
| :--- | :--- | :--- | :--- |
| **Cursor IDE** | `~/.cursor/rules/*.mdc` (frontmatter 변환) | `skills/*/SKILL.md` (MCP/Subagent) | 터미널 bash |
| **Kiro CLI** | `~/.kiro/steering/*.md` (심볼릭 링크) | `~/.kiro/skills/*/SKILL.md` | bash 도구 |
| **Antigravity** | `~/.gemini/config/AGENTS.md` (단일 파일 병합) | `~/.gemini/skills/` | `run_command` |
| **Claude / Codex** | `AGENTS.md` / `~/.agents/` | Slash Commands | bash 도구 |

- 상세 가이드: [`docs/agent-compatibility.md`](docs/agent-compatibility.md) / [`docs/kiro-porting.md`](docs/kiro-porting.md)
- `00-inquiry-first.md`는 파일명 순으로 Codex `AGENTS.md` 맨 위에 오도록 `00-` 접두어를 유지한다.

## 룰 목록

| 파일 | alwaysApply | 요약 |
|------|-------------|------|
| `00-inquiry-first.md` | true | 대전제 — 정렬 후 실행 (risk triage, blocking 질문, 가설적 구현 방지, PR Evidence Check, 응답 끝 recap·footer) |
| `communication-style.md` | true | 답변 톤·간결성 |
| `prompt-anchor.md` | true | `->`·"이거"·"직전 답" 같은 지시어는 대화 맥락 우선. 불필요한 transcript·grep 금지, 애매하면 1문장 질문 |
| `prompt-auto-enhance.md` | true | 짧고 모호한 작업 지시일 때만 `prompt-enhance` 원칙을 자동 발동해 의도·맥락·완료기준을 구조화 (조건부) |
| `type-change-ripple-check.md` | true | 공유 타입·데이터 구조 변경 전 소비자 전체 추적 (서버로 그대로 전송되는 객체의 필드 추가 등) |
| `bh-gotchas-first.md` | true | 스킬 실행·수정 시 `GOTCHAS.md`가 있으면 먼저 Read (권고, 강제 게이트 아님). `rules-meta.json`에는 없고 파일 자체 frontmatter 사용 |
| `team-pr-chaining.md` | true | Stacked PR 표기 (team/PR 호스팅 맥락) |
| `bh-status-board.md` | true | Jira 티켓 작업 세션을 `bh-현황판`에 attach/report로 연결. 로그 자동 추출은 후보로만 취급하고 실제 작업 티켓만 연결 |
| `output-writing.md` | false (PR 작성 시 Read) | PR 디스크립션 — 기획/작업/리뷰기한(`-`), 목적 우선·짧은 문장, 원인→증상→해결 순서 |
| `bh-token-lookup.md` | false (토큰 필요 시 Read) | 인증 토큰 탐색 순서 SSOT — Cursor accessToken vs Analytics API Key, credentials.env / mcp.json / Keychain 순회 |
| `bh-ticket-maker.md` | false (티켓 생성 시 Read) | Jira 티켓 생성 CLI(`bh-ticket-maker`) 사용 지침 — 기본 프로젝트 COMPANY, 결함 유형, 담당자, 시작일·종료일 미지원 |
| `bh-create-pr.md` | false (PR 생성 시 Read) | Bitbucket PR 생성 CLI(`bh-create-pr`) 사용 지침 — 하이브리드 연동, Bugfix 3대 필수 섹션, Bitbucket markdown 규칙, 알려진 함정(`-b` 기준 브랜치, exit 137) |

## 스킬 목록

| 경로 | 요약 |
|------|------|
| `skills/grill-me/` | 구현·플랜·PR 스택 착수 전 G1–G15 검증 (UI 기획 정합성 G1–G6, 인프라·체이닝·lint gate G7–G15) |
| `skills/prompt-enhance/` | 사용자 발화를 에이전트가 더 잘 수행하도록 강화한 뒤 실행 (`/prompt-enhance`, "프롬프트 보정" 등) |
| `skills/bh-pr-evidence/` | 결함 수정·동작 변경 PR용 수정 전·후 근거 이미지를 격리 브라우저 실측으로 생성 |
| `skills/bh-agent-kit-publish/` | 이 저장소의 룰·스킬 변경을 로컬 동기화 후 커밋·푸시 (`/bh-publish`) |
| `skills/bh-agent-level-up/` | 세션·교정·리뷰의 인사이트를 적절한 SSOT(primer 계약 / 스킬 / 룰 / TIL)로 승격 |
| `skills/bh-create-workflow/` | 로직·프로세스를 Mermaid 기반 워크플로우(HTML·Markdown)로 시각화 |
| `skills/bh-plainspeak/` | 기술 문서를 비개발자도 읽을 수 있는 구어체 "쉬운 설명" md로 변환 (원문 보존) |
| `skills/eli5/` | 어떤 주제든 그림 위주·적은 글자의 HTML로 쉽게 설명 |
| `skills/bh-gif/` | 동영상을 고품질 GIF로 변환하는 `bh-gif` 명령 사용·관리 |
| `skills/bh-archetype/` | Cursor 세션 기록으로 Boris 5 아키타입에 매핑하는 가벼운 자가진단 |

스킬 디렉터리에 `GOTCHAS.md`가 있으면 실행 전에 먼저 읽는다 (`rules/bh-gotchas-first.md`).

## 훅 목록

| 파일 | 이벤트 | 요약 |
|------|--------|------|
| `hooks/show-turn-model.sh` | `afterAgentResponse` | auto 모드 turn별 사용 모델을 stderr(Cursor Hooks 채널) + `~/.cursor/turn-models.jsonl`에 기록 |
| `hooks/idle-grill-me-start.sh` | `beforeSubmitPrompt` | 프롬프트 제출 시각을 세션별로 기록 (`~/.agents/state/idle-grill/`). stop 훅의 대기 취소 판정에 사용 |
| `hooks/idle-grill-me-stop.sh` | `stop` | 응답이 `completed`로 끝난 뒤 30초 동안 새 프롬프트가 없으면 `agy`(Antigravity CLI)로 해당 대화에 `/grill-me` 실행 (`agy` 없으면 무동작) |
| `hooks/bitbucket-api.sh` | — (CLI 래퍼) | Bitbucket Cloud·Confluence Wiki API 래퍼. Confluence 이미지 업로드, PR 코멘트 연동 |
| `hooks/hooks.json` | — | 이벤트별 훅 등록 레퍼런스 (`~/.agents/hooks/*.sh` 경로 기준) |

### 훅 스크립트 관계

```mermaid
flowchart LR
  subgraph reg["hooks.json 등록 (~/.agents/hooks/)"]
    E1["beforeSubmitPrompt<br/>프롬프트 제출 시"] --> S1["idle-grill-me-start.sh<br/>.start 시각 기록"]
    E2["stop<br/>응답 종료 시"] --> S2["idle-grill-me-stop.sh<br/>.stop 기록 후 30초 대기"]
    S1 -- source --> L["_lib.sh<br/>(repo 미포함)"]
    S2 -- source --> L
    S2 -- "30초간 새 입력 없을 때" --> A["agy -p /grill-me"]
  end
  subgraph ext["hooks.json 밖"]
    E3["afterAgentResponse<br/>~/.cursor/hooks.json"] --> S3["show-turn-model.sh"]
    S3 --> J["~/.cursor/turn-models.jsonl"]
    R["rules/bh-create-pr.md"] -. 언급 .-> B["bitbucket-api.sh<br/>독립 CLI 래퍼"]
  end
```

- `idle-grill-me-start/stop`은 한 쌍이다. start가 남긴 제출 시각이 stop 이후 30초 안에 갱신되면 `/grill-me`를 실행하지 않는다.
- `show-turn-model.sh`는 `hooks.json`에 없고 `~/.cursor/hooks.json`에 직접 등록한다.
- `bitbucket-api.sh`는 다른 `.sh`가 호출하지 않는 독립 CLI이며, 저장소 안에서는 `rules/bh-create-pr.md`에서만 언급된다.

### 훅 설치

`idle-grill-me-*.sh`는 같은 디렉터리의 `_lib.sh`(저장소에 미포함, `~/.agents/hooks/`에 존재)를 `source`한다. 따라서 `~/.agents/hooks/`에 두고 `hooks.json` 기준으로 등록하는 것을 기본으로 한다.

```bash
cp hooks/*.sh ~/.agents/hooks/
chmod +x ~/.agents/hooks/*.sh
```

이후 사용하는 에이전트의 훅 설정(Cursor는 `~/.cursor/hooks.json`)에 `hooks/hooks.json`의 해당 이벤트 항목을 복사한다. 예:

```json
"beforeSubmitPrompt": [
  { "command": "~/.agents/hooks/idle-grill-me-start.sh", "timeout": 5 }
],
"stop": [
  { "command": "~/.agents/hooks/idle-grill-me-stop.sh", "timeout": 5 }
]
```

> `hooks.json`에는 `block-unsafe-git.sh`, `lint-after-edit.sh` 등 이 저장소에 없는 훅(`~/.agents/hooks/` 쪽)도 함께 등록되어 있다. 해당 스크립트가 없으면 그 항목은 제외한다.

## 스크립트 목록

| 파일 | 요약 |
|------|------|
| `scripts/bh-alert` | macOS 시스템 알림·Hammerspoon 토스트·Slack DM을 전송하는 범용 알림 헬퍼 |
| `scripts/bh-cli-export` | CLI 출력 결과를 HTML(컬러 보존) 또는 ASCII(시퀀스 제거) 텍스트 파일로 내보내기 |
| `scripts/bh-ticket-maker` | Jira(Server/DC)에 이슈 티켓을 대화형 또는 CLI 옵션으로 손쉽게 생성하는 도구 |
| `scripts/bh-create-pr` | Git diff 및 Jira 기반 AI 에이전트 PR 설명 작성 및 Bitbucket PR 생성 CLI (하이브리드 모드 지원) |
| `scripts/bh-gif` | 동영상을 고품질 GIF로 변환 (`skills/bh-gif/`와 짝) |
| `scripts/bh-til` | 오늘 배운 내용을 날짜별 마크다운(`~/.til.md`)에 즉시 기록 |
| `scripts/bh-til-idle-check` | 에이전트 idle 상태를 백그라운드로 감시해 TIL 기록 리마인더 알림 전송 |
| `scripts/bh-get-token-usage` | Cursor Analytics API로 사용자별 model messages 합계 기반 팀 내부 랭킹 계산·출력 |
| `scripts/cursor-usage` | 로컬 Cursor 세션 토큰으로 본인의 AI 사용량·남은 크레딧 조회 및 알림 |
| `scripts/bh-upload-pdp-source-maps` | PDP 프론트엔드 빌드 소스맵을 Sentry에 업로드 (상용 빌드만, `-rc-` 자동 제외). `.sh` 버전 동봉 |
| `scripts/bh-gas-mask` | Gas Mask 호스트 프로필을 `fzf`로 대화형 스위칭 (macOS) |
| `scripts/bh-ssh-remote.cmd` | Windows에서 PuTTY 레지스트리 세션으로 원격 접속하는 배치 헬퍼 |
| `scripts/putty-copy-helper.ps1` | PuTTY 바로가기(`C:\bin\putty.lnk`) 대상 실행 파일을 `C:\bin\putty.exe`로 복사 (Windows) |

출처는 `etc/sources/` 참고.
