import { Crown } from "lucide-react";
import type { PlayerPrivateView } from "@/domain/game/types";

type Action = PlayerPrivateView["actions"][number];

type Props = {
  actions: Action[];
  busy: boolean;
  onAction: (action: Action) => void;
};

export default function HostControls({ actions, busy, onAction }: Props) {
  const hostActions = actions.filter(({ command }) =>
    ["OPEN_NOMINATIONS", "ADVANCE_NOMINATION", "CLOSE_NOMINATIONS"].includes(
      command.type,
    ),
  );
  if (hostActions.length === 0) return null;

  return (
    <div role="group" aria-label="Host controls" className="host-controls">
      <span className="host-controls__label">
        <Crown size={18} aria-hidden="true" />
        Host only
      </span>
      {hostActions.map((action) => (
        <button
          key={action.id}
          type="button"
          onClick={() => onAction(action)}
          disabled={busy}
          className="btn btn--secondary btn--small"
        >
          {action.label}
        </button>
      ))}
    </div>
  );
}
