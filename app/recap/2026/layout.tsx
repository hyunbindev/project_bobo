import type { Metadata } from "next";
import type { ReactNode } from "react";

const title = "BOBO 클랜 2026년 연말결산";
const description = "2026년 BOBO가 함께 뛴 경기와 기억하고 싶은 순간들.";

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.APP_BASE_URL?.trim() ||
      (process.env.NODE_ENV === "development" ? "http://localhost:3000" : "https://www.boboclan.win"),
  ),
  title,
  description,
  openGraph: { title, description, type: "website", locale: "ko_KR" },
};

export default function RecapLayout({ children }: { children: ReactNode }) {
  return children;
}
