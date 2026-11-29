"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV_ITEMS = [
  { href: "/", label: "探索台" },
  { href: "/atlas", label: "学科版图" },
  { href: "/concepts", label: "概念本" },
  { href: "/sessions", label: "历史记录" },
  { href: "/profile", label: "偏好档案" },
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
          <span>思层 · 跨学科通识</span>
        </Link>

        <nav className="nav-links" aria-label="主导航">
          {NAV_ITEMS.map((item) => {
            const isActive =
              item.href === "/"
                ? pathname === "/" || pathname.startsWith("/quiz")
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
