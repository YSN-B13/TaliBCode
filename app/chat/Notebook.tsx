"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { exercises, getExercise } from "@/components/exercises";

export default function Notebook() {
  const id = useSearchParams().get("exercise");
  const exercise = getExercise(id);
  const [openHintId, setOpenHintId] = useState<string | null>(null);
  return <div className="wrap desk"><aside><p className="eyebrow">Learning studio</p><h2>Exercises</h2>{exercises.map(item=><Link key={item.id} aria-current={item.id===exercise.id?"page":undefined} href={'/chat?exercise='+item.id}>{item.title}</Link>)}</aside>
    <section><p className="eyebrow">{exercise.category}</p><h1>{exercise.title}</h1><p>{exercise.description}</p><pre><code>{exercise.code}</code></pre><h3>Predict the outcome</h3><p>{exercise.question}</p><details open={openHintId===exercise.id} onToggle={event=>setOpenHintId(event.currentTarget.open?exercise.id:null)}><summary>Reveal a hint</summary><p>{exercise.hint}</p></details><Notes key={exercise.id}/></section></div>;
}

function Notes() {
  const [message,setMessage]=useState("");
  const [image,setImage]=useState<File|null>(null);
  const [notes,setNotes]=useState<{text:string; file?:string}[]>([]);
  return <form onSubmit={event=>{event.preventDefault(); if (!message.trim() && !image) return; setNotes([...notes,{text:message.trim(),file:image?.name}]);setMessage("");setImage(null);}}>
    <label htmlFor="note">Your scratchpad</label><p>Notes stay here until you leave this exercise.</p>
    <ul aria-live="polite">{notes.map((note,i)=><li key={i}>{note.text} {note.file && <small>Image reference · {note.file}</small>}</li>)}</ul>
    <textarea id="note" placeholder="What do you expect to happen?" value={message} maxLength={5000} onChange={e=>setMessage(e.target.value)}/>
    <label htmlFor="reference">Image reference (filename only)</label><input id="reference" type="file" accept="image/*" onChange={e=>{setImage(e.target.files?.[0]??null);e.target.value="";}}/>
    {image && <button type="button" onClick={()=>setImage(null)}>Remove {image.name}</button>}
    <button className="primary" disabled={!message.trim() && !image}>Add note</button></form>;
}
