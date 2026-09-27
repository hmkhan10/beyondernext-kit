/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,

  // Only these hosts are allowed in next/image. Add your own as you need them —
  // leaving this wide open is how random hotlinked images end up on your bill.
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'lh3.googleusercontent.com' }, // Google OAuth avatars
      { protocol: 'https', hostname: 'avatars.githubusercontent.com' }, // GitHub OAuth avatars
      { protocol: 'https', hostname: 'images.unsplash.com' },
    ],
  },
};

export default nextConfig;
