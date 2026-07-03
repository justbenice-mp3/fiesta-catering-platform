/** @type {import('next').NextConfig} */
const nextConfig = {
  serverExternalPackages: ['square'],
  async headers() {
    return [
      {
        source: '/images/:path*.mp4',
        headers: [
          { key: 'Accept-Ranges', value: 'bytes' },
          { key: 'Cache-Control', value: 'public, max-age=31536000' },
        ],
      },
    ];
  },
};

module.exports = nextConfig;
