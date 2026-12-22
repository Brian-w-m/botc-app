import JoinRoomForm from "@/components/JoinRoomForm";
import SavedSeatPicker from "@/components/SavedSeatPicker";
import { getPlayerSession } from "@/lib/rooms/client-session";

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
    <section className="panel">
      <span className="ribbon">Room {code}</span>
      <h2 className="section-title">Take your seat</h2>
      <p className="section-subtitle">
        Choose your saved seat on this device, or join with a new name.
      </p>
      <div style={{ marginTop: 20 }}>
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
      </div>
      <div style={{ marginTop: 20 }}>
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
        <p role="alert" className="alert" style={{ marginTop: 16 }}>
          {error}
        </p>
      )}
    </section>
  );
}
