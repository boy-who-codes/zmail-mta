package db

import (
	"database/sql"
	"encoding/json"
	"fmt"
	"os"
	"strings"
	"time"

	_ "github.com/lib/pq"
	"mailops.io/backend/internal/models"
)

// PostgresDB wraps a pooled PostgreSQL connection and indexed tables for high-scale MTA storage.
type PostgresDB struct {
	Conn *sql.DB
}

// ConnectFromEnv connects to PostgreSQL when DATABASE_URL is configured and runs schema migrations.
// Returns (nil, nil) when DATABASE_URL is unset (e.g. isolated unit tests).
func ConnectFromEnv() (*PostgresDB, error) {
	dsn := strings.TrimSpace(os.Getenv("DATABASE_URL"))
	if dsn == "" {
		return nil, nil
	}

	conn, err := sql.Open("postgres", dsn)
	if err != nil {
		return nil, fmt.Errorf("postgres open failed: %w", err)
	}
	conn.SetMaxOpenConns(50)
	conn.SetMaxIdleConns(25)
	conn.SetConnMaxLifetime(5 * time.Minute)

	// Retry ping briefly while Postgres finishes container startup
	var pingErr error
	for i := 0; i < 15; i++ {
		if pingErr = conn.Ping(); pingErr == nil {
			break
		}
		time.Sleep(1 * time.Second)
	}
	if pingErr != nil {
		_ = conn.Close()
		return nil, fmt.Errorf("postgres ping failed: %w", pingErr)
	}

	pg := &PostgresDB{Conn: conn}
	if err := pg.migrate(); err != nil {
		_ = conn.Close()
		return nil, fmt.Errorf("postgres migration failed: %w", err)
	}
	return pg, nil
}

func (p *PostgresDB) migrate() error {
	stmts := []string{
		`CREATE TABLE IF NOT EXISTS app_state_snapshots (
			id TEXT PRIMARY KEY,
			payload JSONB NOT NULL,
			updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
		);`,
		`CREATE TABLE IF NOT EXISTS contacts (
			id TEXT PRIMARY KEY,
			email TEXT UNIQUE NOT NULL,
			name TEXT NOT NULL DEFAULT '',
			company TEXT NOT NULL DEFAULT '',
			status TEXT NOT NULL DEFAULT 'subscribed',
			delivery_health TEXT NOT NULL DEFAULT 'optimal',
			sent_count INT NOT NULL DEFAULT 0,
			open_rate DOUBLE PRECISION NOT NULL DEFAULT 0,
			last_active TEXT NOT NULL DEFAULT '',
			created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
		);`,
		`CREATE INDEX IF NOT EXISTS idx_contacts_status ON contacts(status);`,
		`CREATE TABLE IF NOT EXISTS suppressions (
			email TEXT PRIMARY KEY,
			reason TEXT NOT NULL DEFAULT '',
			details TEXT NOT NULL DEFAULT '',
			pool TEXT NOT NULL DEFAULT 'global',
			created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
		);`,
		`CREATE INDEX IF NOT EXISTS idx_suppressions_pool ON suppressions(pool);`,
		`CREATE TABLE IF NOT EXISTS message_logs (
			id TEXT PRIMARY KEY,
			recipient TEXT NOT NULL,
			sender TEXT NOT NULL DEFAULT '',
			subject TEXT NOT NULL DEFAULT '',
			domain TEXT NOT NULL DEFAULT '',
			egress_ip TEXT NOT NULL DEFAULT '',
			status TEXT NOT NULL DEFAULT '',
			attempts INT NOT NULL DEFAULT 1,
			response TEXT NOT NULL DEFAULT '',
			pool TEXT NOT NULL DEFAULT 'default',
			last_attempt TIMESTAMPTZ NOT NULL DEFAULT NOW(),
			created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
		);`,
		`CREATE INDEX IF NOT EXISTS idx_message_logs_recipient ON message_logs(recipient);`,
		`CREATE INDEX IF NOT EXISTS idx_message_logs_domain ON message_logs(domain);`,
		`CREATE INDEX IF NOT EXISTS idx_message_logs_created ON message_logs(created_at DESC);`,
	}

	for _, stmt := range stmts {
		if _, err := p.Conn.Exec(stmt); err != nil {
			return err
		}
	}
	return nil
}

