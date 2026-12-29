import { LoaderCircle } from "lucide-react";
import styles from "./Spinner.module.css";

export function Spinner() {
  return <LoaderCircle className={styles.spinner} size={18} />;
}
