-- ==============================================================================
-- FitSphere — Demo Seed Data (PostgreSQL)
-- Run ONCE on an empty database. The API runs it automatically the first time
-- it starts against an empty database (api/_lib/migrate.js).
--
-- Demo accounts (password shown in plaintext here ONLY for the demo):
--   Administrator : admin@fitsphere.com   / Admin123!
--   Members       : amira@fitsphere.com   / Member123!   (active subscription)
--                   youssef@fitsphere.com / Member123!   (active subscription)
--                   salma@fitsphere.com   / Member123!   (expired subscription)
--                   karim@fitsphere.com   / Member123!   (deactivated account)
-- Class dates are relative to the day the seed runs, so the schedule is
-- always populated with upcoming sessions.
-- ==============================================================================

BEGIN;

-- ------------------------------------------------------------------------------
-- Users (BCrypt, cost 10)
-- ------------------------------------------------------------------------------
INSERT INTO users (full_name, email, password, phone, role, account_status) VALUES
  ('Gym Administrator', 'admin@fitsphere.com',   '$2a$10$XzgCDEsamv/TQCez1TVBDuEm6RtiELqv8GoU9EEYOxYmvLlYinZeO', '71000000', 'ADMIN',  'ACTIVE'),
  ('Amira Ben Salah',   'amira@fitsphere.com',   '$2a$10$.9N2HvYH9jpVwzDYKdPmZ.t4mRWFmbd3uD8u0nHxIeylBt9Ntyyxm', '22111222', 'MEMBER', 'ACTIVE'),
  ('Youssef Trabelsi',  'youssef@fitsphere.com', '$2a$10$.9N2HvYH9jpVwzDYKdPmZ.t4mRWFmbd3uD8u0nHxIeylBt9Ntyyxm', '55333444', 'MEMBER', 'ACTIVE'),
  ('Salma Gharbi',      'salma@fitsphere.com',   '$2a$10$.9N2HvYH9jpVwzDYKdPmZ.t4mRWFmbd3uD8u0nHxIeylBt9Ntyyxm', '98555666', 'MEMBER', 'ACTIVE'),
  ('Karim Jlassi',      'karim@fitsphere.com',   '$2a$10$.9N2HvYH9jpVwzDYKdPmZ.t4mRWFmbd3uD8u0nHxIeylBt9Ntyyxm', '20777888', 'MEMBER', 'INACTIVE')
ON CONFLICT (email) DO NOTHING;

-- ------------------------------------------------------------------------------
-- Trainers
-- ------------------------------------------------------------------------------
INSERT INTO trainers (full_name, specialization, phone, email, is_active) VALUES
  ('Mehdi Khelifi',  'Strength & Conditioning', '24100100', 'mehdi@fitsphere.com',  TRUE),
  ('Ines Bouazizi',  'Yoga & Mobility',         '24100101', 'ines@fitsphere.com',   TRUE),
  ('Oussama Riahi',  'HIIT & Cardio',           '24100102', 'oussama@fitsphere.com',TRUE),
  ('Nour Chaabane',  'Pilates & Core',          '24100103', 'nour@fitsphere.com',   TRUE),
  ('Bilel Hamdi',    'Boxing Fundamentals',     '24100104', 'bilel@fitsphere.com',  FALSE)
ON CONFLICT (email) DO NOTHING;

-- ------------------------------------------------------------------------------
-- Membership plans (prices in TND)
-- ------------------------------------------------------------------------------
INSERT INTO membership_plans (name, duration_months, price, description, is_active) VALUES
  ('Monthly',        1,  80.00, 'Full access to the gym floor and all scheduled classes for one month.', TRUE),
  ('Quarterly',      3, 210.00, 'Three months of full access. Includes one fitness assessment with a trainer.', TRUE),
  ('Semester',       6, 390.00, 'Six months of full access, aligned with the academic semester.', TRUE),
  ('Summer Pass',    2, 140.00, 'Two-month pass offered during the summer break.', FALSE)
ON CONFLICT (name) DO NOTHING;

