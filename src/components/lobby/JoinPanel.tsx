import { Feedback } from "@/components/ui/Feedback";
import JoinRoomForm from "@/components/JoinRoomForm";
import SavedSeatPicker from "@/components/SavedSeatPicker";
import { getPlayerSession } from "@/lib/rooms/client-session";
import flow from "@/components/layout/Flow.module.css";
import styles from "./JoinPanel.module.css";

type Props = {
  code: string;
  error: string;
  setToken: (token: string) => void;
  setLoading: (loading: boolean) => void;
};

export default function JoinPanel({
  code,
  error,
  setToken,
  setLoading,
}: Props) {
  return (
    <section className={flow.section}>
      <div className={flow.stack}>
        <SavedSeatPicker
          code={code}
          embedded
          onSelected={(_, gameInProgress) => {
            if (gameInProgress) {
              window.location.assign(`/room/${code}/play`);
              return;
            }
            setToken(getPlayerSession(code));
            setLoading(true);
          }}
        />
        <JoinRoomForm
          initialCode={code}
          showSavedSeats={false}
          onJoined={(_, gameInProgress) => {
            if (gameInProgress) {
              window.location.assign(`/room/${code}/play`);
              return;
            }
            setToken(getPlayerSession(code));
            setLoading(true);
          }}
        />
      </div>
      {error && (
        <Feedback role="alert" className={styles.error}>
          {error}
        </Feedback>
      )}
    </section>
  );
}
