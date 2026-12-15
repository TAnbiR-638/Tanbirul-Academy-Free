const nextConfig = {
  reactStrictMode: true,
  // Course and blog covers can be any URL typed in by staff, so they are
  // rendered with <img> rather than next/image. Nothing to allow-list here.
  eslint: { ignoreDuringBuilds: true },
  // Room for a 2 MB course cover plus the other form fields (the default is 1 MB).
  experimental: { serverActions: { bodySizeLimit: '3mb' } },
};

export default nextConfig;
