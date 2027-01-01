# BOBO CLAN

[English](#english) · [한국어](#한국어)

## English

BOBO CLAN is a PUBG clan portal with match history, player statistics, weekly rankings, and a Discord bot. The repository also contains BOBO Music, a shared radio available on the web and as a Discord Activity.

| Service | Live site | Source |
| --- | --- | --- |
| BOBO CLAN | [www.boboclan.win](https://www.boboclan.win) | Repository root |
| BOBO Music | [music.boboclan.win](https://music.boboclan.win) | [`playground/`](playground/) |

### Features

- **Clan and player stats** — Browse matches, compare squad combinations, and review match placements, kills, damage, knocks, revives, and personal bests.
- **Weekly rankings** — Follow the composite BOBOKING leaderboard and category rankings. A week runs from Monday to Sunday in Korea Standard Time.
- **Discord bot** — Receive automatic win notifications, look up recent wins or BOBOKING, register a PUBG account, and split voice channel members into teams. `/lier-bot` gives a random verdict for fun, and `/music` offers both radio entry options.
- **BOBO Music** — Web and Activity listeners in the same Discord voice channel share a queue and synchronized playback. The host can control playback, repeat, and shuffle. The broadcast announcement updates with the current track and listener count. Discord users can join the web radio with a private one-time link.

### Repository structure

| Path | Responsibility |
| --- | --- |
| [`app/`](app/) and [`components/`](components/) | Clan pages, API routes, and UI |
| [`lib/pubg/`](lib/pubg/) and [`lib/sync/`](lib/sync/) | PUBG API integration and scheduled match collection |
| [`lib/discord/`](lib/discord/) | Bot commands, interaction routing, and notifications |
| [`lib/db/`](lib/db/) and [`drizzle/`](drizzle/) | Clan database schema, queries, and migrations |
| [`playground/`](playground/) | BOBO Music app and its Drizzle schema and migrations |
| [`observability/`](observability/) and [`.github/workflows/`](.github/workflows/) | Monitoring configuration and deployment workflows |

### Local development

Use Node.js 24, npm, and Docker Compose. Copy [`.env.example`](.env.example) to `.env.local` and keep the PostgreSQL credentials consistent with `DATABASE_URL`.

```sh
npm ci
npm run db:up
npm run db:migrate
npm run dev
```

The clan app runs at [localhost:3000](http://localhost:3000) and local PostgreSQL 17 listens on port `5433` by default. See the [local development guide](docs/local-development.md) for PUBG sync and Discord credentials. BOBO Music runs separately at [https://localhost:3100](https://localhost:3100). See the [Playground guide](playground/README.md) for its database, Discord Activity, and web login setup.

### Stack and deployment

Both apps use Next.js, React, TypeScript, PostgreSQL, and Drizzle. The clan app uses discord.js for the bot and node-cron for scheduling. BOBO Music uses the Discord Embedded App SDK for Activity integration and Server-Sent Events for shared room state.

GitHub Actions runs separate App, Playground, and Observability workflows. Docker Compose manages the services and Cloudflare Tunnel routes public traffic. Prometheus and Grafana provide metrics and dashboards, and Alloy ships logs to Loki.

[Production runbook](docs/deployment.md) · [Playground deployment](playground/README.md#운영-배포) · [Observability](docs/observability.md)

Statistics reflect the matches collected by the service. Match data comes from the [official PUBG API](https://developer.pubg.com/).

---

## 한국어

BOBO CLAN은 PUBG 클랜의 경기 기록과 개인 전적, 주간 랭킹을 제공하는 웹 서비스입니다. 같은 저장소에서 독립 웹과 Discord Activity로 이용할 수 있는 공동 라디오 **BOBO Music**도 운영합니다.

| 서비스 | 운영 주소 | 소스 |
| --- | --- | --- |
| BOBO CLAN | [www.boboclan.win](https://www.boboclan.win) | 저장소 루트 |
| BOBO Music | [music.boboclan.win](https://music.boboclan.win) | [`playground/`](playground/) |

### 주요 기능

- **클랜 경기와 개인 전적** — 경기별 순위·킬·대미지·기절·소생 기록과 클랜원 조합별 전적, 개인 최고 기록을 확인할 수 있습니다.
- **주간 랭킹** — BOBOKING 종합 순위와 부문별 랭킹을 제공합니다. 집계 기간은 한국 시간 기준 월요일부터 일요일까지입니다.
- **Discord 봇** — 우승 자동 알림, 최근 우승·BOBOKING 조회, PUBG 계정 등록, 음성 채널 인원 팀 배분을 지원합니다. `/lier-bot`은 재미용 랜덤 판정을 제공하고 `/music`은 라디오 실행 방법을 안내합니다.
- **공동 라디오** — 같은 Discord 음성 채널의 웹·Activity 청취자가 대기열과 재생 위치를 공유합니다. 방장이 재생·반복·셔플을 제어할 수 있고, 방송 공지에는 현재 곡과 청취자 수가 갱신됩니다. Discord에서 웹으로 참여하면 본인에게만 일회용 링크가 발급됩니다.

### 저장소 구조

| 경로 | 역할 |
| --- | --- |
| [`app/`](app/), [`components/`](components/) | 클랜 페이지, API 라우트, 화면 구성 |
| [`lib/pubg/`](lib/pubg/), [`lib/sync/`](lib/sync/) | PUBG API 연동과 예약된 경기 수집 |
| [`lib/discord/`](lib/discord/) | 봇 명령, 인터랙션 처리, 알림 |
| [`lib/db/`](lib/db/), [`drizzle/`](drizzle/) | 클랜 DB 스키마, 조회, 마이그레이션 |
| [`playground/`](playground/) | BOBO Music 앱과 Drizzle 스키마 및 마이그레이션 |
| [`observability/`](observability/), [`.github/workflows/`](.github/workflows/) | 관제 설정과 배포 워크플로 |

### 로컬 개발

Node.js 24, npm, Docker Compose가 필요합니다. [`.env.example`](.env.example)을 `.env.local`로 복사하고 PostgreSQL 접속 정보와 `DATABASE_URL`을 맞춥니다.

```sh
npm ci
npm run db:up
npm run db:migrate
npm run dev
```

클랜 앱은 [localhost:3000](http://localhost:3000)에서 실행되며, 로컬 PostgreSQL 17의 기본 포트는 `5433`입니다. PUBG 수집과 Discord 연동 설정은 [로컬 개발 가이드](docs/local-development.md)를 참고하세요. BOBO Music은 [https://localhost:3100](https://localhost:3100)에서 별도로 실행합니다. DB와 Discord Activity, 웹 로그인 설정은 [Playground 가이드](playground/README.md)에 있습니다.

### 기술 구성과 운영 배포

두 앱은 Next.js, React, TypeScript, PostgreSQL, Drizzle을 사용합니다. 클랜 앱은 discord.js로 봇을 실행하고 node-cron으로 수집을 예약합니다. BOBO Music은 Discord Embedded App SDK와 Server-Sent Events로 Activity 연동과 방 상태 공유를 처리합니다.

GitHub Actions에서 클랜 앱, Playground, 관제 배포를 각각 실행합니다. Docker Compose로 서비스를 관리하고 Cloudflare Tunnel로 공개 트래픽을 연결합니다. Prometheus와 Grafana로 지표를 확인하고, Alloy가 수집한 로그는 Loki에 저장합니다.

[운영 배포 문서](docs/deployment.md) · [Playground 배포 가이드](playground/README.md#운영-배포) · [관제 문서](docs/observability.md)

전적과 통계는 서비스가 수집한 경기를 기준으로 집계합니다. PUBG 데이터는 [공식 PUBG API](https://developer.pubg.com/)를 통해 제공받습니다.
