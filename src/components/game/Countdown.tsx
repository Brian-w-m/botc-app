import { useCountdown } from "@/hooks/useCountdown";

type Props = {
  deadline?: number | null;
};

export default function Countdown({ deadline }: Props) {
  const seconds = useCountdown(deadline);

  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}
