import { useActivitySession } from "./activity-session";

export default function ActivityStatus() {
  const { status } = useActivitySession();
  return <span role="status">{status}</span>;
}
