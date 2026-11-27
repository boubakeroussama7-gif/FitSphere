import { Link } from "react-router-dom";
import { useAsync } from "../../../hooks/useAsync.js";
import { classService } from "../../../services/classService.js";
import Schedule from "../../../components/common/Schedule.jsx";
import { PageLoader } from "../../../components/common/Loading.jsx";
import EmptyState, { ErrorState } from "../../../components/common/EmptyState.jsx";
import { useAuth } from "../../../context/AuthContext.jsx";

export default function ClassesPage() {
  const { user } = useAuth();
  const { data, loading, error, reload } = useAsync(() => classService.list(), []);

  return (
    <div className="container page">
      <header className="page-head">
        <h1>Class schedule</h1>
        <p>
          Upcoming sessions for the next two weeks. Seats are limited and booked online by members.
          {!user && (
            <>
              {" "}
              <Link to="/login">Log in</Link> to book.
            </>
          )}
          {user?.role === "MEMBER" && (
            <>
              {" "}
              <Link to="/member/classes">Book from your member area</Link>.
            </>
          )}
        </p>
      </header>

      {loading && <PageLoader label="Loading the schedule…" />}
      {error && <ErrorState error={error} onRetry={reload} />}
      {data && data.length === 0 && (
        <EmptyState title="No classes scheduled yet">Check back soon — new sessions are added every week.</EmptyState>
      )}
      {data && data.length > 0 && <Schedule classes={data} />}
    </div>
  );
}
