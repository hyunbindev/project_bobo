# BOBO Playground

Node.js 24와 npm을 사용합니다. 이 디렉터리에서 독립적으로 실행합니다.

```sh
npm ci
npm run dev
```

- http://localhost:3100/ — Playground
- /music — Discord Activity 미리보기
- /api/health — 서버와 Discord 연결 상태

Discord 연결이 필요하면 .env.example을 .env.local로 복사합니다.
NEXT_PUBLIC_MUSIC_CLIENT_ID는 클라이언트 빌드 시 사용하며 MUSIC_BOT_TOKEN은 서버 전용입니다.
기존 BOBO 봇과 별도인 Music 앱의 자격 증명을 사용하세요. 토큰 없이도 웹은 실행됩니다.

검증은 npm test, npm run check, npm run lint로 진행합니다.
운영 환경에서는 npm run build 후 npm start로 단일 Node.js 인스턴스를 실행합니다.
인메모리 대기열은 재시작 시 초기화됩니다.

lib/music의 음원 URL 추출기는 PATH에 yt-dlp가 필요합니다.
현재 화면은 초기 상태이며 OAuth, 재생 API, 대기열 동기화, FFmpeg 및 음성 재생은 아직 연결하지 않았습니다.