// Close closes the underlying database pool.
func (p *PostgresDB) Close() {
	if p != nil && p.Conn != nil {
		_ = p.Conn.Close()
	}
}

// LoadSnapshot loads the latest persistent state JSONB from PostgreSQL.
func (p *PostgresDB) LoadSnapshot(dst any) (bool, error) {
	var raw []byte
	err := p.Conn.QueryRow(`SELECT payload FROM app_state_snapshots WHERE id = 'primary'`).Scan(&raw)
	if err == sql.ErrNoRows {
		return false, nil
	}
	if err != nil {
		return false, err
	}
	if err := json.Unmarshal(raw, dst); err != nil {
		return false, err
	}
	return true, nil
}

// SaveSnapshot upserts the control plane state JSONB into PostgreSQL.
func (p *PostgresDB) SaveSnapshot(src any) error {
	raw, err := json.Marshal(src)
	if err != nil {
		return err
	}
	_, err = p.Conn.Exec(
		`INSERT INTO app_state_snapshots (id, payload, updated_at) VALUES ('primary', $1::jsonb, NOW())
		 ON CONFLICT (id) DO UPDATE SET payload = EXCLUDED.payload, updated_at = NOW()`,
		string(raw),
	)
	return err
}

// UpsertContact writes a contact into the indexed contacts table.
func (p *PostgresDB) UpsertContact(c models.Contact) error {
	_, err := p.Conn.Exec(
		`INSERT INTO contacts (id, email, name, company, status, delivery_health, sent_count, open_rate, last_active, created_at)
		 VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
		 ON CONFLICT (email) DO UPDATE SET
		   id = EXCLUDED.id,
		   name = EXCLUDED.name,
		   company = EXCLUDED.company,
		   status = EXCLUDED.status,
		   delivery_health = EXCLUDED.delivery_health,
		   sent_count = EXCLUDED.sent_count,
		   open_rate = EXCLUDED.open_rate,
		   last_active = EXCLUDED.last_active`,
		c.ID, strings.ToLower(strings.TrimSpace(c.Email)), c.Name, c.Company, c.Status, c.DeliveryHealth, c.SentCount, c.OpenRate, c.LastActive, c.CreatedAt,
	)
	return err
}

// DeleteContact removes a contact by ID.
func (p *PostgresDB) DeleteContact(id string) error {
	_, err := p.Conn.Exec(`DELETE FROM contacts WHERE id = $1`, id)
	return err
}

// UpsertSuppression writes a suppression record into the indexed suppressions table.
func (p *PostgresDB) UpsertSuppression(s models.SuppressionEntry) error {
	_, err := p.Conn.Exec(
		`INSERT INTO suppressions (email, reason, details, pool, created_at)
		 VALUES ($1, $2, $3, $4, $5)
		 ON CONFLICT (email) DO UPDATE SET reason = EXCLUDED.reason, details = EXCLUDED.details, pool = EXCLUDED.pool`,
		strings.ToLower(strings.TrimSpace(s.Email)), s.Reason, s.SourceCode, s.Tenant, s.CreatedAt,
	)
	return err
}

// DeleteSuppression removes an address from the suppressions table.
func (p *PostgresDB) DeleteSuppression(email string) error {
	_, err := p.Conn.Exec(`DELETE FROM suppressions WHERE email = $1`, strings.ToLower(strings.TrimSpace(email)))
	return err
}

// InsertMessageLog appends an immutable message delivery/queue record to PostgreSQL.
func (p *PostgresDB) InsertMessageLog(m models.QueuedMessage) error {
	_, err := p.Conn.Exec(
		`INSERT INTO message_logs (id, recipient, sender, subject, domain, egress_ip, status, attempts, response, pool, last_attempt, created_at)
		 VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
		 ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status, attempts = EXCLUDED.attempts, response = EXCLUDED.response, last_attempt = EXCLUDED.last_attempt`,
		m.ID, m.Recipient, m.Sender, m.Subject, m.Domain, m.EgressIP, m.Status, m.Attempts, m.Response, m.Pool, m.LastAttempt, m.CreatedAt,
	)
	return err
}

// CountMessageLogs returns total message logs recorded in PostgreSQL.
func (p *PostgresDB) CountMessageLogs() (int64, error) {
	var total int64
	err := p.Conn.QueryRow(`SELECT COUNT(*) FROM message_logs`).Scan(&total)
	return total, err
}
