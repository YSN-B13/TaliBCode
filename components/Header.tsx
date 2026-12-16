import Link from "next/link";

export default function Header() {
  return <header className="topbar"><div className="wrap navrow">
    <Link href="/" className="wordmark"><span aria-hidden="true" className="mark">T</span>TaliBCode</Link>
    <nav aria-label="Main navigation"><Link href="/#studio">Learning studio</Link><Link href="/#approach">Our approach</Link><Link href="/provider">Providers</Link></nav>
    <Link className="navAction" href="/chat">Workspace <span aria-hidden="true">→</span></Link>
  </div></header>;
}
