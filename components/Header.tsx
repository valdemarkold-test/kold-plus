"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { logout } from "@/app/login/actions";
import { OfflineBanner } from "./OfflineBanner";
import { Logo } from "./Logo";

const HomeIcon = () => <svg viewBox="0 0 24 24" aria-hidden><path d="M3 12h4l3-8 4 16 3-8h4" /></svg>;
const PlanIcon = () => <svg viewBox="0 0 24 24" aria-hidden><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></svg>;
const UserIcon = () => <svg viewBox="0 0 24 24" aria-hidden><circle cx="12" cy="8" r="4" /><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" /></svg>;
const ClaudeIcon = () => <svg viewBox="0 0 24 24" aria-hidden><path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M5.6 18.4l2.8-2.8M15.6 8.4l2.8-2.8" /></svg>;
const OutIcon = () => <svg viewBox="0 0 24 24" aria-hidden><path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l5-5-5-5M15 12H4" /></svg>;

const LINKS = [
  { href: "/", label: "Oversigt", Icon: HomeIcon },
  { href: "/program", label: "Program", Icon: PlanIcon },
  { href: "/claude", label: "Claude", Icon: ClaudeIcon },
  { href: "/profil", label: "Min profil", Icon: UserIcon },
];

export function Header() {
  const path = usePathname();
  const active = (p: string) => path === p || (p !== "/" && path.startsWith(p + "/"));
  return (
    <>
      <header className="topbar">
        <div className="topbar-inner">
          <Link href="/" className="brand" aria-label="KOLD+ – til oversigten"><Logo size={24} /></Link>
          <nav className="topnav" aria-label="Hovedmenu">
            {LINKS.map(({ href, label }) => (
              <Link key={href} href={href} className={active(href) ? "active" : undefined} aria-current={active(href) ? "page" : undefined}>{label}</Link>
            ))}
          </nav>
          <form action={logout} className="topbar-out" data-logout>
            <button className="iconbtn" aria-label="Log ud" title="Log ud"><OutIcon /></button>
          </form>
        </div>
      </header>
      <OfflineBanner />
      <nav className="tabbar" aria-label="Menu">
        {LINKS.map(({ href, label, Icon }) => (
          <Link key={href} href={href} className={active(href) ? "active" : undefined} aria-current={active(href) ? "page" : undefined}><Icon />{label}</Link>
        ))}
      </nav>
    </>
  );
}
