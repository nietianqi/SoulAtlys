import { quizFlow } from "@/i18n/quizFlow";
import { useI18n } from "@/i18n/provider";
import { Icon } from "./icons";

export function QuizSteps({ step }: { step: number }) {
  const { locale } = useI18n();
  return <ol className="flex items-center justify-center gap-3 py-1 text-xs">
    {quizFlow[locale].steps.map((name,i) =>
      <li key={name} aria-current={i===step?"step":undefined}
        className="flex items-center gap-1.5 text-muted aria-[current=step]:font-semibold aria-[current=step]:text-tab">
        {i>0 && <span className="h-px w-3 bg-line"/>}
        <span className="grid size-5 place-items-center rounded-full bg-[var(--chip-on)] text-tab">
          {i<step ? <Icon name="check" size={13}/> : i+1}
        </span>{name}
      </li>)}
  </ol>;
}

export function QuizReview({ rows, edit, disabled }: {
  rows: { prompt: string; answer: string; flagged?: boolean }[];
  edit: (index: number) => void;
  disabled?: boolean;
}) {
  const { locale } = useI18n();
  const c = quizFlow[locale];
  return <div className="grid gap-3">
    <p className="text-sm leading-6 text-muted">{c.hint}</p>
    {rows.map((row,i) =>
      <button key={i} disabled={disabled} onClick={()=>edit(i)}
        className="glass flex items-start gap-3 rounded-2xl px-4 py-3 text-left text-sm leading-6">
        <span className="grid size-6 shrink-0 place-items-center rounded-full bg-[var(--chip-on)] text-xs text-tab">{i+1}</span>
        <span className="min-w-0 flex-1">
          {row.flagged && <span className="mb-1 flex items-center gap-1 text-xs text-accent"><Icon name="bookmark" size={14}/>{c.marked}</span>}
          {row.prompt}<strong className="mt-1 block text-tab">{row.answer}</strong>
        </span>
        <Icon name="pen" size={16} className="mt-1 shrink-0 text-muted" aria-label={c.edit}/>
      </button>)}
  </div>;
}
