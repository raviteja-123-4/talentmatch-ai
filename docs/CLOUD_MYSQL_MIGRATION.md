# Cloud MySQL Deployment & Migration Guide — TalentMatch AI

> **Target Engine**: MySQL 8.0+ (local verified on `8.0.39`, InnoDB, `utf8mb4_unicode_ci`)  
> **Backend Driver**: `SQLAlchemy>=2.0.0` + `PyMySQL>=1.1.0` + `cryptography>=42.0.0`

---

## 1. Required Cloud MySQL Version & Provider Compatibility

- **Minimum Recommended Version**: **MySQL 8.0.x** (matching local `8.0.39` verified behavior).
- **Character Set & Engine**: `utf8mb4` / `utf8mb4_unicode_ci`, `InnoDB` engine (required for foreign-key cascades `ON DELETE CASCADE` / `ON DELETE SET NULL` across all 13 tables).
- **Compatible Providers**: Aiven for MySQL, Railway MySQL, AWS RDS (MySQL 8.0), Azure Database for MySQL, DigitalOcean Managed MySQL, Google Cloud SQL (MySQL 8.0).
- **Note on PlanetScale / Vitess**: Avoid PlanetScale free/default Vitess mode unless foreign-key constraints are explicitly supported, because `database_schema.sql` and `models.py` enforce 14 relational foreign-key constraints.

---

## 2. Database & Least-Privilege User Creation SQL

Run these statements as your cloud MySQL admin user (replace placeholders before executing):

```sql
-- 1. Create the application database with full UTF-8 support
CREATE DATABASE IF NOT EXISTS ai_recruitment_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

-- 2. Create a dedicated least-privilege application user (never use root in production)
CREATE USER IF NOT EXISTS 'talentmatch_app'@'%'
  IDENTIFIED BY '<STRONG_RANDOM_DB_PASSWORD>';

-- 3. Grant scoped privileges only on ai_recruitment_db
GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, INDEX, REFERENCES
  ON ai_recruitment_db.*
  TO 'talentmatch_app'@'%';

FLUSH PRIVILEGES;
```

> If you enforce SSL at the MySQL account level:
> ```sql
> ALTER USER 'talentmatch_app'@'%' REQUIRE SSL;
> ```

---

## 3. Secure Connection & SSL/TLS Configuration

Configure these environment variables on your production backend (Render):

```env
FLASK_ENV=production
ENABLE_DEMO_LOGIN=false
AUTO_CREATE_TABLES=false
RUN_SEED_ON_BOOT=false

# Format required by SQLAlchemy + PyMySQL:
DATABASE_URL=mysql+pymysql://talentmatch_app:<URL_ENCODED_PASSWORD>@<CLOUD_MYSQL_HOST>:<PORT>/ai_recruitment_db?charset=utf8mb4

# Recommended for SSL/TLS cloud MySQL (download CA bundle from your DB provider):
MYSQL_SSL_CA=/etc/ssl/certs/ca-certificates.crt

# SQLAlchemy pool tuning for serverless/PaaS MySQL:
DB_POOL_SIZE=5
DB_MAX_OVERFLOW=10
DB_POOL_RECYCLE=280
DB_POOL_TIMEOUT=30
```

### Important `DATABASE_URL` Notes
- Percent-encode special characters (`@`, `:`, `/`, `#`, `%`, `?`) in the database password before placing it in `DATABASE_URL`.
- Do **not** append `?ssl-mode=REQUIRED` directly onto a `PyMySQL` URL (PyMySQL raises `TypeError` on unknown `ssl-mode` query args). Instead, omit `?ssl-mode=...` from the URL and supply `MYSQL_SSL_CA=/path/to/ca.pem` so `config.py` passes `connect_args={"ssl": {"ca": ...}}` cleanly.
- Keep `AUTO_CREATE_TABLES=false` and `RUN_SEED_ON_BOOT=false` in production so Gunicorn worker startup never modifies schema or attempts boot-time seeding.

---

## 4. Recommended Migration Setup (Flask-Migrate / Alembic)

Currently `Flask-Migrate` is not installed (`alembic` is present as a transitive dependency, and schema creation uses `database_schema.sql` or `db.create_all()`). For safe future schema evolution without dropping or resetting existing production data:

1. Add `Flask-Migrate>=4.0.7` to `backend/requirements.txt` and wire `Migrate(app, db)` in `backend/app.py`.
2. Initialize migrations locally once:
   ```bash
   flask db init
   ```
3. On an already-populated database, **baseline first** (`flask db stamp head`) or generate the initial revision and review every `op.create_table` / `op.alter_column` carefully before applying.
4. For future model changes:
   ```bash
   flask db migrate -m "describe change"
   flask db upgrade
   ```
5. Avoid running destructive `DROP` or unreviewed `ALTER` migrations in Gunicorn startup; run `flask db upgrade` as a dedicated pre-deploy command or release step.

---

## 5. Initial Schema Load vs Backup & Restore Procedure

Because `backend/database_schema.sql` includes `LONGTEXT` for `resumes.raw_text` and `jobs.description` plus secondary performance indexes (`idx_users_role`, `idx_jobs_active`, `idx_app_status`, `idx_match_score`, `idx_notif_user_read`, `idx_log_created`), initialize a fresh cloud MySQL database from `database_schema.sql` rather than `db.create_all()`.

### Backup Local Database (Without Interrupting Running Data)
```bash
mysqldump -h 127.0.0.1 -P 3306 -u root -p ^
  --single-transaction --routines --triggers --set-gtid-purged=OFF ^
  ai_recruitment_db > talentmatch_backup.sql
```
*(In PowerShell/Linux Bash, replace `^` with `\` or run on one line.)*

### Restore Schema & Data to Cloud MySQL
```bash
# Option A: Schema only on fresh cloud DB (recommended before controlled seeding)
mysql -h <CLOUD_HOST> -P <PORT> -u talentmatch_app -p --ssl-ca=ca.pem ai_recruitment_db < backend/database_schema.sql

# Option B: Full dump restore (migrating existing local records)
mysql -h <CLOUD_HOST> -P <PORT> -u talentmatch_app -p --ssl-ca=ca.pem ai_recruitment_db < talentmatch_backup.sql
```

### Periodic Cloud Backups
- Enable automated daily snapshots on your managed MySQL provider (retention >= 7 days) and verify point-in-time recovery.
- Also take a logical SQL snapshot before running any future schema migration:
  ```bash
  mysqldump -h <CLOUD_HOST> -P <PORT> -u talentmatch_app -p --ssl-ca=ca.pem --single-transaction ai_recruitment_db > pre_migration_backup.sql
  ```
