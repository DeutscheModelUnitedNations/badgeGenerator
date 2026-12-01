import type { Database } from 'sqlite3';

type Params = unknown[];

/** Promisified `db.get`: resolves with the first row, or `undefined`. */
export function dbGet<T>(db: Database, sql: string, params: Params = []): Promise<T | undefined> {
	return new Promise((resolve, reject) => {
		db.get<T>(sql, params, (err: Error | null, row: T | undefined) => {
			if (err) reject(err);
			else resolve(row);
		});
	});
}

/** Promisified `db.all`. */
export function dbAll<T>(db: Database, sql: string, params: Params = []): Promise<T[]> {
	return new Promise((resolve, reject) => {
		db.all<T>(sql, params, (err: Error | null, rows: T[]) => {
			if (err) reject(err);
			else resolve(rows);
		});
	});
}

/** Promisified `db.run`. */
export function dbRun(db: Database, sql: string, params: Params = []): Promise<void> {
	return new Promise((resolve, reject) => {
		db.run(sql, params, (err: Error | null) => {
			if (err) reject(err);
			else resolve();
		});
	});
}

const CREATE_IMAGE_TABLE =
	'CREATE TABLE IF NOT EXISTS image (title TEXT NOT NULL PRIMARY KEY, extension TEXT NOT NULL, image TEXT NOT NULL, createdAt TEXT, width INTEGER, height INTEGER, fileSize INTEGER)';

// Token-based URL parameters
const CREATE_SESSIONS_TABLE = `
	CREATE TABLE IF NOT EXISTS sessions (
		token TEXT NOT NULL PRIMARY KEY,
		data TEXT NOT NULL,
		createdAt INTEGER NOT NULL,
		expiresAt INTEGER NOT NULL
	)
`;

// Columns added after the first release; added to existing databases on start
const MIGRATION_COLUMNS = [
	{ name: 'createdAt', type: 'TEXT' },
	{ name: 'width', type: 'INTEGER' },
	{ name: 'height', type: 'INTEGER' },
	{ name: 'fileSize', type: 'INTEGER' },
	{ name: 'originalImage', type: 'TEXT' }
];

/** Creates the tables, removes expired sessions and migrates old databases. */
export async function initDatabase(db: Database): Promise<void> {
	console.info('Database Hook: Creating tables');
	await dbRun(db, CREATE_IMAGE_TABLE);
	await dbRun(db, CREATE_SESSIONS_TABLE);

	await dbRun(db, 'DELETE FROM sessions WHERE expiresAt < ?', [Date.now()]).catch((err) =>
		console.error('Database Hook: Error cleaning up expired sessions', err)
	);

	for (const col of MIGRATION_COLUMNS) {
		await dbRun(db, `ALTER TABLE image ADD COLUMN ${col.name} ${col.type}`).catch((err: Error) => {
			// Ignore "duplicate column" errors - column already exists
			if (!err.message.includes('duplicate column')) {
				console.error(`Database Hook: Error adding column ${col.name}`, err);
			}
		});
	}
}
