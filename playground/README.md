# BOBO Playground

Node.js 24.16.0 이상과 npm을 사용합니다. 이 디렉터리에서 독립적으로 실행합니다.

```sh
npm ci
npm run dev
```

- https://localhost:3100/ — Playground 및 Discord Activity 진입점
- /terms, /privacy — 공개 앱 정책 페이지
- /api/health — 서버와 Discord 연결 상태

Discord 연결이 필요하면 .env.example을 .env.local로 복사합니다.
NEXT_PUBLIC_MUSIC_CLIENT_ID는 클라이언트 빌드 시 사용합니다. 같은 Discord 앱의 DISCORD_ACTIVITY_CLIENT_SECRET은 서버 전용이며 Activity 참가자 조회 전 OAuth 인증에 사용합니다.
MUSIC_BOT_TOKEN은 서버 전용입니다.
라디오 방 참가 검증에는 같은 앱의 DISCORD_ACTIVITY_BOT_TOKEN을 사용합니다. 이 값이 비어 있으면 MUSIC_BOT_TOKEN을 사용합니다.
기존 BOBO 봇과 별도인 Music 앱의 자격 증명을 사용하세요. 토큰 없이도 웹은 실행됩니다.
Activity에서 로그인하면 Playground가 확인한 Discord 계정 ID로 사용자를 등록하거나 조회합니다.
로컬에서 로그인하기 전에 PLAYGROUND_DATABASE_URL을 설정하고 `npm run db:migrate`를 실행하세요.

## 웹 라디오

1. Discord Developer Portal에서 Music 앱의 **OAuth2 → Redirects**에 웹 콜백을 추가합니다. 로컬은 `https://localhost:3100/api/discord/web/callback`, 운영은 `https://music.boboclan.win/api/discord/web/callback`입니다.
2. 해당 콜백을 `PLAYGROUND_WEB_REDIRECT_URI`에, 사용할 클랜 Discord 서버 ID를 `PLAYGROUND_WEB_GUILD_ID`에 설정합니다. 운영 환경에서는 두 값을 공용 `.env.production`에서 주입합니다.
3. Music 앱의 봇이 해당 서버에 설치되어 있고 사용할 음성 채널에 연결할 권한이 있는지 확인합니다. 봇은 음성 채널에 직접 접속할 필요가 없습니다.
4. 클랜 음성 채널에 입장하고 웹 주소에서 **Discord로 로그인**을 누릅니다. 웹과 Activity는 같은 채널의 대기열과 재생 상태를 공유합니다. 음성 채널을 바꾸면 페이지를 새로고침해 다시 연결합니다.

웹 로그인 세션은 최대 4시간 유지되며 Playground 프로세스를 재시작하면 다시 로그인해야 합니다.

운영에서 `/music` 일회용 링크를 활성화하려면 공용 `.env.production`에 최소 32자 길이의 무작위 `PLAYGROUND_WEB_LINK_SECRET`을 설정하고 메인 앱과 Playground를 재배포합니다. 메인 앱은 내부 Docker 주소의 Playground에 발급을 요청합니다. 링크는 2분 동안 한 번 사용할 수 있으므로 다른 사람에게 전달하지 마세요.

라디오방이 열리면 Music 봇이 해당 음성 채널의 채팅에 참여 버튼을 올립니다. 공지를 올리려면 봇이 해당 채팅에 메시지를 보내고 임베드를 첨부할 수 있어야 합니다. 공지 ID는 방과 함께 메모리에 유지하며, 방이 비어 30초 뒤 정리되면 공지를 방송 종료 상태로 업데이트합니다.

## 운영 배포

`Playground CI / CD`는 `playground/**`, 공용 `.env.production.example` 또는 해당 워크플로 파일 변경을 `master` 대상 PR에서 검증합니다. `master`에 반영되면 기존 `production` SSH 설정을 사용하고, 기본 `/srv/project-bobo-playground` 체크아웃에서 검증한 커밋을 배포합니다. 처음 배포할 때 SSH 사용자가 체크아웃을 만들 수 있도록 상위 디렉터리 쓰기 권한이 필요합니다. 다른 경로는 GitHub 변수 `PLAYGROUND_DEPLOY_PATH`로 지정할 수 있습니다.

1. 운영 서버의 기존 `/srv/project-bobo/.env.production`에 리포지토리 루트의 `.env.production.example`을 참고해 Playground 전용 키를 추가합니다. PostgreSQL 주소는 기존 Docker 서비스 이름인 `postgres`를 사용합니다. Playground DB 계정에는 지정한 DB에 접속하고 `playground`, `music` 스키마를 마이그레이션할 권한이 필요합니다. PostHog와 로그 설정은 같은 파일의 기존 값을 사용합니다.
2. 기존 Cloudflare Tunnel의 `music.boboclan.win` 공개 호스트 이름을 `http://bobo-playground:3100`에 연결합니다. Discord Activity 루트 매핑의 대상은 `music.boboclan.win`입니다.
3. `master`에서 Playground 워크플로를 실행합니다. 이미지 빌드와 Drizzle 마이그레이션이 성공하면 Playground 컨테이너를 교체하고 헬스체크를 기다립니다.

Playground Compose 프로젝트는 기존 BOBO Clan의 프런트엔드 및 DB 네트워크를 사용합니다. 관제 배포가 반영되면 기존 Alloy에서 `project=project-bobo-playground`, `service_name=playground` 로그를 수집하고, 기존 리소스 대시보드에 `playground` 컨테이너 지표가 표시됩니다.

검증은 npm test, npm run check, npm run lint로 진행합니다.
운영 환경에서는 npm run build 후 npm start로 단일 Node.js 인스턴스를 실행합니다.
라디오 대기열과 재생 상태는 Discord 채널별 서버 메모리에 저장하며 SSE로 공유합니다. 서버가 재시작하면 초기화됩니다.

lib/music의 음원 URL 추출기는 PATH에 yt-dlp가 필요합니다.
라디오는 yt-dlp에서 가져올 수 있는 재생 가능한 음원을 서버를 통해 전달합니다. 새 청취자는 서버가 알려 준 시점부터 재생합니다.
자동 재생을 차단하는 클라이언트에서는 소리 켜기 버튼을 표시합니다. 음원 요청은 채널 참가자에게 발급되는 재생 경로를 사용합니다.
