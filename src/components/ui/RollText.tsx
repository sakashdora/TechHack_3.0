/** Hover effect: the label rolls up and a copy rolls in from below. Purely visual; the text is read once. */
export function RollText({ children }: { children: string }) {
  return (
    <span className="roll" data-text={children}>
      <span className="roll-inner">{children}</span>
    </span>
  );
}
