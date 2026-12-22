/* tsqllint-disable set-quoted-identifier */
-- PostgreSQL uses quoted identifiers by default; the SQL Server SET statement is invalid here.
CREATE TABLE "officer_activation_codes" (
  "profile_id" INTEGER NOT NULL PRIMARY KEY REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "code_hash" VARCHAR(64) NOT NULL,
  "expires_at" TIMESTAMP(3) NOT NULL
);
