ALTER TABLE players ADD COLUMN map TEXT NOT NULL DEFAULT 'frost';
--> statement-breakpoint
ALTER TABLE runs ADD COLUMN map TEXT NOT NULL DEFAULT 'canyon';
--> statement-breakpoint
CREATE TABLE accounts (player TEXT PRIMARY KEY REFERENCES players(id), login TEXT NOT NULL COLLATE NOCASE UNIQUE, salt TEXT NOT NULL, verifier TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE sessions (digest TEXT PRIMARY KEY, player TEXT NOT NULL REFERENCES players(id), expires INTEGER NOT NULL);
--> statement-breakpoint
CREATE INDEX sessions_expiry ON sessions(expires);
--> statement-breakpoint
CREATE TABLE auth_limits (bucket TEXT PRIMARY KEY, count INTEGER NOT NULL, expires INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE inventory (player TEXT NOT NULL REFERENCES players(id), item TEXT NOT NULL, spent INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(player,item));
--> statement-breakpoint
CREATE TABLE orders (id TEXT PRIMARY KEY, player TEXT NOT NULL REFERENCES players(id), item TEXT NOT NULL, cents INTEGER NOT NULL, provider_id TEXT, UNIQUE(player,item));
--> statement-breakpoint
INSERT INTO inventory(player,item) SELECT id,skin FROM players WHERE skin IN ('mint','gold','violet');
--> statement-breakpoint
INSERT OR IGNORE INTO inventory(player,item)
SELECT player, reward.item FROM runs CROSS JOIN
(SELECT 'mint' AS item,30 AS target UNION ALL SELECT 'violet',75 UNION ALL SELECT 'gold',150) reward
WHERE finished IS NOT NULL AND height>=reward.target;
