"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV_ITEMS = [
  { href: "/", label: "训练台" },
  { href: "/sessions", label: "历史复盘" },
  { href: "/growth", label: "成长曲线" },
  { href: "/profile", label: "盲区档案" },
  { href: "/tasks", label: "验证任务" },
  { href: "/settings", label: "模型设置" },
];

export function TopNav() {
  const pathname = usePathname();

  return (
    <header className="top-nav">
      <div className="top-nav-inner">
        <Link href="/" className="brand-mark">
          <span className="brand-strata-icon" aria-hidden="true">
            <span />
            <span />
            <span />
            <span />
          </span>
          <span>思层 Mind Gym</span>
        </Link>

        <nav className="nav-links" aria-label="主导航">
          {NAV_ITEMS.map((item) => {
            const isActive =
              item.href === "/"
                ? pathname === "/" || pathname.startsWith("/train")
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`nav-link${isActive ? " active" : ""}`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
