import {
  Circle,
  Crosshair,
  Gavel,
  Hand,
  Megaphone,
  Moon,
  Skull,
  Sun,
  type LucideIcon,
} from "lucide-react";
import { classNames } from "@/components/ui/classNames";
import { formatPublicNotice } from "@/lib/games/public-notice";
import styles from "./PublicNoticeItem.module.css";

const icons: Record<string, LucideIcon> = {
  Died: Skull,
  Executed: Skull,
  "No deaths": Moon,
  "Discussion begins": Sun,
  "Nominations open": Megaphone,
  Nominated: Megaphone,
  "Below threshold": Hand,
  "Vote tied": Hand,
  "On the block": Gavel,
  "Slayer used": Crosshair,
};

export default function PublicNoticeItem({ notice }: { notice: string }) {
  const { action } = formatPublicNotice(notice);
  const Icon = icons[action ?? ""] ?? Circle;
  const isDeath = action === "Died" || action === "Executed";

  return (
    <li className={classNames(styles.entry, isDeath && styles.death)}>
      <span className={styles.icon} aria-hidden="true">
        <Icon size={16} />
      </span>
      <span className={styles.text}>{notice}</span>
    </li>
  );
}