-- ------------------------------------------------------------------------------
-- Subscriptions + payments (one payment per subscription)
-- end_date = start_date + duration months - 1 day (inclusive range)
-- ------------------------------------------------------------------------------
-- Amira: active Quarterly, started 20 days ago
INSERT INTO subscriptions (user_id, plan_id, start_date, end_date, status)
SELECT u.id, p.id, CURRENT_DATE - 20, (CURRENT_DATE - 20) + INTERVAL '3 months' - INTERVAL '1 day', 'ACTIVE'
FROM users u, membership_plans p WHERE u.email = 'amira@fitsphere.com' AND p.name = 'Quarterly';

INSERT INTO payments (user_id, subscription_id, amount, payment_date, payment_status)
SELECT s.user_id, s.id, 210.00, s.start_date, 'PAID'
FROM subscriptions s JOIN users u ON u.id = s.user_id WHERE u.email = 'amira@fitsphere.com';

-- Youssef: active Monthly, started 5 days ago
INSERT INTO subscriptions (user_id, plan_id, start_date, end_date, status)
SELECT u.id, p.id, CURRENT_DATE - 5, (CURRENT_DATE - 5) + INTERVAL '1 month' - INTERVAL '1 day', 'ACTIVE'
FROM users u, membership_plans p WHERE u.email = 'youssef@fitsphere.com' AND p.name = 'Monthly';

INSERT INTO payments (user_id, subscription_id, amount, payment_date, payment_status)
SELECT s.user_id, s.id, 80.00, s.start_date, 'PAID'
FROM subscriptions s JOIN users u ON u.id = s.user_id WHERE u.email = 'youssef@fitsphere.com';

-- Salma: Monthly that ended 10 days ago (still stored as ACTIVE -> dynamically expired)
INSERT INTO subscriptions (user_id, plan_id, start_date, end_date, status)
SELECT u.id, p.id, CURRENT_DATE - 40, (CURRENT_DATE - 40) + INTERVAL '1 month' - INTERVAL '1 day', 'ACTIVE'
FROM users u, membership_plans p WHERE u.email = 'salma@fitsphere.com' AND p.name = 'Monthly';

INSERT INTO payments (user_id, subscription_id, amount, payment_date, payment_status)
SELECT s.user_id, s.id, 80.00, s.start_date, 'PAID'
FROM subscriptions s JOIN users u ON u.id = s.user_id WHERE u.email = 'salma@fitsphere.com';

-- Karim: old Semester subscription, cancelled by the admin
INSERT INTO subscriptions (user_id, plan_id, start_date, end_date, status)
SELECT u.id, p.id, CURRENT_DATE - 120, (CURRENT_DATE - 120) + INTERVAL '6 months' - INTERVAL '1 day', 'CANCELLED'
FROM users u, membership_plans p WHERE u.email = 'karim@fitsphere.com' AND p.name = 'Semester';

INSERT INTO payments (user_id, subscription_id, amount, payment_date, payment_status)
SELECT s.user_id, s.id, 390.00, s.start_date, 'PAID'
FROM subscriptions s JOIN users u ON u.id = s.user_id WHERE u.email = 'karim@fitsphere.com';

