import type {ReactNode} from "react";
import Link from "next/link";
import styles from "@/components/policies/policies.module.css";

export default function PolicyLayout({children}: {children: ReactNode}) {
    return (
        <div className={styles.viewport}>
            <main className={styles.document}>
                <header>
                    <Link href="/">BOBO Playground</Link>
                    <nav aria-label="정책 문서">
                        <Link href="/terms">이용약관</Link>
                        <Link href="/privacy">개인정보처리방침</Link>
                    </nav>
                </header>
                {children}
            </main>
        </div>
    );
}
