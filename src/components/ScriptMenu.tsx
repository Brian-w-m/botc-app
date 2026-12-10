import Link from "next/link";
import { scriptOptions } from "@/lib/games/script-options";
import styles from "./ScriptMenu.module.css";

export default function ScriptMenu() {
  return (
    <details className={styles.menu}>
      <summary
        className={`status ${styles.trigger}`}
        aria-label="Browse scripts"
      >
        Scripts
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
