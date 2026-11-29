/** @type {import('next').NextConfig} */
const nextConfig = {
  serverExternalPackages: ["pg", "@electric-sql/pglite", "exceljs", "nodemailer"],
};
export default nextConfig;
