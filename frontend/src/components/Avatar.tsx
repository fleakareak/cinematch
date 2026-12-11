import { initials } from "../lib/utils";

export function Avatar({
  name,
  color,
  size = "md",
}: {
  name: string;
  color: string;
  size?: "sm" | "md" | "lg";
}) {
  const classes = {
    sm: "h-8 w-8 text-[11px]",
    md: "h-10 w-10 text-sm",
    lg: "h-16 w-16 text-xl",
  }[size];
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-display font-bold text-black ring-2 ring-white/10 ${classes}`}
      style={{ background: `linear-gradient(135deg, ${color}, ${color}99)` }}
      title={name}
    >
      {initials(name)}
    </span>
  );
}
