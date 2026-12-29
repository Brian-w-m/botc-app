"use client";

import { useState } from "react";
import Link from "next/link";
import { BookOpen, ChevronDown } from "lucide-react";
import { buttonClassName } from "@/components/ui/Button";
import { scriptOptions } from "@/lib/games/script-options";
import styles from "./ScriptMenu.module.css";

export default function ScriptMenu() {
  const [opensRight, setOpensRight] = useState(false);

  return (
    <details className={styles.menu}>
      <summary
        className={buttonClassName({
          variant: "secondary",
          size: "small",
          className: styles.trigger,
        })}
        aria-label="Browse scripts"
        onClick={(event) => {
          const { left, right } = event.currentTarget.getBoundingClientRect();
          setOpensRight(left + right < window.innerWidth);
        }}
      >
        <BookOpen size={18} aria-hidden="true" />
        Scripts
        <ChevronDown size={18} aria-hidden="true" />
      </summary>
      <ul
        className={`${styles.options} ${opensRight ? styles["options--right"] : ""}`}
      >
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
