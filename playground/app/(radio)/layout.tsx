import type {ReactNode} from "react";
import {ActivitySessionProvider} from "@/components/activity-session";
import {PlaygroundLayout} from "@/components/music/music-room";

export default function RadioLayout({children}: {children: ReactNode}) {
    return (
        <ActivitySessionProvider>
            <PlaygroundLayout>{children}</PlaygroundLayout>
        </ActivitySessionProvider>
    );
}
