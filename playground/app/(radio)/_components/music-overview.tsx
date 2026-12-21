import {Music2} from "lucide-react";
import Link from "next/link";
import {Card, CardContent, CardTitle} from "@/components/ui/card";

export function MusicOverview() {

    return (
        <Card as="section" className="now-playing" aria-labelledby="music-title">
            <div className="cover" aria-hidden="true"><Music2 size="38%"/></div>
            <CardContent>
                <CardTitle as="h1" id="music-title">BOBO Music</CardTitle>
                <p className="muted">재생 중인 곡이 없어요.</p>
                <p className="muted"><Link href="/terms">이용약관</Link> · <Link href="/privacy">개인정보처리방침</Link></p>
            </CardContent>
        </Card>
    );
}
