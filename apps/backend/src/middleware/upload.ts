import multer from 'multer';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { env } from '../config/env.js';
import { Errors } from '../utils/errors.js';
import { UploadedAsset } from '../models/index.js';

if (!fs.existsSync(env.UPLOAD_DIR)) {
  fs.mkdirSync(env.UPLOAD_DIR, { recursive: true });
}

const allowedMime = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, env.UPLOAD_DIR),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase() || '.jpg';
    const safeExt = ['.jpg', '.jpeg', '.png', '.webp', '.gif'].includes(ext) ? ext : '.jpg';
    cb(null, `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${safeExt}`);
  },
});

export const uploadImage = multer({
  storage,
  limits: { fileSize: env.MAX_UPLOAD_MB * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!allowedMime.has(file.mimetype)) {
      return cb(Errors.badRequest('Only JPEG, PNG, WebP, and GIF images are allowed'));
    }
    cb(null, true);
  },
});

/**
 * Persist an uploaded file into MongoDB so images survive ephemeral
 * filesystems (like Render free tier) across redeploys and restarts.
 */
export async function saveFileToDb(file: Express.Multer.File): Promise<string> {
  const data = await fs.promises.readFile(file.path);
  await UploadedAsset.updateOne(
    { filename: file.filename },
    {
      $set: {
        filename: file.filename,
        contentType: file.mimetype || 'image/jpeg',
        data,
        size: data.length,
      },
    },
    { upsert: true }
  );
  return `/uploads/${file.filename}`;
}
