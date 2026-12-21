import type {ReactNode} from "react";
import "./globals.css";

export const metadata = {title: "BOBO Playground", description: "BOBO 클랜의 놀이터"};

export default function Layout({children}: { children: ReactNode }) {
    return (
        <html lang="ko">
            <body>{children}</body>
        </html>
    );
}
