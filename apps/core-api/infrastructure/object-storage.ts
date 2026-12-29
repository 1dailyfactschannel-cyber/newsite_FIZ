import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } from "@aws-sdk/client-s3";

let client: S3Client | undefined;
const bucket = "poscore-files";
function storage() {
  const { S3_ACCESS_KEY, S3_SECRET_KEY } = process.env;
  if (!S3_ACCESS_KEY || !S3_SECRET_KEY) throw new Error("Object storage not configured");
  return client ??= new S3Client({
    endpoint: "http://minio:9000", region: "us-east-1", forcePathStyle: true,
    credentials: { accessKeyId: S3_ACCESS_KEY, secretAccessKey: S3_SECRET_KEY },
    maxAttempts: 2,
  });
}
export async function storeObject(key: string, bytes: Buffer, mime: string) {
  await storage().send(new PutObjectCommand({Bucket: bucket, Key: key, Body: bytes, ContentType: mime}), {abortSignal: AbortSignal.timeout(15000)});
}
export async function readObject(key: string): Promise<Uint8Array> {
  const result = await storage().send(new GetObjectCommand({Bucket: bucket, Key: key}), {abortSignal: AbortSignal.timeout(15000)});
  if (!result.Body) throw new Error("Empty object response");
  return result.Body.transformToByteArray();
}
export async function deleteObject(key: string) {
  await storage().send(new DeleteObjectCommand({Bucket: bucket, Key: key}), {abortSignal: AbortSignal.timeout(10000)});
}
