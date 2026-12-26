import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    serverActions: { bodySizeLimit: "4mb" },
  },
  serverExternalPackages: ["@prisma/client", "bcryptjs", "node-pty"],
};

export default nextConfig;
