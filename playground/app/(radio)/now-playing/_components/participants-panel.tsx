import Image from "next/image";
import { Card } from "@/components/ui/card";
import { useActivitySession } from "@/components/activity-session";

const previewParticipants = ["Hyunbin", "Mina", "Juno", "Sora"].map((name, index) => ({
  id: name, name, avatarUrl: `https://cdn.discordapp.com/embed/avatars/${index}.png`,
}));

export function ParticipantsPanel() {
  const session = useActivitySession();
  const preview = session.participantStatus === "preview";
  const participants = preview ? previewParticipants : session.participants;

  return (
    <Card as="section" className="radio-participants" aria-label="참여자">
      {participants.length > 0 ? (
        <ul aria-label={`참여자 ${participants.length}명`} tabIndex={0}>
          {participants.map(({ id, name, avatarUrl }) => (
            <li key={id}>
              <span className="radio-avatar" aria-hidden="true">
                {Array.from(name)[0]}
                {avatarUrl && <Image key={avatarUrl} src={avatarUrl} alt="" width={24} height={24}
                  onError={(event) => { event.currentTarget.hidden = true; }} />}
              </span>
              <span>{name}</span>
              {preview && id === "Hyunbin" && <span className="muted">DJ</span>}
            </li>
          ))}
        </ul>
      ) : <p className="muted" role="status">
        {session.participantStatus === "loading" ? "참여자 확인 중" :
          session.participantStatus === "error" ? "참여자 목록을 불러오지 못했어요." : "접속한 참여자가 없어요."}
      </p>}
    </Card>
  );
}
