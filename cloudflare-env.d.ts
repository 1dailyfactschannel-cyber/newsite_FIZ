declare namespace Cloudflare {
  interface Env {
    DB?: D1Database;
    BUCKET?: R2Bucket;
    DEV_BOOTSTRAP?: string;
    APP_ORIGIN?: string;
  }
}
