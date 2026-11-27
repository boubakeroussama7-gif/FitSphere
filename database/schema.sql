-- ==============================================================================
-- FitSphere — Database Schema (PostgreSQL 14+)
-- Tables: users, trainers, membership_plans, subscriptions, gym_classes,
--         bookings, payments  (+ sessions: server-side login sessions)
--
-- The script is idempotent: it can be run repeatedly without error.
-- It is executed automatically by the API on first start (api/_lib/migrate.js)
-- and can also be run by hand:  psql "$DATABASE_URL" -f database/schema.sql
-- ==============================================================================

BEGIN;

-- ------------------------------------------------------------------------------
-- 1. users — administrator and member accounts
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
    id              BIGSERIAL PRIMARY KEY,
    full_name       VARCHAR(100) NOT NULL,
    email           VARCHAR(150) NOT NULL UNIQUE,
    password        VARCHAR(255) NOT NULL,                -- BCrypt hash, never plaintext
    phone           VARCHAR(20),
    role            VARCHAR(10)  NOT NULL CHECK (role IN ('ADMIN', 'MEMBER')),
    account_status  VARCHAR(10)  NOT NULL DEFAULT 'ACTIVE'
                    CHECK (account_status IN ('ACTIVE', 'INACTIVE')),
    created_at      TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_users_role ON users (role);

-- ------------------------------------------------------------------------------
-- 2. trainers
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS trainers (
    id              BIGSERIAL PRIMARY KEY,
    full_name       VARCHAR(100) NOT NULL,
    specialization  VARCHAR(100) NOT NULL,
    phone           VARCHAR(20),
    email           VARCHAR(150) UNIQUE,
    is_active       BOOLEAN      NOT NULL DEFAULT TRUE
);

-- ------------------------------------------------------------------------------
-- 3. membership_plans
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS membership_plans (
    id              BIGSERIAL PRIMARY KEY,
    name            VARCHAR(100)  NOT NULL UNIQUE,
    duration_months INT           NOT NULL CHECK (duration_months > 0),
    price           NUMERIC(10,2) NOT NULL CHECK (price >= 0),
    description     TEXT,
    is_active       BOOLEAN       NOT NULL DEFAULT TRUE
);

-- ------------------------------------------------------------------------------
-- 4. subscriptions — one member can hold many over time (history preserved)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS subscriptions (
    id          BIGSERIAL PRIMARY KEY,
    user_id     BIGINT      NOT NULL REFERENCES users(id)            ON DELETE RESTRICT,
    plan_id     BIGINT      NOT NULL REFERENCES membership_plans(id) ON DELETE RESTRICT,
    start_date  DATE        NOT NULL,
    end_date    DATE        NOT NULL,
    status      VARCHAR(10) NOT NULL DEFAULT 'ACTIVE'
                CHECK (status IN ('ACTIVE', 'EXPIRED', 'CANCELLED')),
    created_at  TIMESTAMP   NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_subscription_dates CHECK (end_date >= start_date)
);

CREATE INDEX IF NOT EXISTS idx_subscriptions_user_id ON subscriptions (user_id);
CREATE INDEX IF NOT EXISTS idx_subscriptions_plan_id ON subscriptions (plan_id);
CREATE INDEX IF NOT EXISTS idx_subscriptions_status  ON subscriptions (status);

-- ------------------------------------------------------------------------------
-- 5. gym_classes
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS gym_classes (
    id          BIGSERIAL PRIMARY KEY,
    name        VARCHAR(100) NOT NULL,
    description TEXT,
    trainer_id  BIGINT       NOT NULL REFERENCES trainers(id) ON DELETE RESTRICT,
    class_date  DATE         NOT NULL,
    start_time  TIME         NOT NULL,
    end_time    TIME         NOT NULL,
    capacity    INT          NOT NULL CHECK (capacity > 0),
    status      VARCHAR(10)  NOT NULL DEFAULT 'SCHEDULED'
                CHECK (status IN ('SCHEDULED', 'CANCELLED', 'COMPLETED')),
    created_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_class_times CHECK (end_time > start_time)
);

CREATE INDEX IF NOT EXISTS idx_gym_classes_trainer_id ON gym_classes (trainer_id);
CREATE INDEX IF NOT EXISTS idx_gym_classes_class_date ON gym_classes (class_date);

-- ------------------------------------------------------------------------------
-- 6. bookings — NO unique (user_id, class_id): cancelled bookings stay as history.
--    The API prevents two active (BOOKED) rows per member/class inside a
--    transaction that locks the class row first (SELECT ... FOR UPDATE).
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS bookings (
    id           BIGSERIAL PRIMARY KEY,
    user_id      BIGINT      NOT NULL REFERENCES users(id)       ON DELETE RESTRICT,
    class_id     BIGINT      NOT NULL REFERENCES gym_classes(id) ON DELETE RESTRICT,
    booking_date TIMESTAMP   NOT NULL DEFAULT CURRENT_TIMESTAMP,
    status       VARCHAR(10) NOT NULL DEFAULT 'BOOKED'
                 CHECK (status IN ('BOOKED', 'CANCELLED'))
);

CREATE INDEX IF NOT EXISTS idx_bookings_user_id  ON bookings (user_id);
CREATE INDEX IF NOT EXISTS idx_bookings_class_id ON bookings (class_id);
CREATE INDEX IF NOT EXISTS idx_bookings_status   ON bookings (status);

-- ------------------------------------------------------------------------------
-- 7. payments — manual, in-person payments. Exactly one per subscription.
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS payments (
    id              BIGSERIAL PRIMARY KEY,
    user_id         BIGINT        NOT NULL REFERENCES users(id)         ON DELETE RESTRICT,
    subscription_id BIGINT        NOT NULL UNIQUE REFERENCES subscriptions(id) ON DELETE RESTRICT,
    amount          NUMERIC(10,2) NOT NULL CHECK (amount >= 0),
    payment_date    DATE          NOT NULL,
    payment_status  VARCHAR(10)   NOT NULL DEFAULT 'PAID'
                    CHECK (payment_status IN ('PAID', 'CANCELLED')),
    created_at      TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_payments_user_id ON payments (user_id);

-- ------------------------------------------------------------------------------
-- 8. sessions — server-side HTTP sessions (the serverless replacement for an
--    in-memory HttpSession). The browser only holds an opaque, HttpOnly cookie.
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS sessions (
    id          VARCHAR(64) PRIMARY KEY,
    user_id     BIGINT      NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at  TIMESTAMP   NOT NULL DEFAULT CURRENT_TIMESTAMP,
    expires_at  TIMESTAMP   NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_sessions_user_id    ON sessions (user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON sessions (expires_at);

COMMIT;
