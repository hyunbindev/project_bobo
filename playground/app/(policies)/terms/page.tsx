import Link from "next/link";

export const metadata = {title: "이용약관 · BOBO Playground"};

export default function TermsPage() {
    return (
        <article>
            <h1>BOBO Playground 이용약관</h1>
            <p>최종 수정일 <time dateTime="2026-12-21">2026년 12월 21일</time></p>

            <h2>서비스 이용</h2>
            <p>BOBO Playground는 Discord 채널에서 참가자가 곡을 검색하고 대기열에 추가해 함께 듣는 Activity를 제공합니다.
                이 약관은 BOBO Playground 이용에 적용됩니다. Discord를 이용할 때는 Discord의 이용약관과 커뮤니티 가이드라인도 적용됩니다.</p>

            <h2>채널에서 함께 듣기</h2>
            <p>참가자가 선택한 곡과 재생 상태는 같은 라디오 방의 참가자에게 공유됩니다.
                다른 참가자를 괴롭히거나, 반복 요청으로 서비스를 방해하거나, 타인의 권리를 침해하는 방식으로 서비스를 이용하면 안 됩니다.</p>

            <h2>콘텐츠와 외부 서비스</h2>
            <p>곡, 이미지, 영상의 권리는 각 권리자에게 있습니다. 이용자는 법과 해당 외부 서비스의 약관이 허용하는 범위에서 콘텐츠를 이용해야 합니다.
                원본 서비스의 제공 여부에 따라 검색 결과나 재생 가능한 곡이 달라질 수 있습니다.</p>

            <h2>이용 종료와 문의</h2>
            <p>Activity를 닫으면 이용을 종료할 수 있습니다. 서비스 이용, 콘텐츠 권리, 접근 제한에 관한 문의는 Discord 앱 프로필에 안내된 지원 서버에서 운영자에게 전달할 수 있습니다.
                개인정보 처리 및 데이터 삭제 요청 방법은 <Link href="/privacy">개인정보처리방침</Link>에서 확인할 수 있습니다.</p>
        </article>
    );
}
