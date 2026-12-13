// Ambient, blurred colour washes. Purely decorative.
const SHAPES = [
  "60% 40% 30% 70% / 60% 30% 70% 40%",
  "30% 70% 70% 30% / 30% 30% 70% 70%",
  "40% 60% 60% 40% / 60% 40% 60% 40%",
  "70% 30% 50% 50% / 40% 60% 40% 60%",
];

const TONES = {
  moss: "bg-primary/20",
  clay: "bg-secondary/20",
  sand: "bg-accent/60",
};

export default function Blob({ shapeIndex = 0, tone = "moss", className = "" }) {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute blur-3xl ${TONES[tone]} ${className}`}
      style={{ borderRadius: SHAPES[shapeIndex % SHAPES.length] }}
    />
  );
}
