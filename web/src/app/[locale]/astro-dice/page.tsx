"use client";

import { useState } from "react";
import { TopBar } from "@/components/shell/TopBar";
import { ResultExits } from "@/components/divination/ResultExits";
import { stars } from "@/i18n/stars";
import { useI18n } from "@/i18n/provider";
import { rollAstro } from "@/lib/divination";

const glyphs = ["☉☽☿♀♂♃♄♅♆♇☊☋", "♈♉♊♋♌♍♎♏♐♑♒♓"];
export default function AstroDice() {
  const { locale, t, href } = useI18n();
  const s = stars[locale];
  const [roll, setRoll] = useState<ReturnType<typeof rollAstro> | null>(null);
  const [b, z, h] = roll ?? [0, 0, 0];
  const names = [s.bodies[b], s.signs[z], String(h + 1)];
  const values = [s.focus[b], s.style[z], s.area[h]];
  const question = s.ask.replace("{area}", values[2]).replace("{focus}", values[0]).replace("{style}", values[1]);
  return (
    <main className="min-h-dvh pb-10">
      <TopBar title={s.dice} backHref={href("/explore#tarot")} />
      <div className="flex flex-col items-center gap-5 px-4 pt-5 text-center">
        <span className="rounded-full bg-[var(--chip-on)] px-3 py-1 text-xs text-muted">{t.common.entertainment}</span>
        <h1 className="serif text-2xl font-bold">{s.prompt}</h1>
        <p className="max-w-sm text-sm leading-6 text-muted">{s.intro}</p>
        <div className="relative grid w-full grid-cols-3 gap-2 py-6" aria-live="polite">
          <div aria-hidden className="pointer-events-none absolute inset-0 rounded-[50%] border border-line bg-[radial-gradient(ellipse,rgba(130,147,245,.24),transparent_68%)]" />
          {s.labels.map((label, i) => (
            <div key={label} className="glass relative flex min-w-0 flex-col items-center gap-2 rounded-[26px] px-1 py-5">
              <span className="text-xs text-muted">{label}</span>
              <span className="serif grid size-16 place-items-center rounded-[22px] bg-[var(--chip-on)] text-3xl text-accent" aria-hidden>
                {roll ? i < 2 ? glyphs[i][roll[i]] + "︎" : h + 1 : ["✧", "✦", "✧"][i]}
              </span>
              {roll && <><strong className="text-sm [overflow-wrap:anywhere]">{names[i]}</strong><span className="text-[13px] text-muted [overflow-wrap:anywhere]">{values[i]}</span></>}
            </div>
          ))}
        </div>
        {roll ? <>
          <p role="status" className="serif px-2 text-lg font-semibold leading-8">{question}</p>
          <ResultExits recommendation={null} journal={{ kind: "ASTRO_DICE", label: s.dice + " · " + names.join(" / "), prompt: question }}
            secondary={{ label: s.reroll, icon: "refresh", onClick: () => setRoll(rollAstro()) }} />
        </> : <button className="btn-primary w-full" onClick={() => setRoll(rollAstro())}>{s.roll}</button>}
      </div>
    </main>
  );
}
