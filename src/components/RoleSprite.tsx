type RoleSpriteProps = {
  roleName: string;
  size?: number;
  className?: string;
};

// Original monochrome glyphs drawn on a 12 × 12 pixel grid. The 8 × 8
// patterns sit inside a two-pixel margin so every role shares a stable frame.
const glyphs: Record<string, string[]> = {
  Washerwoman: ["........", "..xx.xx.", "..xx.xx.", "...xxx..", "..xxxxx.", "..xxxxx.", "...xxx..", "........"],
  Librarian: ["........", ".xxx.xxx", ".x.x.x.x", ".x.x.x.x", ".x.x.x.x", ".x.x.x.x", ".xxx.xxx", "........"],
  Investigator: ["........", "..xxxx..", ".x....x.", ".x....x.", "..xxxx..", "....xx..", ".....xx.", "........"],
  Chef: ["........", "..x..x..", ".xxxxxx.", ".xxxxxx.", "..xxxx..", "..xxxx..", "..xxxx..", "........"],
  Empath: ["........", ".xx..xx.", "xxxxxxxx", "xxxxxxxx", ".xxxxxx.", "..xxxx..", "...xx...", "........"],
  "Fortune Teller": ["........", "...xx...", "..xxxx..", ".xxxxxx.", ".xxxxxx.", "..xxxx..", "..xxxx..", ".xxxxxx."],
  Undertaker: ["...xx...", "...xx...", "...xx...", "...xx...", "..xxxx..", ".xxxxxx.", ".xxxxxx.", "........"],
  Monk: ["........", "...xx...", "..xxxx..", ".xxxxxx.", ".xxxxxx.", "..xxxx..", "...xx...", "........"],
  Ravenkeeper: ["........", ".x...x..", "..x.x...", "..xxx...", ".xxxxx..", "..xxx...", ".x...x..", "........"],
  Virgin: ["...xx...", "...xx...", "xxxxxxxx", ".xxxxxx.", "..xxxx..", ".xxxxxx.", "xx....xx", "........"],
  Slayer: [".....xx.", "....xx..", "...xx...", "..xx....", ".xx.....", "xx......", ".xx.....", "........"],
  Soldier: ["........", "..xxxx..", ".xxxxxx.", "xxxxxxxx", "xx....xx", "..xxxx..", "..xxxx..", "........"],
  Mayor: ["........", "x..xx..x", "xx.xx.xx", "xxxxxxxx", ".xxxxxx.", ".xxxxxx.", ".xxxxxx.", "........"],
  Butler: ["........", ".xxxx...", "xx..xx..", ".xxxx...", ".xx.....", ".xxxxxxx", ".xx..xx.", "........"],
  Drunk: ["........", ".xxxxxx.", ".x....x.", ".x....x.", ".x....x.", "..xxxx..", "...xx...", "........"],
  Recluse: ["........", "..xxxx..", ".xxxxxx.", ".xx..xx.", ".xx..xx.", ".xxxxxx.", "..xxxx..", "........"],
  Saint: ["..xxxx..", ".x....x.", "..xxxx..", "...xx...", "..xxxx..", ".xxxxxx.", "..xxxx..", "........"],
  Poisoner: ["...xx...", "...xx...", "..xxxx..", "..xxxx..", ".xxxxxx.", ".xxxxxx.", "..xxxx..", "........"],
  Spy: ["........", "..xxxx..", ".xxxxxx.", "xx.xx.xx", "xx.xx.xx", ".xxxxxx.", "..xxxx..", "........"],
  Baron: ["........", "xx.xx.xx", "xxxxxxxx", ".xxxxxx.", ".xxxxxx.", ".x.xx.x.", ".xxxxxx.", "........"],
  "Scarlet Woman": ["...xx...", "..xxxx..", "...xx...", "..xxxx..", ".xxxxxx.", "xxxxxxxx", ".xxxxxx.", "..xxxx.."],
  Imp: ["xx....xx", "xxx..xxx", ".xxxxxx.", ".xxxxxx.", "xx.xx.xx", "xxxxxxxx", ".xxxxxx.", "..xxxx.."],
};

export default function RoleSprite({
  roleName,
  size = 56,
  className = "",
}: RoleSpriteProps) {
  const rows = glyphs[roleName] ?? ["........", "..xxxx..", ".x....x.", "x.x..x.x", "x.x..x.x", ".x....x.", "..xxxx..", "........"];
  return (
    <svg
      role="img"
      aria-label={roleName + " pixel icon"}
      viewBox="0 0 12 12"
      width={size}
      height={size}
      className={className}
      shapeRendering="crispEdges"
      xmlns="http://www.w3.org/2000/svg"
    >
      <rect width="12" height="12" fill="#211d2b" />
      {rows.flatMap((row, y) =>
        [...row].map((pixel, x) =>
          pixel === "x" ? (
            <rect key={x + "-" + y} x={x + 2} y={y + 2} width="1" height="1" fill="#f0b64a" />
          ) : null,
        ),
      )}
    </svg>
  );
}
