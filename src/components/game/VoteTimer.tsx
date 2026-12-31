import { useCountdown } from "@/hooks/useCountdown";
import styles from "./VoteTimer.module.css";

type Props = {
  deadline: number;
};

export default function VoteTimer({ deadline }: Props) {
  const seconds = useCountdown(deadline);

  return (
    <div
      className={styles.timer}
      role="timer"
      aria-label={`${seconds} seconds left for this seat`}
    >
      <strong>{seconds}</strong>
      <span>sec</span>
    </div>
  );
}
