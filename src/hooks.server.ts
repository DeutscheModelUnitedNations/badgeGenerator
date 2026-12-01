import sqlite3 from 'sqlite3';
import { mkdirSync } from 'fs';
import { initDatabase } from '$lib/server/db';
import { createHandle } from '$lib/server/handle';

const dataDir = process.env.DATA_DIR || './data';
mkdirSync(dataDir, { recursive: true });

const dbPath = `${dataDir}/db.sqlite`;
console.info(`Database Hook: Using database at ${dbPath}`);

const db = await new Promise<sqlite3.Database>((resolve, reject) => {
	const database = new sqlite3.Database(dbPath, (err) => {
		if (err) {
			console.error('Database Hook: Error creating database', err);
			reject(err);
		} else resolve(database);
	});
});
await initDatabase(db);

// CORS for /api/session: comma-separated list of allowed origins, or "*" for all
// Example: CORS_ALLOWED_ORIGINS=https://app1.example.com,https://app2.example.com
export const handle = createHandle(db, process.env.CORS_ALLOWED_ORIGINS || '*');
