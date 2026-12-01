import sharp from 'sharp';
import sqlite3 from 'sqlite3';
import { initDatabase } from './db';

/** In-memory database with the app's schema. */
export async function createTestDb(): Promise<sqlite3.Database> {
	const db = new sqlite3.Database(':memory:');
	await initDatabase(db);
	return db;
}

/** Minimal RequestEvent for calling route handlers and load functions directly. */
export function createEvent({
	url = 'http://localhost/',
	request,
	params = {},
	db
}: {
	url?: string;
	request?: Request;
	params?: Record<string, string>;
	db?: sqlite3.Database;
}) {
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	return { url: new URL(url), request: request ?? new Request(url), params, locals: { db } } as any;
}

/** A solid-color test image. */
export function createImage(width: number, height: number, format: 'png' | 'jpeg' = 'png') {
	return sharp({
		create: { width, height, channels: 3, background: { r: 200, g: 30, b: 30 } }
	})
		.toFormat(format)
		.toBuffer();
}
