import {RadioRoom} from "./_components/radio-room";

export const metadata = {title: "현재 재생 · BOBO Playground"};

export default function NowPlayingPage() {
    return (
        <div className="radio-page">
            <RadioRoom/>
        </div>
    );
}

