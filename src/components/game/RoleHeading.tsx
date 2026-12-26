import RoleSprite from "@/components/RoleSprite";
import type { PlayerPrivateView } from "@/domain/game/types";

export default function RoleHeading({
  role,
}: {
  role: PlayerPrivateView["role"];
}) {
  return (
    <div className="role-heading">
      <div className="icon-frame">
        <RoleSprite roleName={role.name} size={54} />
      </div>
      <div>
        <h2 className="role-heading__name">{role.name}</h2>
        <p className={"team-tag team-tag--" + role.team.toLowerCase()}>
          {role.team}
        </p>
      </div>
    </div>
  );
}
