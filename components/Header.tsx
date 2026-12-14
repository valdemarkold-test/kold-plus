"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { logout } from "@/app/login/actions";

const HomeIcon = () => <svg viewBox="0 0 24 24" aria-hidden><path d="M3 12h4l3-8 4 16 3-8h4" /></svg>;
const PlanIcon = () => <svg viewBox="0 0 24 24" aria-hidden><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></svg>;
const UserIcon = () => <svg viewBox="0 0 24 24" aria-hidden><circle cx="12" cy="8" r="4" /><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" /></svg>;

export function Header() {
  const path = usePathname();
  const cls = (p: string) => (path === p || (p !== "/" && path.startsWith(p + "/")) ? "active" : undefined);
  return (
    <>
      <header className="topbar">
        <Link href="/" className="brand"><span className="brand-mark" /><span className="brand-text">KOLD+</span></Link>
        <nav className="topnav">
          <Link href="/" className={cls("/")}>Oversigt</Link>
          <Link href="/program" className={cls("/program")}>Program</Link>
          <Link href="/profil" className={cls("/profil")}>Min profil</Link>
          <form action={logout}><button className="linkbtn">Log ud</button></form>
        </nav>
      </header>
      <nav className="tabbar" aria-label="Menu">
        <Link href="/" className={cls("/")}><HomeIcon />Oversigt</Link>
        <Link href="/program" className={cls("/program")}><PlanIcon />Program</Link>
        <Link href="/profil" className={cls("/profil")}><UserIcon />Min profil</Link>
      </nav>
    </>
  );
}
