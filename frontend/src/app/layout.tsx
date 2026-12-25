import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SignSafe — Read the fine print before you sign",
  description:
    "Multilingual AI detector for hidden charges, bundled products, and risky signature boxes in Indian bank, insurance, loan, and lease documents.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
