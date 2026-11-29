/** @type {import('next').NextConfig} */
const nextConfig = {
  serverExternalPackages: ["pg", "@electric-sql/pglite", "exceljs", "nodemailer", "@vercel/blob"],
  // schema.sql is read at runtime: make sure it ships with the serverless functions
  outputFileTracingIncludes: { "/**": ["./schema.sql"] },
};
export default nextConfig;
