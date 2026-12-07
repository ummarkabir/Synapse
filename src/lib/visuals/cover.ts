/**
 * Font size for a placeholder cover title inside a device frame.
 *
 * Sized in container query units so it scales with the frame rather than the viewport,
 * and reduced for long words so no single word is wider than `fit` (a fraction of the
 * frame's width). Never larger than `cap` cqw or `max`.
 */
export function coverTitleSize(title: string, { fit, cap, max }: { fit: number; cap: number; max: string }) {
  const longest = Math.max(1, ...title.split(/\s+/).map((word) => word.length));
  // Display face at tight tracking averages about 0.58em per character.
  const cqw = Math.min(cap, (fit * 100) / (0.58 * longest));
  return `min(${max}, ${cqw.toFixed(2)}cqw)`;
}
