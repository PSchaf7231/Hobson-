/** @type {import('next').NextConfig} */
const nextConfig = {
  // Keep the database drivers out of the webpack bundle; they load at runtime.
  experimental: {
    serverComponentsExternalPackages: ["pg", "@electric-sql/pglite"],
  },
};

export default nextConfig;
