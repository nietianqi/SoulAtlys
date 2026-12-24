"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useI18n } from "@/i18n/provider";
import { isValidMonthDay } from "@/lib/divination";
import { SIGN_SLUGS, signOfDay } from "@/lib/zodiac";

/** 不知道自己的星座时，填生日的月和日，直接打开对应的星座页 */
export function FindSign() {
  const { t, href } = useI18n();
  const router = useRouter();
  const [month, setMonth] = useState("");
  const [day, setDay] = useState("");
  const [invalid, setInvalid] = useState(false);

  const find = () => {
    const [m, d] = [Number(month), Number(day)];
    const valid = isValidMonthDay(m, d);
    setInvalid(!valid);
    if (valid) router.push(href(`/zodiac/${SIGN_SLUGS[signOfDay(m, d)]}`));
  };

  const pick = (label: string, value: string, set: (v: string) => void, count: number) => (
    <label className="flex flex-1 items-center gap-1.5">
      <select
        value={value}
        onChange={(e) => {
          set(e.target.value);
          setInvalid(false);
        }}
        className="field min-h-12 flex-1 rounded-2xl"
        aria-label={label}
      >
        <option value="">—</option>
        {Array.from({ length: count }, (_, i) => <option key={i + 1} value={i + 1}>{i + 1}</option>)}
      </select>
      <span className="text-[15px] text-muted">{label}</span>
    </label>
  );

  return (
    <section aria-labelledby="by-birthday" className="glass flex flex-col gap-3 rounded-[24px] px-5 py-4">
      <h2 id="by-birthday" className="text-[15px] font-semibold">{t.zodiac.byBirthday}</h2>
      <div className="flex items-center gap-2">
        {pick(t.zodiac.month, month, setMonth, 12)}
        {pick(t.zodiac.day, day, setDay, 31)}
      </div>
      {invalid && <p role="alert" className="text-[13px] text-danger">{t.zodiac.invalid}</p>}
      <button type="button" onClick={find} disabled={!month || !day} className="btn-primary">{t.zodiac.find}</button>
      <p className="text-[12px] leading-5 text-soft">{t.zodiac.onlyMonthDay}</p>
    </section>
  );
}
