import Link from "next/link";
import {
  getScriptOption,
  scriptOptions,
  TROUBLE_BREWING_RULESET_ID,
} from "@/lib/games/script-options";
import styles from "./ScriptMenu.module.css";

export default function ScriptMenu() {
  return (
    <details className={styles.menu}>
      <summary
        className={`status ${styles.trigger}`}
        aria-label="Browse scripts"
      >
        {getScriptOption(TROUBLE_BREWING_RULESET_ID).name}
        <span aria-hidden="true">▾</span>
      </summary>
      <ul className={styles.options}>
        {Object.entries(scriptOptions).map(([id, option]) => (
          <li key={id}>
            <Link href={`/scripts/${id}`} className={styles.option}>
              {option.name}
            </Link>
          </li>
        ))}
      </ul>
    </details>
  );
}
