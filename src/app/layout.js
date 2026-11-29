import "./globals.css";

export const metadata = {
  title: "StockLens — Bank Stock Audit",
  description: "Stock verification, drawing power and bank-format reports for stock auditors.",
  manifest: "/manifest.json",
  icons: { icon: "/icon.svg", apple: "/icon.svg" },
  appleWebApp: { capable: true, title: "StockLens", statusBarStyle: "default" },
};

export const viewport = {
  themeColor: "#0f1b2d",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
