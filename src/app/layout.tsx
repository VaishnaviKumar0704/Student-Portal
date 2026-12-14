import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Northfield University Student Portal",
  description: "Student and academic services portal for Northfield University.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
