import crypto from "node:crypto";
import { getPool } from "./db";

export interface ApiKeySummary {
  id: string;
  name: string;
  keyPrefix: string;
  createdAt: number;
  lastUsedAt: number | null;
  revokedAt: number | null;
}

type ApiKeyRow = {
  id: string;
  name: string;
  key_prefix: string;
  created_at: string | number;
  last_used_at: string | number | null;
  revoked_at: string | number | null;
};

function sha256Hex(raw: string): string {
  return crypto.createHash("sha256").update(raw, "utf8").digest("hex");
}

function mapSummary(row: ApiKeyRow): ApiKeySummary {
  return {
    id: row.id,
    name: row.name,
    keyPrefix: row.key_prefix,
    createdAt: Number(row.created_at),
    lastUsedAt: row.last_used_at === null ? null : Number(row.last_used_at),
    revokedAt: row.revoked_at === null ? null : Number(row.revoked_at),
  };
}

export async function createApiKey(
  ownerId: string,
  name: string,
): Promise<{ key: ApiKeySummary; rawKey: string }> {
  const trimmed = name.trim();
  if (!trimmed || trimmed.length > 64) {
    throw new Error("Key name must be 1 to 64 characters");
  }

  const id = crypto.randomUUID();
  // 192 bits of CSPRNG entropy; raw secret is returned once and never stored.
  const rawKey = `vrt_${crypto.randomBytes(24).toString("base64url")}`;
  const keyPrefix = rawKey.slice(0, 12);
  const keyHash = sha256Hex(rawKey);
  const createdAt = Date.now();

  await getPool().query(
    `INSERT INTO api_keys (id, owner_id, name, key_prefix, key_hash, created_at)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [id, ownerId, trimmed, keyPrefix, keyHash, createdAt],
  );

  return {
    key: { id, name: trimmed, keyPrefix, createdAt, lastUsedAt: null, revokedAt: null },
    rawKey,
  };
}

export async function listApiKeys(ownerId: string): Promise<ApiKeySummary[]> {
  const result = await getPool().query<ApiKeyRow>(
    `SELECT id, name, key_prefix, created_at, last_used_at, revoked_at
     FROM api_keys
     WHERE owner_id = $1
     ORDER BY created_at DESC`,
    [ownerId],
  );
  return result.rows.map(mapSummary);
}

export async function revokeApiKey(ownerId: string, keyId: string): Promise<boolean> {
  const result = await getPool().query(
    `UPDATE api_keys
     SET revoked_at = $1
     WHERE id = $2 AND owner_id = $3 AND revoked_at IS NULL
     RETURNING id`,
    [Date.now(), keyId, ownerId],
  );
  return (result.rowCount ?? 0) > 0;
}

export async function authenticateApiKey(
  authorizationHeader: string | null,
): Promise<{ keyId: string; ownerId: string } | null> {
  if (!authorizationHeader?.startsWith("Bearer ")) return null;
  const rawKey = authorizationHeader.slice("Bearer ".length).trim();
  if (!rawKey.startsWith("vrt_") || rawKey.length < 20 || rawKey.length > 128) {
    return null;
  }

  const candidateHash = sha256Hex(rawKey);
  const result = await getPool().query<{
    id: string;
    owner_id: string;
    key_hash: string;
  }>(
    `SELECT id, owner_id, key_hash
     FROM api_keys
     WHERE key_hash = $1 AND revoked_at IS NULL
     LIMIT 1`,
    [candidateHash],
  );

  const row = result.rows[0];
  if (!row) return null;

  const expectedBuf = Buffer.from(row.key_hash, "hex");
  const candidateBuf = Buffer.from(candidateHash, "hex");
  if (
    expectedBuf.length !== candidateBuf.length ||
    !crypto.timingSafeEqual(expectedBuf, candidateBuf)
  ) {
    return null;
  }

  await getPool().query(`UPDATE api_keys SET last_used_at = $1 WHERE id = $2`, [
    Date.now(),
    row.id,
  ]);

  return { keyId: row.id, ownerId: row.owner_id };
}
