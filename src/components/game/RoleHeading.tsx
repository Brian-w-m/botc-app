import { classNames } from "@/components/ui/classNames";
import { FramedRoleSprite } from "@/components/RoleSprite";
import type { PlayerPrivateView } from "@/domain/game/types";
import teams from "@/components/Team.module.css";
import styles from "./RoleHeading.module.css";

export default function RoleHeading({
  role,
}: {
  role: PlayerPrivateView["role"];
}) {
  return (
    <div className={styles.heading}>
      <FramedRoleSprite roleName={role.name} size={54} />
      <div>
        <h2 className={styles.name}>{role.name}</h2>
        <p className={classNames(styles.team, teams[role.team.toLowerCase()])}>
          {role.team}
        </p>
      </div>
    </div>
  );
}
