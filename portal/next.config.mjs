/** @type {import('next').NextConfig} */
const nextConfig = {
  // Server-only envs (integration credentials, service role key) must never be
  // exposed via NEXT_PUBLIC_. Enforced by convention + lint in reviews.
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        ],
      },
    ];
  },
};

export default nextConfig;
