import type { Metadata } from "next";
import "./globals.css";
import { TopNav } from "@/components/TopNav";

export const metadata: Metadata = {
  title: "思层 · 跨领域思维与创造力训练教练",
  description:
    "以 8 阶段苏格拉底式引导、隐藏底牌机制与思维盲区档案驱动的个人跨界思维训练系统。",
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
