import { Link } from "react-router-dom";
import { useAsync } from "../../../hooks/useAsync.js";
import { classService } from "../../../services/classService.js";
import { planService } from "../../../services/planService.js";
import { trainerService } from "../../../services/trainerService.js";
import { formatTime, relativeDay, formatMoney, pluralize } from "../../../utils/format.js";
import { Icon } from "../../../components/common/Icons.jsx";

export default function HomePage() {
  const classes = useAsync(() => classService.list(), []);
  const plans = useAsync(() => planService.list(), []);
  const trainers = useAsync(() => trainerService.list(), []);

  const board = (classes.data || []).slice(0, 7);

  return (
    <>
      {/* Hero: the live board is the point of the page */}
      <section className="hero">
        <div className="container hero-grid">
          <div className="hero-copy">
            <p className="hero-kicker">University sports complex</p>
            <h1>
              Train between
              <br />
              lectures.
            </h1>
            <p className="hero-lead">
              One campus gym, open every day. Pick a plan at the reception desk, then book
              classes here before the seats go.
            </p>
            <div className="hero-actions">
              <Link to="/classes" className="btn btn-primary btn-lg">
                See the full schedule
              </Link>
              <Link to="/plans" className="btn btn-outline-light btn-lg">
                Membership plans
              </Link>
            </div>
            <dl className="hero-facts">
              <div>
                <dt>Open</dt>
                <dd>06:30 – 22:00</dd>
              </div>
              <div>
                <dt>Trainers</dt>
                <dd>{trainers.data ? trainers.data.length : "—"}</dd>
              </div>
              <div>
                <dt>From</dt>
                <dd>{plans.data?.length ? formatMoney(Math.min(...plans.data.map((p) => p.price))) : "—"}</dd>
              </div>
            </dl>
          </div>

          <div className="board" aria-labelledby="board-title">
            <div className="board-head">
              <h2 id="board-title">Next up</h2>
              <span className="board-live">
                <span className="board-dot" aria-hidden="true" />
                Live schedule
              </span>
            </div>
            {classes.loading && <p className="board-empty">Loading sessions…</p>}
            {classes.error && <p className="board-empty">The schedule is unavailable right now.</p>}
            {!classes.loading && !classes.error && board.length === 0 && (
              <p className="board-empty">No upcoming sessions have been scheduled yet.</p>
            )}
            {board.length > 0 && (
              <ol className="board-rows">
                {board.map((c) => {
                  const left = Math.max(c.capacity - c.activeBookingsCount, 0);
                  return (
                    <li key={c.id} className="board-row">
                      <span className="board-day">{relativeDay(c.classDate)}</span>
                      <span className="board-time">{formatTime(c.startTime)}</span>
                      <span className="board-name">
                        <span>{c.name}</span>
                        <small>{c.trainerName}</small>
                      </span>
                      <span className={`board-seats ${left === 0 ? "is-full" : left <= 3 ? "is-tight" : ""}`}>
                        {left === 0 ? "Full" : pluralize(left, "seat")}
                      </span>
                    </li>
                  );
                })}
              </ol>
            )}
            <Link to="/classes" className="board-more">
              Full schedule <Icon.Arrow />
            </Link>
          </div>
        </div>
      </section>

      {/* How it works — an actual sequence, hence the numbering */}
      <section className="section">
        <div className="container">
          <div className="section-head">
            <h2>How membership works</h2>
            <p>No online payments, no self-sign-up. Three steps, all of them simple.</p>
          </div>
          <ol className="steps">
            <li>
              <span className="step-num">1</span>
              <h3>Pay at the reception desk</h3>
              <p>Choose a plan and pay in cash or by card at the gym. The team checks the payment on the spot.</p>
            </li>
            <li>
              <span className="step-num">2</span>
              <h3>Get your login</h3>
              <p>Staff create your account and hand you an email and password. It works immediately.</p>
            </li>
            <li>
              <span className="step-num">3</span>
              <h3>Book classes online</h3>
              <p>Reserve a seat in any upcoming class while your subscription is valid, and cancel if plans change.</p>
            </li>
          </ol>
        </div>
      </section>

      {/* Plans */}
      <section className="section section-chalk">
        <div className="container">
          <div className="section-head section-head-row">
            <div>
              <h2>Membership plans</h2>
              <p>Every plan includes the gym floor and all scheduled classes.</p>
            </div>
            <Link to="/plans" className="btn btn-secondary">Compare plans</Link>
          </div>
          <div className="plan-grid">
            {(plans.data || []).map((p) => (
              <article key={p.id} className="plan">
                <h3>{p.name}</h3>
                <p className="plan-price">
                  <strong>{Number(p.price).toFixed(0)}</strong>
                  <span>TND · {pluralize(p.durationMonths, "month")}</span>
                </p>
                <p className="plan-desc">{p.description}</p>
                <p className="plan-per">≈ {formatMoney(p.price / p.durationMonths)} per month</p>
              </article>
            ))}
            {plans.loading && <p className="muted">Loading plans…</p>}
          </div>
        </div>
      </section>

      {/* Trainers teaser */}
      <section className="section">
        <div className="container">
          <div className="section-head section-head-row">
            <div>
              <h2>Coached, not just supervised</h2>
              <p>Every class is led by a trainer with a specialty. Meet the team.</p>
            </div>
            <Link to="/trainers" className="btn btn-secondary">All trainers</Link>
          </div>
          <div className="trainer-strip">
            {(trainers.data || []).slice(0, 4).map((t) => (
              <div key={t.id} className="trainer-chip">
                <span className="avatar avatar-lg" aria-hidden="true">{t.fullName.split(" ").map((w) => w[0]).slice(0, 2).join("")}</span>
                <div>
                  <strong>{t.fullName}</strong>
                  <span>{t.specialization}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="cta">
        <div className="container cta-inner">
          <h2>Already a member?</h2>
          <p>Log in to book your next class and check your subscription.</p>
          <Link to="/login" className="btn btn-primary btn-lg">Member login</Link>
        </div>
      </section>
    </>
  );
}
