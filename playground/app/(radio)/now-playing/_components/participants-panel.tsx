import { Card } from "@/components/ui/card";
import { useActivitySession } from "@/components/activity-session";
import { useRadioRoom } from "@/hooks/music/use-radio-room";
import Participant from "@/components/music/participant";

export function ParticipantsPanel() {
  const session = useActivitySession();
  const room = useRadioRoom()?.room;
  const hostUserId = room?.hostUserId;
  const participants = new Map(room?.participants?.map((participant) => [participant.id, participant]));
  for (const participant of session.participants) participants.set(participant.id, participant);

  return (
    <Card as="section" className="radio-participants" aria-label="참여자">
      {participants.size > 0 ? (
        <ul aria-label={`참여자 ${participants.size}명`} tabIndex={0}>
          {Array.from(participants.values(), ({ id, name, avatarUrl }) => (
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
