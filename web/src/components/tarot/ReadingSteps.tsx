import { useI18n } from "@/i18n/provider";
import { reading } from "@/i18n/reading";

export function ReadingSteps({step}:{step:number}){
  const {locale}=useI18n();
  return <ol className="relative mx-auto flex w-full max-w-sm items-center justify-center gap-1 text-xs sm:gap-2">
    {reading[locale].steps.map((text,i)=><li key={text} aria-current={i===step?"step":undefined}
      className="flex items-center gap-1.5 text-center opacity-70 aria-[current=step]:font-semibold aria-[current=step]:opacity-100">
      {i>0&&<span aria-hidden className="h-px w-2 shrink-0 bg-current opacity-40"/>}
      <span className="grid size-5 shrink-0 place-items-center rounded-full border border-current text-[11px]">{i<step?"✓":i+1}</span>{text}
    </li>)}
  </ol>;
}
