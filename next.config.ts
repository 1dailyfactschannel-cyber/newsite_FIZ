import type { NextConfig } from "next";
const nextConfig: NextConfig = {
  output: "standalone",
  async rewrites() {
    if (process.env.NODE_ENV !== "development") return [];
    return [
      {source:"/api/:path*",destination:"http://127.0.0.1:3001/api/:path*"},
      {source:"/lk",destination:"http://127.0.0.1:5173/lk/"},
      {source:"/lk/:path*",destination:"http://127.0.0.1:5173/lk/:path*"},
      {source:"/admin",destination:"http://127.0.0.1:5174/admin/"},
      {source:"/admin/:path*",destination:"http://127.0.0.1:5174/admin/:path*"},
      {source:"/service",destination:"http://127.0.0.1:5175/service/"},
      {source:"/service/:path*",destination:"http://127.0.0.1:5175/service/:path*"},
    ];
  },
};
export default nextConfig;
