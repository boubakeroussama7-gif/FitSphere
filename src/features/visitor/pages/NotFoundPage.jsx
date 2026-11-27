import { Link } from "react-router-dom";

export default function NotFoundPage() {
  return (
    <div className="container page page-center">
      <p className="hero-kicker">404</p>
      <h1>That page doesn't exist</h1>
      <p className="muted">The link may be old or mistyped.</p>
      <Link to="/" className="btn btn-primary">Back to the homepage</Link>
    </div>
  );
}
