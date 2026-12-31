import fs from "node:fs";
import path from "node:path";
import { S3Client, PutObjectCommand, DeleteObjectCommand, GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { config, requireEnv } from "../config.js";

let client: S3Client | undefined;

function s3(): S3Client {
  if (!client) {
    const env = requireEnv("R2_ACCOUNT_ID", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY");
    client = new S3Client({
      region: "auto",
      endpoint: `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
      credentials: { accessKeyId: env.R2_ACCESS_KEY_ID, secretAccessKey: env.R2_SECRET_ACCESS_KEY },
    });
  }
  return client;
}

export interface UploadResult {
  key: string;
  url: string;
}

/**
 * Videoni R2 ga yuklaydi va Instagram yuklab oladigan HTTPS URL qaytaradi.
 * R2_PUBLIC_BASE_URL bo'lsa — doimiy public URL, aks holda 6 soatlik presigned URL.
 */
export async function uploadVideo(filePath: string, postId: number): Promise<UploadResult> {
  const { R2_BUCKET } = requireEnv("R2_BUCKET");
  const key = `reels/${new Date().toISOString().slice(0, 10)}/post-${postId}-${Date.now()}${path.extname(filePath) || ".mp4"}`;
  const body = fs.readFileSync(filePath);

  await s3().send(
    new PutObjectCommand({
      Bucket: R2_BUCKET,
      Key: key,
      Body: body,
      ContentType: "video/mp4",
      ContentLength: body.length,
    }),
  );

  const url = config.R2_PUBLIC_BASE_URL
    ? `${config.R2_PUBLIC_BASE_URL.replace(/\/$/, "")}/${key}`
    : await getSignedUrl(s3(), new GetObjectCommand({ Bucket: R2_BUCKET, Key: key }), { expiresIn: 6 * 3600 });

  return { key, url };
}

export async function deleteObject(key: string): Promise<void> {
  const { R2_BUCKET } = requireEnv("R2_BUCKET");
  await s3().send(new DeleteObjectCommand({ Bucket: R2_BUCKET, Key: key }));
}
