const GLAZES = ["celadon", "indigo", "plum", "iron", "moss", "slate"];

// The colour comes from the novel's id, so a novel always keeps the same one.
function glazeFor(id: string) {
  let sum = 0;
  for (const char of id) sum = (sum * 31 + char.charCodeAt(0)) % 9973;
  return GLAZES[sum % GLAZES.length];
}

type Props = { id: string; title: string; size?: "small" | "normal" | "large"; cover?: string | null };

export function Spine({ id, title, size = "normal", cover }: Props) {
  const classes = ["spine"];
  if (size !== "normal") classes.push(`spine-${size}`);
  // English titles read across the cover; Chinese ones stand upright.
  if (!/\p{Script=Han}/u.test(title)) classes.push("spine-latin");
  else if (title.length > 10 && size !== "small") classes.push("spine-long");
  if (cover) {
    return (
      <div className={`${classes.join(" ")} spine-cover`} aria-hidden="true">
        {/* A small private picture served by our own API, so next/image adds nothing. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={cover} alt="" />
      </div>
    );
  }
  const style = { "--glaze": `var(--glaze-${glazeFor(id)})` } as React.CSSProperties;
  return (
    <div className={classes.join(" ")} style={style} aria-hidden="true">
      <span lang="zh">{title}</span>
    </div>
  );
}
