# Schema Reference

Database: `clinical_quick_notes`

## users

```sql
CREATE TABLE users (
  id VARCHAR(64) NOT NULL PRIMARY KEY,
  name VARCHAR(80) NOT NULL,
  phone VARCHAR(32) NOT NULL,
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL,
  UNIQUE KEY uk_users_phone (phone)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

Notes:

- `id` is a non-autoincrement business ID for future sharding.
- `phone` is unique.
- Timestamps are millisecond epoch values.

## clinical_patients

```sql
CREATE TABLE clinical_patients (
  id VARCHAR(64) NOT NULL PRIMARY KEY,
  user_id VARCHAR(64) NULL,
  bed_no VARCHAR(32) NOT NULL,
  patient_name VARCHAR(80) NOT NULL,
  diagnosis VARCHAR(255) DEFAULT '',
  sort_order INT NOT NULL DEFAULT 0,
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL,
  INDEX idx_clinical_patients_user_sort (user_id, sort_order),
  INDEX idx_clinical_patients_bed_no (bed_no)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

Maps to miniapp fields:

```text
id            -> patient.id
bed_no        -> patient.bedNo
patient_name  -> patient.name
diagnosis     -> patient.diagnosis
sort_order    -> drag ordering
updated_at    -> patient.updatedAt
```

## clinical_todos

```sql
CREATE TABLE clinical_todos (
  id VARCHAR(64) NOT NULL PRIMARY KEY,
  patient_id VARCHAR(64) NOT NULL,
  title VARCHAR(255) NOT NULL,
  priority ENUM('normal','high','urgent') NOT NULL DEFAULT 'normal',
  due_time VARCHAR(32) NOT NULL DEFAULT '',
  done TINYINT(1) NOT NULL DEFAULT 0,
  sort_order INT NOT NULL DEFAULT 0,
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL,
  INDEX idx_clinical_todos_patient_sort (patient_id, sort_order),
  INDEX idx_clinical_todos_done_priority (done, priority),
  CONSTRAINT fk_clinical_todos_patient FOREIGN KEY (patient_id) REFERENCES clinical_patients(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

Maps to miniapp fields:

```text
id          -> todo.id
patient_id  -> owning patient
title       -> todo.title
priority    -> todo.priority: normal/high/urgent
due_time    -> todo.dueTime optional display/edit time text
done        -> todo.done boolean
sort_order  -> drag ordering
created_at  -> todo.createdAt
```

## ID Pattern

Current local API uses:

```js
`${prefix}-${Date.now()}-${Math.floor(Math.random() * 10000)}`
```

Examples:

```text
p-1782735136992-6580
t-1782735152136-6143
```

This is acceptable for local MVP. For production or distributed writes, prefer Snowflake ID, UUIDv7, ULID, or a server-side ID service.
