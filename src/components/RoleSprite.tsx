import Image from "next/image";
import { classNames } from "@/components/ui/classNames";
import styles from "./RoleSprite.module.css";

type RoleSpriteProps = {
  roleName: string;
  size?: number;
  className?: string;
};

const roleImageNames: Record<string, string> = {
  Washerwoman: "Icon_Washerwoman.webp",
  Librarian: "Icon_Librarian.webp",
  Investigator: "Icon_Investigator.webp",
  Chef: "Icon_Chef.webp",
  Empath: "Icon_Empath.webp",
  "Fortune Teller": "Icon_Fortune+Teller.webp",
  Undertaker: "Icon_Undertaker.webp",
  Monk: "Icon_Monk.webp",
  Ravenkeeper: "Icon_Ravenkeeper.webp",
  Virgin: "Icon_Virgin.webp",
  Slayer: "Icon_Slayer.webp",
  Soldier: "Icon_Soldier.webp",
  Mayor: "Icon_Mayor.webp",
  Butler: "Icon_Butler.webp",
  Drunk: "Icon_Drunk.webp",
  Recluse: "Icon_Recluse.webp",
  Saint: "Icon_Saint.webp",
  Poisoner: "Icon_Poisoner.webp",
  Spy: "Icon_Spy.webp",
  Baron: "Icon_Baron.webp",
  "Scarlet Woman": "Icon_Scarlet+Woman.webp",
  Imp: "Icon_Imp.webp",
  Assassin: "Icon_Assassin.webp",
  Chambermaid: "Icon_Chambermaid.webp",
  "Devil’s Advocate": "Icon_DevilsAdvocate.webp",
  Fool: "Icon_Fool.webp",
  Gambler: "Icon_Gambler.webp",
  Godfather: "Icon_Godfather.webp",
  Goon: "Icon_Goon.webp",
  Grandmother: "Icon_Grandmother.webp",
  Lunatic: "Icon_Lunatic.webp",
  Mastermind: "Icon_Mastermind.webp",
  Moonchild: "Icon_Moonchild.webp",
  Pacifist: "Icon_Pacifist.webp",
  Po: "Icon_Po.webp",
  Professor: "Icon_Professor.webp",
  Pukka: "Icon_Pukka.webp",
  Sailor: "Icon_Sailor.webp",
  Shabaloth: "Icon_Shabaloth.webp",
  "Tea Lady": "Icon_TeaLady.webp",
  Courtier: "Icon_Courtier.webp",
  Exorcist: "Icon_Exorcist.webp",
  Gossip: "Icon_Gossip.webp",
  Innkeeper: "Icon_Innkeeper.webp",
  Minstrel: "Icon_Minstrel.webp",
  Tinker: "Icon_Tinker.webp",
  Zombuul: "Icon_Zombuul.webp",
  Noble: "Icon_Noble.webp",
  Oracle: "Icon_Oracle.webp",
  Seamstress: "Icon_Seamstress.webp",
  Cannibal: "Icon_Cannibal.webp",
  Marionette: "Icon_Marionette.webp",
  "Fang Gu": "Icon_Fang+Gu.webp",
  Vigormortis: "Icon_Vigormortis.webp",
};

export default function RoleSprite({
  roleName,
  size = 56,
  className = "",
}: RoleSpriteProps) {
  const imageName = roleImageNames[roleName];
  if (!imageName) {
    return (
      <svg
        role="img"
        aria-label={`${roleName} role icon unavailable`}
        viewBox="0 0 12 12"
        width={size}
        height={size}
        className={className}
        shapeRendering="crispEdges"
        xmlns="http://www.w3.org/2000/svg"
      >
        <rect width="12" height="12" fill="#211d2b" />
        <path
          d="M4 4V3h4v1h1v2H8v1H6v1H5v1h2v1H5V8h1V7h2V6h1V4H8V3H4v1H3v1h1z"
          fill="#f0b64a"
        />
      </svg>
    );
  }
  return (
    <Image
      src={`/sprites/${imageName}`}
      alt={`${roleName} role icon`}
      width={size}
      height={size}
      className={classNames(className, styles.image)}
    />
  );
}

export function FramedRoleSprite(props: RoleSpriteProps) {
  return (
    <span className={styles.frame}>
      <RoleSprite {...props} />
    </span>
  );
}
