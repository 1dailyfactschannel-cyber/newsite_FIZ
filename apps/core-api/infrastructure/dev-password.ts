import { pbkdf2, randomBytes, timingSafeEqual } from "node:crypto";

const iterations = 600_000;
const prefix = "pbkdf2-sha256:600000:";
export const passwordHashPattern = /^(?:pbkdf2-sha256:600000:[a-f0-9]{32}|[a-f0-9]{32}|[a-f0-9]{64}):[a-f0-9]{64}$/;
export function isLegacyPasswordHash(stored: string) {
  return !stored.startsWith(prefix);
}
function derive(password: string, salt: string, rounds: number): Promise<Buffer> {
  return new Promise((resolve, reject) =>
    pbkdf2(password, salt, rounds, 32, "sha256", (error, value) => (error ? reject(error) : resolve(value))),
  );
}
export async function hashPassword(password: string) {
  if (password.length < 12 || password.length > 128) throw new Error("Пароль должен содержать от 12 до 128 символов");
  const salt = randomBytes(16).toString("hex");
  return prefix + salt + ":" + (await derive(password, salt, iterations)).toString("hex");
}
export async function verifyPassword(password: string, stored: string) {
  if (password.length > 128 || !passwordHashPattern.test(stored)) return false;
  const legacy = isLegacyPasswordHash(stored);
  const [salt, hash] = (legacy ? stored : stored.slice(prefix.length)).split(":");
  return timingSafeEqual(await derive(password, salt, legacy ? 100_000 : iterations), Buffer.from(hash, "hex"));
}
