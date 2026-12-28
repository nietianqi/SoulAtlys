"use client";

import { useState } from "react";
import { discovery } from "@/i18n/discovery";
import { useI18n } from "@/i18n/provider";
import { useApi } from "@/lib/hooks";
import { api } from "@/lib/api";

type Entry = {id:number; specialty:string; lang:string; status:"PENDING"|"RETURNED"|"SHORTLISTED"; revision:number};

export function ReaderPanel({queue=false}:{queue?:boolean}) {
  const {locale,t} = useI18n();
  const d = discovery[locale];
  const rows = useApi<Entry[]>(queue ? "/readers/queue" : "/readers/me",locale);
  const [specialty,choose] = useState("TAROT");
  const [accepted,check] = useState(false);
  const [busy,wait] = useState(false);
  const [error,fail] = useState(false);
  async function submit(entry?:Entry,approve?:boolean){
    wait(true); fail(false);
    try {
      if(queue && entry) await api(`/readers/${entry.id}/review`,{method:"POST",body:{revision:entry.revision,approve},locale});
      else if(entry) await api("/readers/me",{method:"DELETE",locale});
      else await api("/readers/me",{method:"POST",body:{specialty,lang:locale,accepted},locale});
      check(false);
    } catch { fail(true); } finally { rows.reload(); wait(false); }
  }
  return <section className="glass flex flex-col gap-4 rounded-3xl p-5">
    <h2 className="font-semibold">{d.reader} · {d.pilot}</h2>
    {error && <p role="alert">{t.common.error}</p>}
    {rows.loading ? t.common.loading : rows.error ? <button className="btn-ghost glass" onClick={rows.reload}>{t.common.retry}</button> : <>
      {queue && !rows.data?.length && <p>{d.states[0]} · 0</p>}
      {rows.data?.map(r=><div key={r.id} className="grid gap-3">
        <p>#{r.id} · {r.specialty} · {r.lang} · {d.states[{PENDING:0,RETURNED:1,SHORTLISTED:2}[r.status]]}</p>
        {queue ? <><button disabled={busy} className="btn-primary" onClick={()=>submit(r,true)}>{d.approve}</button>
          <button disabled={busy} className="btn-ghost glass" onClick={()=>submit(r,false)}>{d.sendback}</button></> :
          <button disabled={busy} className="btn-ghost glass" onClick={()=>submit(r)}>{d.withdraw}</button>}
      </div>)}
      {!queue && (!rows.data?.length || rows.data[0].status==="RETURNED") && <>
        <select className="field" aria-label={d.reader} value={specialty} onChange={e=>choose(e.target.value)}>
          <option value="TAROT">Tarot · {locale}</option><option value="ASTRO">Astrology · {locale}</option>
        </select>
        <label className="flex min-h-11 items-start gap-2.5 py-2"><input type="checkbox" checked={accepted} onChange={e=>check(e.target.checked)} className="mt-0.5"/><span>{d.limits}</span></label>
        <button disabled={busy || !accepted} className="btn-primary" onClick={()=>submit()}>{d.apply}</button>
      </>}
    </>}
  </section>;
}
