-- Planning schema outline. Not an approved migration.
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE tenants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  timezone text NOT NULL DEFAULT 'Asia/Dhaka',
  currency char(3) NOT NULL DEFAULT 'BDT',
  status text NOT NULL CHECK (status IN ('pending','active','suspended','terminated')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE identities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  subject text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE campuses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id),
  name text NOT NULL,
  UNIQUE (tenant_id, id)
);

CREATE TABLE memberships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id),
  identity_id uuid NOT NULL REFERENCES identities(id),
  campus_id uuid REFERENCES campuses(id),
  status text NOT NULL CHECK (status IN ('active','inactive','revoked')),
  UNIQUE (tenant_id, identity_id)
);

CREATE TABLE students (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id),
  campus_id uuid NOT NULL,
  student_number text NOT NULL,
  first_name text NOT NULL,
  last_name text,
  status text NOT NULL CHECK (status IN ('prospect','active','graduated','transferred','withdrawn')),
  UNIQUE (tenant_id, student_number),
  FOREIGN KEY (tenant_id, campus_id) REFERENCES campuses(tenant_id, id)
);

CREATE TABLE official_results (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id),
  student_id uuid NOT NULL,
  examination_id uuid NOT NULL,
  policy_id uuid NOT NULL,
  content jsonb NOT NULL,
  version integer NOT NULL CHECK (version >= 1),
  status text NOT NULL CHECK (status IN ('draft','approved','published','revoked')),
  published_at timestamptz,
  UNIQUE (tenant_id, student_id, examination_id, version),
  FOREIGN KEY (tenant_id, student_id) REFERENCES students(tenant_id, id)
);
