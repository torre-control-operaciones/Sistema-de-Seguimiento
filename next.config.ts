import type { NextConfig } from 'next';

const REPO = 'Sistema-de-Seguimiento';

const nextConfig: NextConfig = {
  output: 'export',
  trailingSlash: true,
  images: { unoptimized: true },
  basePath: '/' + REPO,
  assetPrefix: '/' + REPO + '/',
  reactStrictMode: true,
};

export default nextConfig;
