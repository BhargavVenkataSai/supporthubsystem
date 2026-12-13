export default function RatingStars({ value, onChange, readOnly = false }) {
  if (readOnly) return <p className="font-semibold text-secondary-deep">{value} of 5 stars</p>;
  return (
    <fieldset>
      <legend className="label">Rating</legend>
      <div className="flex flex-wrap gap-2">
        {[1, 2, 3, 4, 5].map((n) => (
          <label key={n} className="btn btn-outline has-checked:bg-accent">
            <input type="radio" name="stars" aria-label={n + (n === 1 ? " star" : " stars")} required checked={value === n} onChange={() => onChange(n)} />
            {n}<span aria-hidden="true">★</span>
            <span className="sr-only">{n === 1 ? "star" : "stars"}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
