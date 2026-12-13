import { Link } from "react-router-dom";

export default function Pagination({ page, count, pageLink, name }) {
  const pages = Math.ceil(count / 10);
  if (pages < 2) return null;
  return (
    <nav aria-label={name} className="mt-5 flex flex-wrap items-center justify-between gap-2 text-sm">
      {page > 1 ? <Link className="btn btn-outline" to={pageLink(page - 1)}>Previous</Link> : <span />}
      <span className="tabular-nums">Page {page} of {pages}</span>
      {page < pages ? <Link className="btn btn-outline" to={pageLink(page + 1)}>Next</Link> : <span />}
    </nav>
  );
}
