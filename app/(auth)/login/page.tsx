import Link from "next/link";
export default function Login() {
  return <section className="wrap account"><p className="eyebrow">Account access</p><h1>Welcome to the studio.</h1><p>Sign-in is unavailable. You can explore the exercises as a guest.</p><Link className="primary" href="/chat">Enter workspace →</Link></section>;
}
