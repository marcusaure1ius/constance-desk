CREATE TABLE "oauth_grants" (
	"code_hash" text PRIMARY KEY NOT NULL,
	"issuer" text NOT NULL,
	"challenge" text NOT NULL,
	"scope" text NOT NULL,
	"expires" timestamp with time zone NOT NULL,
	"access_hash" text,
	"access_expires" timestamp with time zone,
	"refresh_hash" text,
	"used_refresh" text[] DEFAULT '{}'::text[] NOT NULL,
	CONSTRAINT "oauth_grants_access_hash_unique" UNIQUE("access_hash"),
	CONSTRAINT "oauth_grants_refresh_hash_unique" UNIQUE("refresh_hash")
);
