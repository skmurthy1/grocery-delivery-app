import path from "node:path";

/**
 * Where weight and UPI payment proof photos are kept.
 *
 * Defaults to `public/uploads` so `npm run dev` on your own machine behaves the
 * way it always did. On a server, point this at a directory outside the release
 * tree (deploy/ecosystem.config.cjs sets UPLOAD_DIR), for two reasons:
 *
 *   1. `next start` only serves files that already existed when the build ran,
 *      so a photo saved tomorrow under public/uploads is a permanent 404. The
 *      photos are therefore read from disk by src/app/uploads/[name]/route.ts.
 *   2. A deploy replaces the release directory, and receipts must outlive it.
 */
export const UPLOAD_DIR = process.env.UPLOAD_DIR ?? path.join(process.cwd(), "public", "uploads");

/** The only file names this app ever generates: proof-<orderItemId>-<epochMs>.<ext> */
const PROOF_NAME = /^proof-(\d+)-\d+\.(jpg|jpeg|png|webp)$/;

const CONTENT_TYPES: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};

/**
 * Returns the order line the photo belongs to, or null for anything that is not
 * a proof file we wrote. Matching a fixed pattern is also what keeps a request
 * like `/uploads/../../etc/passwd` from reaching the filesystem.
 */
export function parseProofName(name: string): { orderItemId: number; contentType: string } | null {
  const match = PROOF_NAME.exec(name);
  if (!match) return null;
  return { orderItemId: Number(match[1]), contentType: CONTENT_TYPES[match[2]] };
}
