export default function Mark({
  className = "",
  size = 9,
}: {
  className?: string;
  size?: number;
}) {
  return (
    <span
      aria-hidden="true"
      className={`inline-block shrink-0 bg-red ${className}`}
      style={{ width: size, height: size }}
    />
  );
}
