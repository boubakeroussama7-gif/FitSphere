import { useAsync } from "../../../hooks/useAsync.js";
import { trainerService } from "../../../services/trainerService.js";
import { PageLoader } from "../../../components/common/Loading.jsx";
import EmptyState, { ErrorState } from "../../../components/common/EmptyState.jsx";
import { initials } from "../../../utils/format.js";

export default function TrainersPage() {
  const { data, loading, error, reload } = useAsync(() => trainerService.list(), []);

  return (
    <div className="container page">
      <header className="page-head">
        <h1>Trainers</h1>
        <p>The people who run the classes. Each one has a specialty; pick classes by the coaching you want.</p>
      </header>
      {loading && <PageLoader />}
      {error && <ErrorState error={error} onRetry={reload} />}
      {data && data.length === 0 && <EmptyState title="No trainers listed yet" />}
      {data && data.length > 0 && (
        <div className="trainer-grid">
          {data.map((t) => (
            <article key={t.id} className="trainer-card">
              <span className="avatar avatar-xl" aria-hidden="true">{initials(t.fullName)}</span>
              <h2>{t.fullName}</h2>
              <p className="trainer-spec">{t.specialization}</p>
              <dl className="trainer-contact">
                {t.email && (
                  <div>
                    <dt>Email</dt>
                    <dd><a href={`mailto:${t.email}`}>{t.email}</a></dd>
                  </div>
                )}
                {t.phone && (
                  <div>
                    <dt>Phone</dt>
                    <dd>{t.phone}</dd>
                  </div>
                )}
              </dl>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
