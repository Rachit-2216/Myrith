export function Mark({ className = "" }: { className?: string }) {
  return (
    <svg
      className={className}
      width="30"
      height="32"
      viewBox="0 0 30 32"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M3 27V6l12 12L27 6v21M3 6l12 5L27 6M9 27V18l6 6 6-6v9"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="square"
      />
    </svg>
  );
}
export function Concept({
  children = "Interactive concept · synthetic data",
}: {
  children?: React.ReactNode;
}) {
  return (
    <span className="concept-label">
      <span aria-hidden="true">◈</span>
      {children}
    </span>
  );
}
