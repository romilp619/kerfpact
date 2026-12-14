CREATE TABLE sheets (
 id TEXT PRIMARY KEY,
 owner TEXT NOT NULL,
 shop_name TEXT NOT NULL,
 pickup TEXT NOT NULL,
 material TEXT NOT NULL,
 thickness INTEGER NOT NULL,
 w INTEGER NOT NULL,
 h INTEGER NOT NULL,
 price INTEGER NOT NULL,
 created INTEGER NOT NULL,
 holder TEXT,
 expires INTEGER,
 pickup_code TEXT,
 collected INTEGER,
 project TEXT,
 finished INTEGER,
 baseline INTEGER
);
--> statement-breakpoint
CREATE INDEX by_owner ON sheets(owner, created);
--> statement-breakpoint
CREATE TABLE daily (day TEXT PRIMARY KEY, searches INTEGER DEFAULT 0, imports INTEGER DEFAULT 0, ai INTEGER DEFAULT 0);
