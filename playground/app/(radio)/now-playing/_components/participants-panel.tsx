import { Card } from "@/components/ui/card";
import { useActivitySession } from "@/components/activity-session";
import { useRadioRoom } from "@/hooks/music/use-radio-room";
import Participant from "@/components/music/participant";

export function ParticipantsPanel() {
  const session = useActivitySession();
  const hostUserId = useRadioRoom()?.room?.hostUserId;
  const participants = session.participants;

  return (
    <Card as="section" className="radio-participants" aria-label="참여자">
      {participants.length > 0 ? (
        <ul aria-label={`참여자 ${participants.length}명`} tabIndex={0}>
          {participants.map(({ id, name, avatarUrl }) => (
            <li key={id}><Participant name={name} avatarUrl={avatarUrl} host={id === hostUserId}/></li>
          ))}
        </ul>
      ) :
          <p className="muted" role="status">
        {session.participantStatus === "loading" ? "참여자 확인 중" :
          session.participantStatus === "error" ? "참여자 목록을 불러오지 못했어요." : "접속한 참여자가 없어요."}
      </p>}
    </Card>
  );
}
