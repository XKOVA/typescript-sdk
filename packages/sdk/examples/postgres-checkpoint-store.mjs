import { AsyncLocalStorage } from 'node:async_hooks';
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

/** Install pg separately. The application owns the pool, schema, retention and key rotation. */
export class PostgresCheckpointStore {
  #context = new AsyncLocalStorage();
  #key;

  constructor(pool, namespace, encryptionKey) {
    if (!/^[a-z][a-z0-9_-]{0,63}$/.test(namespace)) throw new Error('Invalid store namespace');
    if (!Buffer.isBuffer(encryptionKey) || encryptionKey.length !== 32)
      throw new Error('A 32-byte application encryption key is required');
    this.pool = pool;
    this.namespace = namespace;
    this.#key = Buffer.from(encryptionKey);
  }

  #binding(reference) {
    return JSON.stringify([this.namespace, reference]);
  }

  #encrypt(reference, record) {
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', this.#key, iv);
    cipher.setAAD(Buffer.from(this.#binding(reference)));
    const bytes = Buffer.concat([cipher.update(JSON.stringify(record), 'utf8'), cipher.final()]);
    return Buffer.concat([iv, cipher.getAuthTag(), bytes]);
  }

  #decrypt(reference, bytes) {
    if (!Buffer.isBuffer(bytes) || bytes.length < 29) throw new Error('Invalid stored envelope');
    const decipher = createDecipheriv('aes-256-gcm', this.#key, bytes.subarray(0, 12));
    decipher.setAAD(Buffer.from(this.#binding(reference)));
    decipher.setAuthTag(bytes.subarray(12, 28));
    return JSON.parse(
      Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]).toString('utf8'),
    );
  }

  #db() {
    return this.#context.getStore()?.client ?? this.pool;
  }

  async put(reference, record) {
    await this.#db().query(
      'INSERT INTO xkova_helper_checkpoints(namespace, reference, envelope, expires_at) VALUES ($1,$2,$3,$4)',
      [this.namespace, reference, this.#encrypt(reference, record), this.#expiry(record)],
    );
  }

  async get(reference) {
    const result = await this.#db().query(
      'SELECT envelope FROM xkova_helper_checkpoints WHERE namespace=$1 AND reference=$2 AND expires_at > now()',
      [this.namespace, reference],
    );
    return result.rowCount ? this.#decrypt(reference, result.rows[0].envelope) : null;
  }

  async replace(reference, record) {
    const result = await this.#db().query(
      'UPDATE xkova_helper_checkpoints SET envelope=$3, expires_at=$4 WHERE namespace=$1 AND reference=$2',
      [this.namespace, reference, this.#encrypt(reference, record), this.#expiry(record)],
    );
    if (result.rowCount !== 1) throw new Error('Cannot replace a missing checkpoint');
  }

  async delete(reference) {
    await this.#db().query(
      'DELETE FROM xkova_helper_checkpoints WHERE namespace=$1 AND reference=$2',
      [this.namespace, reference],
    );
  }

  #expiry(record) {
    const value = record.applicationExpiresAt ?? record.expiresAt;
    if (!Number.isSafeInteger(value)) throw new Error('Invalid checkpoint expiry');
    return new Date(value);
  }

  /** A session lock, with separate autocommit checkpoints, never an outer SQL transaction. */
  async runExclusive(reference, work) {
    const existing = this.#context.getStore();
    if (existing) {
      if (existing.reference !== reference) throw new Error('Nested references are unsupported');
      return work();
    }
    const client = await this.pool.connect();
    let locked = false;
    let discard = false;
    try {
      await client.query("SET lock_timeout = '5s'");
      await client.query("SET statement_timeout = '10s'");
      await client.query('SELECT pg_advisory_lock(hashtextextended($1, 0))', [
        this.#binding(reference),
      ]);
      locked = true;
      return await this.#context.run({ client, reference }, work);
    } finally {
      try {
        if (locked) {
          const result = await client.query(
            'SELECT pg_advisory_unlock(hashtextextended($1, 0)) AS released',
            [this.#binding(reference)],
          );
          if (result.rows[0]?.released !== true) throw new Error('Checkpoint lock was lost');
        }
        await client.query('RESET lock_timeout');
        await client.query('RESET statement_timeout');
      } catch {
        // A connection with an uncertain lock must never return to the pool.
        discard = true;
      }
      client.release(discard);
    }
  }
}
