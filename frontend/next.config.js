/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,  output: 'standalone',  images: {
    domains: ['yojanatracker.gov.in', 'cdn.yojana.in'],
  },
  async rewrites() {
    return [
      {
        source: '/api/:path*',
        destination: `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api'}/:path*`,
      },
    ]
  },
}

module.exports = nextConfig
