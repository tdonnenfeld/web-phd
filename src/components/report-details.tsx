"use client";
import {useState} from "react";
import {GitReport} from "@/components/git-report";
import type {Document} from "@/lib/experiment-catalogue";
export function ReportDetails({document}:{document:Document}){
 const [open,setOpen]=useState(false);
 return <details onToggle={e=>setOpen(e.currentTarget.open)}><summary>{document.title}</summary>{open&&<GitReport document={document}/>}</details>;
}
