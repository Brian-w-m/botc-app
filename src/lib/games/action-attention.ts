import type { PlayerPrivateView, PublicGameView } from "@/domain/game/types";

export type ActionAttention = "private" | "vote" | null;

export function getActionAttention({
  phase,
  privateView,
  publicView,
  playerId,
  hasUnreadInformation,
}: {
  phase?: string;
  privateView?: PlayerPrivateView | null;
  publicView?: PublicGameView | null;
  playerId?: string;
  hasUnreadInformation: boolean;
}): ActionAttention {
  const actions = privateView?.actions ?? [];
  if (
    phase === "day" &&
    publicView?.nominationStage === "voting" &&
    Boolean(playerId) &&
    publicView.currentVoter?.playerId === playerId &&
    actions.some((action) => action.command.type === "VOTE")
  )
    return "vote";

  if (
    hasUnreadInformation ||
    (phase === "night" &&
      actions.some((action) => action.command.type === "NIGHT_CHOOSE"))
  )
    return "private";

  return null;
}
