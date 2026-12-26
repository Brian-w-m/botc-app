import type { PublicGameView } from "@/domain/game/types";
import Countdown from "@/components/game/Countdown";

export default function GameStage({
  publicView,
}: {
  publicView: PublicGameView;
}) {
  if (publicView.dayStage === "discussion")
    return (
      <>
        Discussion · <Countdown deadline={publicView.discussionEndsAt} />
      </>
    );
  if (publicView.nominationStage === "accusation-defense")
    return (
      <>
        Accusation and defence ·{" "}
        <Countdown deadline={publicView.nominationEndsAt} />
      </>
    );
  if (publicView.nominationStage === "vote-countdown")
    return (
      <>
        Vote begins · <Countdown deadline={publicView.nominationEndsAt} />
      </>
    );
  return publicView.nominationStage === "voting"
    ? "Vote in progress"
    : "Nominations open";
}
