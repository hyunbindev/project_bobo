import Link from "next/link";

export default function Home() {
  return <main>
    <header>BOBO <span>CLAN</span></header>
    <h1>Playground<span>.</span></h1>
    <Link className="record" href="/music">
      <strong>Music</strong>
      <span>음악방 입장 ↗</span>
    </Link>
  </main>;
}
