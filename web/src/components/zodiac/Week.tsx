import { Fill, When } from "@/components/sky/When";
import { MoonShape } from "@/components/sky/MoonShape";
import { skyTexts } from "@/content/sky";
import type { Locale } from "@/i18n/config";
import { stars } from "@/i18n/stars";
import { zodiacCopy } from "@/i18n/zodiac";
import { DAY, focusSign, houseOf, type Week as WeekSky } from "@/lib/sky";

const TOKYO = "Asia/Tokyo";

/** 一个星座的本周运势：看太阳、水星、金星、火星和月亮这周走到自己的第几宫，每宫写一件生活里的事 */
export function Week({ locale, sign, week }: { locale: Locale; sign: number; week: WeekSky }) {
  const c = zodiacCopy[locale];
  const { signs, bodies } = stars[locale];
  const { houses } = skyTexts[locale];
  const name = signs[sign];
  const own = (text: string) => text.replaceAll("{sign}", name);
  const house = (at: number) => houses[houseOf(sign, at)];
  const focus = house(focusSign(week));
  const middle = week.start + 3.5 * DAY;
  const { lunation } = week;
  return (
    <section aria-labelledby="week" className="glass-strong flex w-full flex-col gap-4 rounded-[26px] px-5 py-5">
      <div>
        <h2 id="week" className="serif text-[20px] font-bold leading-snug">{own(c.week)}</h2>
        <p className="mt-0.5 text-[13px] text-muted">
          <When at={week.start} as="day" zone={TOKYO} /> – <When at={week.end - 1} as="day" zone={TOKYO} />
        </p>
      </div>
      <div className="rounded-2xl bg-[var(--chip-on)] px-4 py-3">
        <p className="text-[16px] font-semibold leading-7">{c.theme.replace("{area}", focus.area)}</p>
        <p className="mt-1 text-[13px] text-muted">{c.step}</p>
        <p className="text-[15px] leading-7">{focus.step}</p>
      </div>
      {lunation && (
        <p className="flex items-start gap-3 text-[15px] leading-7">
          <MoonShape angle={lunation.phase * 90} size={26} className="mt-0.5 shrink-0" />
          <span><Fill text={lunation.phase ? c.fullMoon : c.newMoon} with={{ time: <When at={lunation.at} />, sign: signs[lunation.sign], area: house(lunation.sign).area }} /></span>
        </p>
      )}
      <dl className="flex flex-col gap-3.5">
        {week.stars.map(({ star, moves }) => {
          const key = star.toLowerCase() as "sun" | "mercury" | "venus" | "mars";
          const body = bodies[BODY[star]];
          // 周中换了星座：正文写待得久的那个，另外说一句什么时候换
          const main = moves.findLast((m) => m.at <= middle) ?? moves[0];
          const other = moves.find((m) => m !== main);
          const here = house(main.sign);
          return (
            <div key={star}>
              <dt className="text-[13px] text-muted">{c.star.replace("{star}", body).replace("{area}", here.area)}</dt>
              <dd className="text-[15px] leading-7">
                {here[key]}
                {other && (
                  <span className="block text-[13px] leading-6 text-muted">
                    <Fill text={other.at > main.at ? c.starMoves : c.starBefore} with={{ time: <When at={Math.max(other.at, main.at)} />, sign: signs[other.sign], area: house(other.sign).area }} />
                  </span>
                )}
              </dd>
            </div>
          );
        })}
      </dl>
      {week.turns.map(({ star, at, begins }) => (
        <p key={at} className="text-[15px] leading-7">
          <Fill text={begins ? c.begins : c.ends} with={{ time: <When at={at} />, star: bodies[BODY[star]] }} />
        </p>
      ))}
      <div>
        <h3 className="text-[13px] text-muted">{c.moonDays}</h3>
        <ul className="mt-1 flex flex-col gap-1 text-[14px] leading-6">
          {week.moon.map((m, i) => (
            <li key={m.at} className="flex gap-3">
              <span className="w-[108px] shrink-0 text-muted"><When at={i ? m.at : week.start} /></span>
              <span>{house(m.sign).moon}</span>
            </li>
          ))}
        </ul>
      </div>
      <p className="text-[12px] leading-5 text-soft">{own(c.weekNote)}</p>
    </section>
  );
}

/** 在 i18n/stars.ts 的 bodies 里的位置 */
const BODY = { Sun: 0, Mercury: 2, Venus: 3, Mars: 4 } as const;
