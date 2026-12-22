import { useContext, useEffect, useRef } from "react";
import { useActivitySession, WebRadioRetryContext } from "./activity-session";
import { Avatar, AvatarFallback, AvatarImage } from "./ui/avatar";

function WebRadioLogin({message}: {message: string | null}) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
    return () => element?.close();
  }, []);

  return (
    <>
      <button className="web-radio-action" type="button" aria-haspopup="dialog"
        onClick={() => dialog.current?.showModal()}>Discord로 로그인</button>
      <dialog ref={dialog} className="web-radio-login" aria-labelledby="web-radio-login-title"
        aria-describedby="web-radio-login-description">
        <h2 id="web-radio-login-title">BOBO Music에 입장</h2>
        <p id="web-radio-login-description">{message ?? "Discord로 로그인해 음성 채널의 라디오에 연결하세요."}</p>
        <div className="web-radio-login-actions">
          <a className="web-radio-action" href="/api/discord/web/login">Discord로 로그인</a>
          <button className="web-radio-login-dismiss" type="button" onClick={() => dialog.current?.close()}>나중에</button>
        </div>
      </dialog>
    </>
  );
}

export default function ActivityStatus() {
  const {status, profile, participants, webAction, radioError} = useActivitySession();
  const retry = useContext(WebRadioRetryContext);
  if (webAction === "login") return <WebRadioLogin message={radioError}/>;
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