-- ------------------------------------------------------------------------------
-- Gym classes (relative to today)
-- ------------------------------------------------------------------------------
INSERT INTO gym_classes (name, description, trainer_id, class_date, start_time, end_time, capacity, status)
SELECT c.name, c.description, t.id, CURRENT_DATE + c.day_offset, c.start_time::time, c.end_time::time, c.capacity, c.status
FROM (VALUES
  ('Morning HIIT',        'High-intensity intervals to start the day. All levels welcome.',          'oussama@fitsphere.com', 1, '07:30', '08:30', 20, 'SCHEDULED'),
  ('Sunrise Yoga',        'Slow flow and breathing to loosen up before lectures.',                   'ines@fitsphere.com',    1, '08:45', '09:45', 18, 'SCHEDULED'),
  ('Strength Basics',     'Barbell fundamentals: squat, hinge, press. Technique first.',             'mehdi@fitsphere.com',   2, '17:00', '18:00', 12, 'SCHEDULED'),
  ('Core & Pilates',      'Mat work focused on posture, stability and deep core strength.',          'nour@fitsphere.com',    2, '18:15', '19:15', 16, 'SCHEDULED'),
  ('Lunch Express HIIT',  '30 minutes of work, no equipment, back at your desk by one.',             'oussama@fitsphere.com', 3, '12:30', '13:00', 15, 'SCHEDULED'),
  ('Evening Power Yoga',  'Vinyasa flow focusing on balance and mobility.',                          'ines@fitsphere.com',    3, '18:00', '19:00', 18, 'SCHEDULED'),
  ('Olympic Lifting',     'Clean and snatch progressions. Prior strength experience recommended.',   'mehdi@fitsphere.com',   4, '17:30', '19:00',  8, 'SCHEDULED'),
  ('Weekend Bootcamp',    'Outdoor-style circuit on the track. Bring water.',                        'oussama@fitsphere.com', 6, '10:00', '11:15', 25, 'SCHEDULED'),
  ('Mobility Reset',      'Full-body stretching and foam rolling for recovery.',                     'nour@fitsphere.com',    7, '11:30', '12:15', 20, 'SCHEDULED'),
  ('Strength Basics',     'Barbell fundamentals: squat, hinge, press. Technique first.',             'mehdi@fitsphere.com',   9, '17:00', '18:00', 12, 'SCHEDULED'),
  ('Morning HIIT',        'High-intensity intervals to start the day. All levels welcome.',          'oussama@fitsphere.com', 8, '07:30', '08:30', 20, 'SCHEDULED'),
  ('Boxing Conditioning', 'Pad work and footwork drills.',                                           'bilel@fitsphere.com',  -3, '18:00', '19:00', 14, 'COMPLETED'),
  ('Sunrise Yoga',        'Slow flow and breathing to loosen up before lectures.',                   'ines@fitsphere.com',   -1, '08:45', '09:45', 18, 'COMPLETED'),
  ('Spin Class',          'Cancelled: bike maintenance.',                                            'oussama@fitsphere.com', 5, '19:00', '20:00', 10, 'CANCELLED')
) AS c(name, description, trainer_email, day_offset, start_time, end_time, capacity, status)
JOIN trainers t ON t.email = c.trainer_email;

-- ------------------------------------------------------------------------------
-- Bookings (history included: one cancelled, one for a completed class)
-- ------------------------------------------------------------------------------
INSERT INTO bookings (user_id, class_id, status)
SELECT u.id, g.id, 'BOOKED'
FROM users u, gym_classes g
WHERE u.email = 'amira@fitsphere.com' AND g.name = 'Morning HIIT' AND g.class_date = CURRENT_DATE + 1;

INSERT INTO bookings (user_id, class_id, status)
SELECT u.id, g.id, 'BOOKED'
FROM users u, gym_classes g
WHERE u.email = 'amira@fitsphere.com' AND g.name = 'Core & Pilates';

INSERT INTO bookings (user_id, class_id, status)
SELECT u.id, g.id, 'CANCELLED'
FROM users u, gym_classes g
WHERE u.email = 'amira@fitsphere.com' AND g.name = 'Evening Power Yoga';

INSERT INTO bookings (user_id, class_id, status)
SELECT u.id, g.id, 'BOOKED'
FROM users u, gym_classes g
WHERE u.email = 'youssef@fitsphere.com' AND g.name = 'Strength Basics' AND g.class_date = CURRENT_DATE + 2;

INSERT INTO bookings (user_id, class_id, status)
SELECT u.id, g.id, 'BOOKED'
FROM users u, gym_classes g
WHERE u.email = 'youssef@fitsphere.com' AND g.name = 'Sunrise Yoga' AND g.class_date = CURRENT_DATE - 1;

INSERT INTO bookings (user_id, class_id, status)
SELECT u.id, g.id, 'BOOKED'
FROM users u, gym_classes g
WHERE u.email = 'salma@fitsphere.com' AND g.name = 'Boxing Conditioning';

COMMIT;
