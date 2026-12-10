import Image from "next/image";
import Link from "next/link";
import { exercises } from "@/components/exercises";
import VibeCodingComparison from "@/components/VibeCodingComparison";

export default function LandingPage() {
  return <div className="wrap">
    <section className="intro"><div><p className="eyebrow"><i/> Student learning studio</p>
      <h1>Build software.<br/><em>Understand it.</em></h1>
      <p className="lead">A coding studio for curious students. Trace real problems, test your ideas, and learn to explain the code you build.</p>
      <div className="actions"><Link className="primary" href="/chat">Open workspace →</Link><a href="#studio">Explore exercises ↓</a></div>
    </div><figure className="atlas"><div className="plate"><span>FIELD NOTES</span><span>FIG. 01</span></div><Image src="/atlas.svg" alt="A lavender wireframe mountain range beneath a pale violet sun" width={600} height={390} priority/><figcaption><b>Atlas study</b><span>Generative terrain / Morocco</span></figcaption></figure></section>
    <section id="studio" className="studio"><p className="eyebrow">Practice library</p><h2>Pick a starting point.</h2>
    <div className="cards">{exercises.map(e=><Link href={'/chat?exercise='+e.id} className={'exercise '+e.id} key={e.id}><span className="glyph" aria-hidden="true">{e.glyph}</span><small>{e.category}</small><h3>{e.title}</h3><p>{e.description}</p><strong>Start exercise →</strong></Link>)}</div></section>
    <VibeCodingComparison/>
  </div>;
}
