# BOBO Playground

Node.js 24.16.0 이상과 npm을 사용합니다. 이 디렉터리에서 독립적으로 실행합니다.

```sh
npm ci
npm run dev
```

- http://localhost:3100/ — Playground
- /music — Discord Activity 미리보기
- /api/health — 서버와 Discord 연결 상태

Discord 연결이 필요하면 .env.example을 .env.local로 복사합니다.
NEXT_PUBLIC_MUSIC_CLIENT_ID는 클라이언트 빌드 시 사용합니다. 같은 Discord 앱의 DISCORD_ACTIVITY_CLIENT_SECRET은 서버 전용이며 Activity 참가자 조회 전 OAuth 인증에 사용합니다.
MUSIC_BOT_TOKEN은 서버 전용입니다.
라디오 방 참가 검증에는 같은 앱의 DISCORD_ACTIVITY_BOT_TOKEN을 사용합니다. 이 값이 비어 있으면 MUSIC_BOT_TOKEN을 사용합니다.
기존 BOBO 봇과 별도인 Music 앱의 자격 증명을 사용하세요. 토큰 없이도 웹은 실행됩니다.
Activity에서 로그인하면 Playground가 확인한 Discord 계정 ID로 사용자를 등록하거나 조회합니다.
로컬에서 로그인하기 전에 PLAYGROUND_DATABASE_URL을 설정하고 `npm run db:migrate`를 실행하세요.

검증은 npm test, npm run check, npm run lint로 진행합니다.
운영 환경에서는 npm run build 후 npm start로 단일 Node.js 인스턴스를 실행합니다.
라디오 대기열과 재생 상태는 Discord 채널별 서버 메모리에 저장하며 SSE로 공유합니다. 서버가 재시작하면 초기화됩니다.

lib/music의 음원 URL 추출기는 PATH에 yt-dlp가 필요합니다.
라디오는 yt-dlp에서 가져올 수 있는 재생 가능한 음원을 서버를 통해 전달합니다. 새 청취자는 서버가 알려 준 시점부터 재생합니다.
자동 재생을 차단하는 클라이언트에서는 소리 켜기 버튼을 표시합니다. 음원 요청은 채널 참가자에게 발급되는 재생 경로를 사용합니다.
