import { randomUUID } from 'crypto';
import type { Database } from 'sqlite3';
import { dbGet, dbRun } from './db';

/** Fields a session can prefill in the single-entry form. */
export interface SessionData {
	name?: string;
	countryName?: string;
	countryAlpha2Code?: string;
	alternativeImage?: string;
	committee?: string;
	pronouns?: string;
	id?: string;
	mediaConsentStatus?: string;
}

const SESSION_FIELDS = [
	'name',
	'countryName',
	'countryAlpha2Code',
	'alternativeImage',
	'committee',
	'pronouns',
	'id',
	'mediaConsentStatus'
] as const satisfies readonly (keyof SessionData)[];

const SESSION_EXPIRY_MS = 15 * 60 * 1000; // 15 minutes

/** Picks the known session fields via `get`, turning empty values into `undefined`. */
export function pickSessionData(get: (field: keyof SessionData) => unknown): SessionData {
	const data: Record<string, unknown> = {};
	for (const field of SESSION_FIELDS) data[field] = get(field) || undefined;
	return data as SessionData;
}

/** Stores `data` under a new random token, valid for 15 minutes. */
export async function createSession(db: Database, data: unknown) {
	const token = randomUUID();
	const now = Date.now();
	const expiresAt = now + SESSION_EXPIRY_MS;
	await dbRun(db, 'INSERT INTO sessions (token, data, createdAt, expiresAt) VALUES (?, ?, ?, ?)', [
		token,
		JSON.stringify(data),
		now,
		expiresAt
	]);
	return { token, expiresAt };
}

type SessionLookup =
	| { status: 'found'; data: SessionData }
	| { status: 'not_found' }
	| { status: 'expired' };

/** Looks up a session; an expired session is deleted. */
export async function findSession(db: Database, token: string): Promise<SessionLookup> {
	const session = await dbGet<{ data: string; expiresAt: number }>(
		db,
		'SELECT token, data, createdAt, expiresAt FROM sessions WHERE token = ?',
		[token]
	);
	if (!session) return { status: 'not_found' };
	if (session.expiresAt < Date.now()) {
		db.run('DELETE FROM sessions WHERE token = ?', [token]);
		return { status: 'expired' };
	}
	return { status: 'found', data: JSON.parse(session.data) };
}
