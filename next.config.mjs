import createBundleAnalyzer from '@next/bundle-analyzer';

// ANALYZE=true npm run build writes the treemap report. Headless here, so
// it never tries to pop a browser.
const withBundleAnalyzer = createBundleAnalyzer({
  enabled: process.env.ANALYZE === 'true',
  openAnalyzer: false,
});

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,

  experimental: {
    // Barrel packages resolve per named import instead of the whole entry.
    optimizePackageImports: ['lucide-react'],
  },

  // Only these hosts are allowed in next/image. Add your own as you need them.
  // Leaving this wide open is how random hotlinked images end up on your bill.
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'lh3.googleusercontent.com' }, // Google OAuth avatars
      { protocol: 'https', hostname: 'avatars.githubusercontent.com' }, // GitHub OAuth avatars
      { protocol: 'https', hostname: 'images.unsplash.com' },
    ],
  },

  webpack: (config, { isServer }) => {
    // splitChunks is `false` in dev, so guard the object before writing to it.
    const splitChunks = config.optimization.splitChunks;
    if (!isServer && splitChunks) {
      splitChunks.cacheGroups = {
        ...(splitChunks.cacheGroups ?? {}),
        // framer-motion in its own long-lived chunk: a copy change never
        // re-downloads it. Next's built-in `framework` group stays untouched.
        motion: {
          test: /[\\/]node_modules[\\/]framer-motion[\\/]/,
          name: 'motion',
          chunks: 'all',
          priority: 30,
        },
      };
    }
    return config;
  },
};

export default withBundleAnalyzer(nextConfig);
