import Link from "next/link";
import ActivityStatus from "./activity-status";

export default function Music() {
    return <main>
        <header><Link href="/">← Playground</Link><ActivityStatus/></header>
        <h1>Music<span>.</span></h1>
        <section className="record">
            <strong>재생 대기열</strong>
            <span>아직 추가된 곡이 없어요.</span>
        </section>
    </main>;
}
