import { useActivitySession } from "./activity-session";
import { Avatar, AvatarFallback, AvatarImage } from "./ui/avatar";

export default function ActivityStatus() {
  const {status, profile, participants} = useActivitySession();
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
