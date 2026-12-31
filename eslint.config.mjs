import nextVitals from "eslint-config-next/core-web-vitals";
import nextTypeScript from "eslint-config-next/typescript";
import eslintConfigPrettier from "eslint-config-prettier/flat";

const config = [
  { ignores: [".next/**", "out/**", "build/**", "next-env.d.ts"] },
  ...nextVitals,
  ...nextTypeScript,
  // Keep existing effects visible during the Next 16 migration.
  {
    files: [
      "src/app/room/\\[code\\]/play/page.tsx",
      "src/components/{JoinRoomForm,SavedSeatPicker}.tsx",
      "src/hooks/{useCountdown,useGame,useLobby,usePrivateRole}.ts",
    ],
    rules: { "react-hooks/set-state-in-effect": "warn" },
  },
  eslintConfigPrettier,
];

export default config;
