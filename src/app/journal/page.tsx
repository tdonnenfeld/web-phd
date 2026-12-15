"use client";
import {useEffect, useState} from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type {Entry} from "@/lib/types";
import {JournalEditor} from "./editor";

function today() {
  const date = new Date();
  return [date.getFullYear(), String(date.getMonth()+1).padStart(2,"0"), String(date.getDate()).padStart(2,"0")].join("-");
}

export default function JournalPage() {
  const [month, setMonth] = useState(today().slice(0,7));
  const [entries, setEntries] = useState<Entry[]>([]);
  const [editing, setEditing] = useState<Entry | null | undefined>(undefined);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function load(selectedMonth: string, signal?: AbortSignal) {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/journal?month="+selectedMonth, {cache:"no-store", signal});
      if (!response.ok) throw Error("Journal unavailable");
      const data: Entry[] = await response.json();
      if (!signal?.aborted) setEntries(data);
    } catch (e) {
      if (!signal?.aborted) setError(String(e));
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    void load(month, controller.signal);
    return () => controller.abort();
  }, [month]);

  async function remove(id: string) {
    if (!confirm("Delete this daily note?")) return;
    try {
      const response = await fetch("/api/journal/"+encodeURIComponent(id), {method:"DELETE"});
      if (!response.ok) throw Error("Delete failed");
      await load(month);
    } catch (e) { setError(String(e)); }
  }

  if (editing !== undefined) {
    return <JournalEditor entry={editing ?? undefined}
      date={month === today().slice(0,7) ? today() : month+"-01"}
      onCancel={() => setEditing(undefined)}
      onSaved={() => {setEditing(undefined); void load(month);}}/>;
  }

  return (
    <>
      <h1>Journal</h1>
      <p><a href="/history">Weekly research history</a></p>
      <div className="toolbar">
        <label>Month <input type="month" value={month} onChange={e => {if(e.target.value) setMonth(e.target.value);}}/></label>
        <button onClick={() => setMonth(today().slice(0,7))}>Today</button>
        <button onClick={() => setEditing(null)}>New daily note</button>
      </div>
      {loading ? <p role="status">Loading…</p> : error ? <p className="error">{error}</p> :
        entries.length === 0 ? <p>No daily notes for this month.</p> :
        entries.map(entry => (
          <article className="entry" key={entry.id}>
            <p className="muted">{entry.date.slice(0,10)}{entry.source === "obsidian" ? " · Obsidian (read-only)" : ""}</p>
            <h2>{entry.title}</h2>
            <div className="markdown"><ReactMarkdown remarkPlugins={[remarkGfm]}>{entry.content}</ReactMarkdown></div>
            {entry.links.filter(link => link.source !== "github").map(link => <p key={link.id}><a href={link.url}>{link.label}</a></p>)}
            {entry.source !== "obsidian" && <div className="toolbar">
              <button onClick={() => setEditing(entry)}>Edit</button>
              <button onClick={() => void remove(entry.id)}>Delete</button>
            </div>}
          </article>
        ))
      }
    </>
  );
}
