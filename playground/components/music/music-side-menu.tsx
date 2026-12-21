import { Disc3 } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {PolicyMenuButton} from "@/components/policies/policy-menu-button";

const showPolicyMenu = false;

export function MusicSideMenu({ onNavigate }: { onNavigate: () => void }) {
  const pathname = usePathname();
  const router = useRouter();

  function navigate(path: string) {
    onNavigate();
    router.push(path + window.location.search, { scroll: false });
  }

  return (
    <nav className="music-side-menu" aria-label="음악방 메뉴">
      <Link href="/now-playing" className="queue-toggle" title="현재 재생" aria-label="현재 재생"
        aria-current={pathname === "/" || pathname === "/now-playing" ? "page" : undefined}
        onNavigate={(event) => { event.preventDefault(); navigate("/now-playing"); }}>
        <Disc3 size={20} aria-hidden="true" />
      </Link>
      {showPolicyMenu && <PolicyMenuButton/>}
    </nav>
  );
}
