import text from "@/components/ui/Typography.module.css";
export default function AbilityNote({ ability }: { ability: string }) {
  if (!ability.includes("*")) return null;
  return <p className={text.hint}>* Any night except the first.</p>;
}
