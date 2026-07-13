-- Demo domain database for MockForge's "generate from database schema" mode.
-- A project-management (SaaS) schema chosen to exercise faithful introspection:
-- foreign keys (including a nullable one), several Postgres enum types, and a
-- many-to-many join table. This DB is only ever read (introspected) at mock
-- creation time; MockForge never writes to it.

CREATE TYPE user_role AS ENUM ('admin', 'member', 'viewer');
CREATE TYPE project_status AS ENUM ('active', 'archived');
CREATE TYPE task_status AS ENUM ('todo', 'in_progress', 'done');
CREATE TYPE task_priority AS ENUM ('low', 'medium', 'high');

CREATE TABLE users (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email      varchar(255) NOT NULL UNIQUE,
  full_name  varchar(120) NOT NULL,
  role       user_role NOT NULL DEFAULT 'member',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE projects (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name        varchar(120) NOT NULL,
  description text,
  owner_id    uuid NOT NULL REFERENCES users (id),
  status      project_status NOT NULL DEFAULT 'active',
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE tasks (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id  uuid NOT NULL REFERENCES projects (id),
  -- Nullable FK: an unassigned task is a real state we want reflected.
  assignee_id uuid REFERENCES users (id),
  title       varchar(200) NOT NULL,
  description text,
  status      task_status NOT NULL DEFAULT 'todo',
  priority    task_priority NOT NULL DEFAULT 'medium',
  due_date    date,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE comments (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id    uuid NOT NULL REFERENCES tasks (id),
  author_id  uuid NOT NULL REFERENCES users (id),
  body       text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE labels (
  id    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name  varchar(60) NOT NULL UNIQUE,
  color varchar(7) NOT NULL
);

-- Many-to-many between tasks and labels, composite primary key.
CREATE TABLE task_labels (
  task_id  uuid NOT NULL REFERENCES tasks (id),
  label_id uuid NOT NULL REFERENCES labels (id),
  PRIMARY KEY (task_id, label_id)
);

-- Seed data: enough related rows that a generated mock has realistic shape.
INSERT INTO users (id, email, full_name, role) VALUES
  ('11111111-1111-4111-8111-111111111111', 'ada@example.com',  'Ada Lovelace',    'admin'),
  ('22222222-2222-4222-8222-222222222222', 'grace@example.com', 'Grace Hopper',    'member'),
  ('33333333-3333-4333-8333-333333333333', 'alan@example.com',  'Alan Turing',     'member'),
  ('44444444-4444-4444-8444-444444444444', 'edsger@example.com','Edsger Dijkstra', 'viewer');

INSERT INTO projects (id, name, description, owner_id, status) VALUES
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Payments Revamp', 'Migrate billing to the new ledger', '11111111-1111-4111-8111-111111111111', 'active'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'Mobile App',      'iOS and Android launch',            '22222222-2222-4222-8222-222222222222', 'active'),
  ('cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'Legacy Cleanup',  'Retire the monolith',               '11111111-1111-4111-8111-111111111111', 'archived');

INSERT INTO tasks (id, project_id, assignee_id, title, description, status, priority, due_date) VALUES
  ('d1111111-0000-4000-8000-000000000001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '22222222-2222-4222-8222-222222222222', 'Design ledger schema', 'Double-entry model', 'in_progress', 'high',   '2026-08-15'),
  ('d1111111-0000-4000-8000-000000000002', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '33333333-3333-4333-8333-333333333333', 'Reconciliation job',  NULL,                'todo',        'medium', '2026-09-01'),
  ('d1111111-0000-4000-8000-000000000003', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', NULL,                                     'Set up CI',            'Fastlane pipeline', 'todo',        'low',    NULL),
  ('d1111111-0000-4000-8000-000000000004', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', '33333333-3333-4333-8333-333333333333', 'Push notifications',  NULL,                'done',        'medium', '2026-07-20');

INSERT INTO comments (task_id, author_id, body) VALUES
  ('d1111111-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'Let''s follow the standard double-entry approach.'),
  ('d1111111-0000-4000-8000-000000000001', '33333333-3333-4333-8333-333333333333', 'I can pair on the migration.'),
  ('d1111111-0000-4000-8000-000000000004', '22222222-2222-4222-8222-222222222222', 'Shipped in build 42.');

INSERT INTO labels (id, name, color) VALUES
  ('e0000000-0000-4000-8000-000000000001', 'backend',  '#2563eb'),
  ('e0000000-0000-4000-8000-000000000002', 'urgent',   '#dc2626'),
  ('e0000000-0000-4000-8000-000000000003', 'infra',    '#16a34a');

INSERT INTO task_labels (task_id, label_id) VALUES
  ('d1111111-0000-4000-8000-000000000001', 'e0000000-0000-4000-8000-000000000001'),
  ('d1111111-0000-4000-8000-000000000001', 'e0000000-0000-4000-8000-000000000002'),
  ('d1111111-0000-4000-8000-000000000003', 'e0000000-0000-4000-8000-000000000003');
