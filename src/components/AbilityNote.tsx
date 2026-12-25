export default function AbilityNote({ ability }: { ability: string }) {
  if (!ability.includes("*")) return null;
  return <p className="field-help">* Any night except the first.</p>;
}
