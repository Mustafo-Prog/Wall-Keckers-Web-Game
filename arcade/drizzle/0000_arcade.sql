CREATE TABLE players (id TEXT PRIMARY KEY, skin TEXT NOT NULL DEFAULT 'classic');
--> statement-breakpoint
CREATE TABLE runs (id TEXT PRIMARY KEY, player TEXT NOT NULL REFERENCES players(id), mode TEXT NOT NULL, started INTEGER NOT NULL, finished INTEGER, height INTEGER NOT NULL DEFAULT 0, coins INTEGER NOT NULL DEFAULT 0);
--> statement-breakpoint
CREATE INDEX runs_player_height ON runs(player, height DESC);
