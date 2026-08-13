# Workflow Reference

## Start Local Stack

```bash
brew services start mysql
cd /Users/gaoxiangfeng/Desktop/clinical-quick-notes/server
npm start
```

Verify:

```bash
curl -s http://127.0.0.1:3008/api/health
curl -s http://127.0.0.1:3008/api/patients
```

## If Port 3008 Is Occupied

```bash
lsof -ti tcp:3008
kill <pid>
cd /Users/gaoxiangfeng/Desktop/clinical-quick-notes/server
npm start
```

## Check Tables

```bash
mysql -u root clinical_quick_notes -e "SHOW TABLES;"
mysql -u root clinical_quick_notes -e "DESC clinical_patients; DESC clinical_todos; DESC users;"
```

## Remove Demo Data

Delete demo records:

```bash
mysql -u root clinical_quick_notes -e "DELETE FROM clinical_patients WHERE id IN ('p-001','p-002');"
```

Then make sure `utils/store.js` has:

```js
const seedPatients = [];
```

Regenerate export if `clinical_quick_notes.sql` exists:

```bash
mysqldump -u root --databases clinical_quick_notes --result-file=/Users/gaoxiangfeng/Desktop/clinical-quick-notes/clinical_quick_notes.sql
```

## Migrate Old Tables To New Clinical Tables

Use only if old `patients` and `todos` tables exist:

```sql
INSERT INTO clinical_patients (id, user_id, bed_no, patient_name, diagnosis, sort_order, created_at, updated_at)
SELECT id, NULL, bed_no, name, diagnosis, sort_order, updated_at, updated_at
FROM patients
ON DUPLICATE KEY UPDATE
  bed_no = VALUES(bed_no),
  patient_name = VALUES(patient_name),
  diagnosis = VALUES(diagnosis),
  sort_order = VALUES(sort_order),
  updated_at = VALUES(updated_at);

INSERT INTO clinical_todos (id, patient_id, title, priority, done, sort_order, created_at, updated_at)
SELECT id, patient_id, title, priority, done, sort_order, created_at, created_at
FROM todos
ON DUPLICATE KEY UPDATE
  title = VALUES(title),
  priority = VALUES(priority),
  done = VALUES(done),
  sort_order = VALUES(sort_order),
  updated_at = VALUES(updated_at);
```

Then update API SQL from `patients/todos` to `clinical_patients/clinical_todos`, verify `/api/patients`, and only then:

```sql
DROP TABLE IF EXISTS todos;
DROP TABLE IF EXISTS patients;
```

## API SQL Mapping

When editing `server/index.js`, remember:

```text
clinical_patients.patient_name maps to API response name
clinical_patients.bed_no maps to API response bedNo
clinical_todos.done maps to Boolean(todo.done)
```

New inserts into clinical tables must provide required timestamps:

```sql
clinical_patients: created_at, updated_at
clinical_todos: created_at, updated_at
```
