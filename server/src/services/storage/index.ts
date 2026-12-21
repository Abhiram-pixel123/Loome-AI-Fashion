import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { env } from '../../config/env.js';

export type Visibility = 'PUBLIC' | 'PRIVATE';

/**
 * Object storage abstraction. Local disk for development; an S3/R2/GCS
 * driver implements the same interface for production. PRIVATE objects are
 * never served statically, only streamed through an authorized endpoint.
 */
export interface StorageDriver {
  put(buf: Buffer, ext: string, visibility: Visibility, folder: string): Promise<string>;
  read(key: string): Promise<Buffer>;
  publicUrl(key: string): string;
}

class LocalStorage implements StorageDriver {
  root = path.resolve(env.STORAGE_LOCAL_DIR);
  async put(buf: Buffer, ext: string, visibility: Visibility, folder: string) {
    const key = `${visibility.toLowerCase()}/${folder}/${crypto.randomUUID()}.${ext}`;
    const full = path.join(this.root, key);
    await fs.mkdir(path.dirname(full), { recursive: true });
    await fs.writeFile(full, buf, { mode: 0o640 });
    return key;
  }
  async read(key: string) {
    const full = path.resolve(this.root, key);
    if (!full.startsWith(this.root + path.sep)) throw new Error('Invalid key');
    return fs.readFile(full);
  }
  publicUrl(key: string) {
    return `/files/${key.replace(/^public\//, '')}`;
  }
}

export const storage: StorageDriver & { root?: string } = new LocalStorage();

/** Magic-byte sniffing so a renamed .exe cannot pass as an image. */
export function sniffType(buf: Buffer): { mime: string; ext: string } | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { mime: 'image/jpeg', ext: 'jpg' };
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return { mime: 'image/png', ext: 'png' };
  if (buf.subarray(0, 4).toString() === 'RIFF' && buf.subarray(8, 12).toString() === 'WEBP') return { mime: 'image/webp', ext: 'webp' };
  if (buf.subarray(0, 5).toString() === '%PDF-') return { mime: 'application/pdf', ext: 'pdf' };
  if (buf.subarray(0, 4).toString() === 'glTF') return { mime: 'model/gltf-binary', ext: 'glb' };
  return null;
}
