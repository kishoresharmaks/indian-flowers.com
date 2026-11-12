/** @type {import('next').NextConfig} */
const nextConfig = {
  // output: 'standalone', // Disabled so standard `pm2 / next start` runs cleanly without standalone warning
  reactStrictMode: true,
  swcMinify: true,
  eslint: {
    // Avoid running ESLint on server builds; run `npm run lint` during local dev
    ignoreDuringBuilds: true,
  },
  typescript: {
    // Skip typechecking during production build on VPS to avoid OOM memory locks
    ignoreBuildErrors: true,
  },
  experimental: {
    // Tree-shake heavy libraries and eliminate barrel file parsing to accelerate builds
    optimizePackageImports: [
      'lucide-react',
      'bcryptjs',
      'exceljs',
      'jspdf',
      'jspdf-autotable',
      'xlsx',
      'google-auth-library',
    ],
  },
  images: {
    // Next.js image optimization active with standalone output.
    unoptimized: false,
    formats: ['image/avif', 'image/webp'],
    minimumCacheTTL: 2592000,
    deviceSizes: [320, 384, 480, 640, 750, 828, 1080, 1200, 1440, 1920],
    imageSizes: [16, 32, 48, 64, 96, 128, 240, 256, 320, 384],
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**',
      },
      {
        protocol: 'http',
        hostname: '**',
      },
    ],
  },
  async redirects() {
    return [
      {
        source: '/privacy-policy',
        destination: '/policy/privacy-policy',
        permanent: true,
      },
      {
        source: '/privacy-policy/',
        destination: '/policy/privacy-policy',
        permanent: true,
      },
      {
        source: '/about-us',
        destination: '/about',
        permanent: true,
      },
      {
        source: '/about-us/',
        destination: '/about',
        permanent: true,
      },
      {
        source: '/contact-us',
        destination: '/contact',
        permanent: true,
      },
      {
        source: '/contact-us/',
        destination: '/contact',
        permanent: true,
      },
      {
        source: '/contact-us-2',
        destination: '/contact',
        permanent: true,
      },
      {
        source: '/contact-us-2/',
        destination: '/contact',
        permanent: true,
      },
      {
        source: '/my-account',
        destination: '/account',
        permanent: true,
      },
      {
        source: '/my-account/',
        destination: '/account',
        permanent: true,
      },
      {
        source: '/my-account-2',
        destination: '/account',
        permanent: true,
      },
      {
        source: '/my-account-2/',
        destination: '/account',
        permanent: true,
      },
      {
        source: '/registration',
        destination: '/register',
        permanent: true,
      },
      {
        source: '/registration/',
        destination: '/register',
        permanent: true,
      },
      {
        source: '/register-here',
        destination: '/register',
        permanent: true,
      },
      {
        source: '/register-here/',
        destination: '/register',
        permanent: true,
      },
      {
        source: '/home',
        destination: '/',
        permanent: true,
      },
      {
        source: '/home/',
        destination: '/',
        permanent: true,
      },
      {
        source: '/home-2',
        destination: '/',
        permanent: true,
      },
      {
        source: '/home-2/',
        destination: '/',
        permanent: true,
      },
      {
        source: '/indian-pooja-items',
        destination: '/product-category/pooja-flowers',
        permanent: true,
      },
      {
        source: '/indian-pooja-items/',
        destination: '/product-category/pooja-flowers',
        permanent: true,
      },
      {
        source: '/shop/',
        destination: '/shop',
        permanent: true,
      },
      {
        source: '/cart',
        destination: '/?action=cart',
        permanent: true,
      },
      {
        source: '/cart/',
        destination: '/?action=cart',
        permanent: true,
      },
      {
        source: '/checkout',
        destination: '/?action=checkout',
        permanent: true,
      },
      {
        source: '/checkout/',
        destination: '/?action=checkout',
        permanent: true,
      },
      {
        source: '/products',
        destination: '/shop',
        permanent: true,
      },
      {
        source: '/products/',
        destination: '/shop',
        permanent: true,
      },
      {
        source: '/catalog',
        destination: '/shop',
        permanent: true,
      },
      {
        source: '/catalog/',
        destination: '/shop',
        permanent: true,
      },
      {
        source: '/all-products',
        destination: '/shop',
        permanent: true,
      },
      {
        source: '/all-products/',
        destination: '/shop',
        permanent: true,
      },
      {
        source: '/terms',
        destination: '/policy/terms-and-conditions',
        permanent: true,
      },
      {
        source: '/terms/',
        destination: '/policy/terms-and-conditions',
        permanent: true,
      },
      {
        source: '/terms-and-conditions/',
        destination: '/policy/terms-and-conditions',
        permanent: true,
      },
      {
        source: '/shipping',
        destination: '/policy/shipping-policy',
        permanent: true,
      },
      {
        source: '/shipping/',
        destination: '/policy/shipping-policy',
        permanent: true,
      },
      {
        source: '/shipping-policy/',
        destination: '/policy/shipping-policy',
        permanent: true,
      },
      {
        source: '/refunds',
        destination: '/policy/refund-policy',
        permanent: true,
      },
      {
        source: '/refunds/',
        destination: '/policy/refund-policy',
        permanent: true,
      },
      {
        source: '/refund-policy/',
        destination: '/policy/refund-policy',
        permanent: true,
      },
      {
        source: '/cancellation-policy/',
        destination: '/policy/cancellation-policy',
        permanent: true,
      },
    ];
  },
  async headers() {
    const noindexHeaders = [
      {
        key: 'X-Robots-Tag',
        value: 'noindex, nofollow',
      },
    ];

    return [
      {
        source: '/admin/:path*',
        headers: noindexHeaders,
      },
      {
        source: '/checkout/:path*',
        headers: noindexHeaders,
      },
      {
        source: '/forgot-password/:path*',
        headers: noindexHeaders,
      },
      {
        source: '/login',
        headers: noindexHeaders,
      },
      {
        source: '/register',
        headers: noindexHeaders,
      },
      {
        source: '/account/:path*',
        headers: noindexHeaders,
      },
      {
        source: '/setup/:path*',
        headers: noindexHeaders,
      },
      {
        source: '/uploads/:path*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, immutable',
          },
        ],
      },
      {
        source: '/images/:path*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, immutable',
          },
        ],
      },
      {
        source: '/_next/image/:path*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=2592000, stale-while-revalidate=86400',
          },
        ],
      },
      {
        source: '/the-indian-flowers-:slug',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, immutable',
          },
        ],
      },
      {
        source: '/apple-touch-icon.png',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, immutable',
          },
        ],
      },
      {
        source: '/favicon.ico',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, immutable',
          },
        ],
      },
      {
        source: '/(.*)',
        headers: [
          {
            key: 'X-Frame-Options',
            value: 'SAMEORIGIN',
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=()',
          },
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=63072000; includeSubDomains; preload',
          },
          {
            key: 'X-DNS-Prefetch-Control',
            value: 'on',
          },
          {
            key: 'X-XSS-Protection',
            value: '1; mode=block',
          },
          {
            // Content-Security-Policy — report-only mode first so violations are
            // surfaced without breaking the site. Switch to Content-Security-Policy
            // (enforce) once CSP-Report-Uri is monitored and no violations remain.
            key: 'Content-Security-Policy-Report-Only',
            value: [
              "default-src 'self'",
              // Next.js inline scripts and hydration require 'unsafe-inline'; lock down
              // further with nonces once next.js nonce support is wired in.
              "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://fonts.googleapis.com https://accounts.google.com https://embed.tawk.to https://*.tawk.to",
              "worker-src 'self' blob:",
              "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
              "font-src 'self' https://fonts.gstatic.com",
              "img-src 'self' data: blob: https: http: https://*.tawk.to",
              "connect-src 'self' https: wss: https://*.tawk.to wss://*.tawk.to",
              "frame-src 'self' https://accounts.google.com https://embed.tawk.to https://*.tawk.to",
              "object-src 'none'",
              "base-uri 'self'",
              "form-action 'self'",
            ].join('; '),
          },
        ],
      },
    ];
  },
};

export default nextConfig;
