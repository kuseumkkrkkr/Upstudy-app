// D1 binding for trusted server code. Do not expose writeDraft directly over HTTP.
const kinds = new Set(['textbook', 'problem_book']);
const idPattern = /^[a-z0-9][a-z0-9_.:-]{0,119}$/;
const maxBytes = 1_900_000;
const encoder = new TextEncoder();

function validateKind(kind) {
  if (!kinds.has(kind)) throw new TypeError('Unsupported catalog kind');
}

export async function writeDraft(db, { id, kind, payload }) {
  validateKind(kind);
  if (typeof id !== 'string' || !idPattern.test(id)) throw new TypeError('Invalid catalog id');
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) throw new TypeError('Invalid catalog object');
  const title = typeof payload.title === 'string' ? payload.title.trim() : '';
  if (!title || title.length > 240) throw new TypeError('Invalid catalog title');
  if (kind === 'textbook' && (!Array.isArray(payload.chapters) || !payload.chapters.length)) throw new TypeError('Textbook chapters required');
  const document = JSON.stringify(payload);
  const bytes = encoder.encode(document);
  if (bytes.length > maxBytes) throw new RangeError('Catalog object exceeds D1 payload allowance');
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  const sourceHash = Array.from(new Uint8Array(digest), n => n.toString(16).padStart(2, '0')).join('');
  const result = await db.prepare(
    `INSERT INTO d1_catalog_content (content_id, kind, title, source_hash, payload)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(content_id) DO UPDATE
       SET title = excluded.title, source_hash = excluded.source_hash, payload = excluded.payload
     WHERE d1_catalog_content.state = 'draft'
       AND d1_catalog_content.kind = excluded.kind
       AND d1_catalog_content.source_hash <> excluded.source_hash`
  ).bind(id, kind, title, sourceHash, document).run();
  if (!result?.success || !Number.isInteger(result.meta?.changes)) throw new Error('Catalog storage unavailable');
  return { id, sourceHash, changed: result.meta.changes > 0 };
}

// Explicitly publish a reviewed revision; a concurrent replacement will fail closed.
export async function publishReviewed(db, id, reviewedHash) {
  if (typeof id !== 'string' || !idPattern.test(id) ||
      typeof reviewedHash !== 'string' || !/^[a-f0-9]{64}$/.test(reviewedHash)) {
    throw new TypeError('Invalid review reference');
  }
  const r = await db.prepare(
    "UPDATE d1_catalog_content SET state = 'published' WHERE content_id = ? AND source_hash = ? AND state = 'draft'"
  ).bind(id, reviewedHash).run();
  if (!r?.success || !Number.isInteger(r.meta?.changes)) throw new Error('Catalog storage unavailable');
  return r.meta.changes === 1;
}

export async function getPublished(db, id) {
  if (typeof id !== 'string' || !idPattern.test(id)) return null;
  const row = await db.prepare(
    "SELECT content_id, kind, source_hash, payload FROM d1_catalog_content WHERE content_id = ? AND state = 'published'"
  ).bind(id).first();
  return row === null ? null : { id: row.content_id, kind: row.kind, sourceHash: row.source_hash, payload: JSON.parse(row.payload) };
}

export async function listPublished(db, { kind, after = '', limit = 25 }) {
  validateKind(kind);
  if (!Number.isInteger(limit) || limit < 1 || limit > 50) throw new RangeError('Limit must be 1..50');
  if (typeof after !== 'string' || (after && !idPattern.test(after))) throw new TypeError('Invalid cursor');
  const r = await db.prepare(
    "SELECT content_id AS id, title, kind FROM d1_catalog_content WHERE state = 'published' AND kind = ? AND content_id > ? ORDER BY content_id LIMIT ?"
  ).bind(kind, after, limit).all();
  if (!r?.success || !Array.isArray(r.results)) throw new Error('Catalog storage unavailable');
  return r.results;
}
