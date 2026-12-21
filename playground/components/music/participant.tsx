import {Star} from "lucide-react";
import {Avatar, AvatarFallback, AvatarImage} from "@/components/ui/avatar";

export default function Participant({name, avatarUrl, host}: {name: string; avatarUrl?: string; host?: boolean}) {
    return (
        <span className="radio-participant">
            <Avatar aria-hidden="true">
                {avatarUrl && <AvatarImage src={avatarUrl} alt=""/>}
                <AvatarFallback>{Array.from(name.trim())[0] ?? "?"}</AvatarFallback>
            </Avatar>
            <span>{name}</span>
            {host && <span className="radio-host-icon" role="img" aria-label="방장" title="방장">
                <Star size={13} fill="currentColor" aria-hidden="true"/>
            </span>}
        </span>
    );
}
