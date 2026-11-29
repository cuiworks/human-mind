import type { Metadata } from "next";
import "./globals.css";
import { TopNav } from "@/components/TopNav";

export const metadata: Metadata = {
  title: "思层 · 跨学科核心知识探索",
  description:
    "以反直觉选择题、深度学术解析与跨学科关联，帮你系统拓宽 12 个学科的底层认知版图。",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body>
        <TopNav />
        <main>{children}</main>
      </body>
    </html>
  );
}
