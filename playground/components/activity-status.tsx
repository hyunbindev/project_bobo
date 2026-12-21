import { useContext } from "react";
import { useActivitySession, WebRadioRetryContext } from "./activity-session";
import { Avatar, AvatarFallback, AvatarImage } from "./ui/avatar";

export default function ActivityStatus() {
  const {status, profile, participants, webAction} = useActivitySession();
  const retry = useContext(WebRadioRetryContext);
  if (webAction === "login") return <a className="web-radio-action" href="/api/discord/web/login">Discord로 로그인</a>;
  if (webAction === "retry") return <button className="web-radio-action" type="button" onClick={retry}>라디오 다시 연결</button>;
  if (!profile) return <span role="status">{status}</span>;

  const {name, avatarUrl} = participants.find(({id}) => id === profile.id) ?? profile;
  return (
    <div className="discord-profile">
      <Avatar aria-hidden="true">
        {avatarUrl && <AvatarImage src={avatarUrl} alt=""/>}
        <AvatarFallback>{Array.from(name.trim())[0] ?? "?"}</AvatarFallback>
      </Avatar>
      <div className="discord-profile-label">
        <strong title={name}>{name}</strong>
        <span className="muted" role="status">{status}</span>
      </div>
    </div>
  );
}
