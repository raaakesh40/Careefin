import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["firebase-admin", "@prisma/client", "prisma"],
  allowedDevOrigins: ["*"],
};

export default nextConfig;
