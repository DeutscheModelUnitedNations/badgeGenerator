import sharp from 'sharp';
import type { Database } from 'sqlite3';
import type { Image, ImageEditSettings, ImageListItem } from '$lib/types';
import { dbAll, dbGet } from './db';

const LIST_COLUMNS = 'title, extension, createdAt, width, height, fileSize';
const SORT_FIELDS = ['title', 'createdAt', 'extension', 'fileSize'];

/** Stored images are fitted into this 4:3 frame. */
const TARGET_WIDTH = 1200;
const TARGET_HEIGHT = 900;
const TARGET_ASPECT = TARGET_WIDTH / TARGET_HEIGHT;

function toListItem(row: Image): ImageListItem {
	return {
		title: row.title,
		extension: row.extension,
		url: `/api/img/${encodeURIComponent(row.title)}`,
		createdAt: row.createdAt,
		width: row.width,
		height: row.height,
		fileSize: row.fileSize
	};
}

/** The column to sort the image list by; unknown fields fall back to `title`. */
export function toSortField(sortBy: string | null): string {
	return sortBy && SORT_FIELDS.includes(sortBy) ? sortBy : 'title';
}

/** Lists all images, sorted by a column from `toSortField()`. */
export async function listImages(
	db: Database,
	orderBy = 'title',
	order: 'ASC' | 'DESC' = 'ASC'
): Promise<ImageListItem[]> {
	const rows = await dbAll<Image>(
		db,
		`SELECT ${LIST_COLUMNS} FROM image ORDER BY ${orderBy} ${order}`
	);
	return rows.map(toListItem);
}

/** List entry of one image, or `undefined` if it does not exist. */
export async function getImageListItem(
	db: Database,
	title: string
): Promise<ImageListItem | undefined> {
	const row = await dbGet<Image>(db, `SELECT ${LIST_COLUMNS} FROM image WHERE title = ?`, [title]);
	return row && toListItem(row);
}

/** Fits an uploaded image into the 1200x900 frame on a white background. */
export async function prepareUpload(bytes: Uint8Array) {
	const image = await sharp(bytes)
		.resize({ width: TARGET_WIDTH, height: TARGET_HEIGHT, background: '#ffffff', fit: 'contain' })
		.toBuffer();
	const metadata = await sharp(image).metadata();
	return {
		image,
		width: metadata.width || TARGET_WIDTH,
		height: metadata.height || TARGET_HEIGHT
	};
}

function inRange(value: unknown, min: number, max: number) {
	return typeof value === 'number' && value >= min && value <= max;
}

/** Returns an error message for invalid edit settings, or `null`. */
export function validateEditSettings(settings: Partial<ImageEditSettings>): string | null {
	if (!settings.fitMode || !['cover', 'contain'].includes(settings.fitMode)) {
		return 'Invalid fitMode';
	}
	if (!inRange(settings.zoom, 0.5, 2.0)) return 'Invalid zoom (must be 0.5-2.0)';
	if (!inRange(settings.offsetX, -100, 100)) return 'Invalid offsetX (must be -100 to 100)';
	if (!inRange(settings.offsetY, -100, 100)) return 'Invalid offsetY (must be -100 to 100)';
	if (!settings.backgroundColor || !/^#[0-9A-Fa-f]{6}$/.test(settings.backgroundColor)) {
		return 'Invalid backgroundColor (must be hex color)';
	}
	return null;
}

function hexToRgb(hex: string) {
	const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
	if (!result) return { r: 255, g: 255, b: 255, alpha: 1 };
	return {
		r: parseInt(result[1], 16),
		g: parseInt(result[2], 16),
		b: parseInt(result[3], 16),
		alpha: 1
	};
}

/** Zoom < 100%: the image shrunk onto a canvas of the background color. */
async function renderZoomedOut(source: Buffer, extension: string, settings: ImageEditSettings) {
	const resizedImage = await sharp(source)
		.resize({
			width: Math.round(TARGET_WIDTH * settings.zoom),
			height: Math.round(TARGET_HEIGHT * settings.zoom),
			fit: 'inside'
		})
		.toBuffer();
	const canvas = sharp({
		create: {
			width: TARGET_WIDTH,
			height: TARGET_HEIGHT,
			channels: 4,
			background: hexToRgb(settings.backgroundColor)
		}
	}).composite([{ input: resizedImage, gravity: 'center' }]);
	// Output in the same format as the original
	return extension === 'png' ? canvas.png().toBuffer() : canvas.jpeg({ quality: 90 }).toBuffer();
}

/** Zoom 100%: contain with padding, same as on upload. */
function renderContained(source: Buffer, settings: ImageEditSettings) {
	return sharp(source)
		.resize({
			width: TARGET_WIDTH,
			height: TARGET_HEIGHT,
			fit: 'contain',
			background: hexToRgb(settings.backgroundColor)
		})
		.toBuffer();
}

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(value, max));

/**
 * Zoom > 100%: the 4:3 region of the original to crop, shrunk by the zoom
 * and moved by the offsets (percent of the free space on each axis).
 */
export function computeCropRegion(
	origWidth: number,
	origHeight: number,
	settings: Pick<ImageEditSettings, 'zoom' | 'offsetX' | 'offsetY'>
) {
	const wider = origWidth / origHeight > TARGET_ASPECT;
	const baseWidth = wider ? Math.round(origHeight * TARGET_ASPECT) : origWidth;
	const baseHeight = wider ? origHeight : Math.round(origWidth / TARGET_ASPECT);

	const width = Math.min(Math.round(baseWidth / settings.zoom), origWidth);
	const height = Math.min(Math.round(baseHeight / settings.zoom), origHeight);

	const offsetX = (settings.offsetX / 100) * ((origWidth - width) / 2);
	const offsetY = (settings.offsetY / 100) * ((origHeight - height) / 2);
	const left = Math.round(origWidth / 2 - width / 2 + offsetX);
	const top = Math.round(origHeight / 2 - height / 2 + offsetY);

	return {
		left: clamp(left, 0, origWidth - width),
		top: clamp(top, 0, origHeight - height),
		width,
		height
	};
}

async function renderCropped(source: Buffer, settings: ImageEditSettings) {
	const metadata = await sharp(source).metadata();
	const region = computeCropRegion(metadata.width || 1200, metadata.height || 900, settings);
	return sharp(source)
		.extract(region)
		.resize({ width: TARGET_WIDTH, height: TARGET_HEIGHT, fit: 'fill' })
		.toBuffer();
}

/** Renders the edited image from the original upload. */
export function renderEditedImage(
	source: Buffer,
	extension: string,
	settings: ImageEditSettings
): Promise<Buffer> {
	if (settings.zoom < 1) return renderZoomedOut(source, extension, settings);
	if (settings.zoom === 1) return renderContained(source, settings);
	return renderCropped(source, settings);
}
