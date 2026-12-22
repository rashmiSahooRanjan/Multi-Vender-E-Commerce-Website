import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { env } from '../config/env.js';
import { UploadedAsset } from '../models/index.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const fallbackDir = path.resolve(__dirname, '../../uploads');

const MIME_BY_EXT: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
};

async function main() {
  await connectDatabase();
  const dirs = Array.from(new Set([env.UPLOAD_DIR, fallbackDir]));
  let synced = 0;
  let totalBytes = 0;

  for (const dir of dirs) {
    if (!fs.existsSync(dir)) continue;
    const files = fs
      .readdirSync(dir)
      .filter((f) => f !== '.gitkeep' && MIME_BY_EXT[path.extname(f).toLowerCase()]);

    for (const filename of files) {
      const fullPath = path.join(dir, filename);
      const data = fs.readFileSync(fullPath);
      const contentType = MIME_BY_EXT[path.extname(filename).toLowerCase()] || 'image/jpeg';
      await UploadedAsset.updateOne(
        { filename },
        { $set: { filename, contentType, data, size: data.length } },
        { upsert: true }
      );
      synced += 1;
      totalBytes += data.length;
      console.log(`[Sync] (${synced}) ${filename} (${(data.length / 1024).toFixed(0)} KB)`);
    }
  }

  console.log(`[Sync] Uploaded ${synced} image(s) (${(totalBytes / 1024 / 1024).toFixed(2)} MB) into MongoDB.`);
  await disconnectDatabase();
}

main().catch((err) => {
  console.error('[Sync Error]', err);
  process.exit(1);
});
