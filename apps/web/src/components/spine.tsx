const GLAZES = ["celadon", "indigo", "plum", "iron", "moss", "slate"];

// The colour comes from the novel's id, so a novel always keeps the same one.
function glazeFor(id: string) {
  let sum = 0;
  for (const char of id) sum = (sum * 31 + char.charCodeAt(0)) % 9973;
  return GLAZES[sum % GLAZES.length];
}

type Props = { id: string; title: string; size?: "small" | "normal" | "large" };

export function Spine({ id, title, size = "normal" }: Props) {
  const classes = ["spine"];
  if (size !== "normal") classes.push(`spine-${size}`);
  if (title.length > 10 && size !== "small") classes.push("spine-long");
  const style = { "--glaze": `var(--glaze-${glazeFor(id)})` } as React.CSSProperties;
  return (
    <div className={classes.join(" ")} style={style} aria-hidden="true">
      <span lang="zh">{title}</span>
    </div>
  );
}
