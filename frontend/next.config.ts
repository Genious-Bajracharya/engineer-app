import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  output: 'export',
  trailingSlash: true,
  // next/image requires this for static export
  images: { unoptimized: true },
};

export default nextConfig;
