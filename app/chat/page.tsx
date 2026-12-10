import { Suspense } from "react";
import Notebook from "./Notebook";
export default function Chat() {
  return <Suspense fallback={<p className="wrap">Opening your exercise…</p>}><Notebook/></Suspense>;
}
