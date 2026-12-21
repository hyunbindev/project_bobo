import type { ReactNode } from "react";

export function RightSidebar({ children }: { children: ReactNode }) {
  return <div className="right-sidebar">{children}</div>;
}
