"use client";
import { operations } from "@/i18n/operations";
import { growth } from "@/i18n/growth";
import { discovery } from "@/i18n/discovery";
import { passwordCopy } from "@/i18n/password";
import { myGrowth } from "@/i18n/myGrowth";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";
import { Icon, type IconName } from "@/components/icons";
import { LegalLinks } from "@/components/legal/LegalLinks";
import { locales, localeNames, type Locale } from "@/i18n/config";
import { useI18n } from "@/i18n/provider";
import { api } from "@/lib/api";
import { useBrowserValue, useApi } from "@/lib/hooks";
import { useSession } from "@/lib/session";
import { features, stage } from "@/lib/stage";
import { applyTheme, currentTheme, subscribeTheme, type AppTheme } from "@/lib/theme";
import { automaticLabel } from "@/i18n/usual";
import { browserLocale, savedLocale, switchLocale } from "@/lib/usualLocale";

export default function MePage() {
  const { t, href, locale } = useI18n();
  const { user, ready, signOut } = useSession();
  const pathname = usePathname();
  const theme = useSyncExternalStore<AppTheme | null>(subscribeTheme, currentTheme, () => null);
  const pickTheme = (next: AppTheme) => applyTheme(next);
  // 生命灵数勾选“记住生日”时保存的生日，本人可在这里删除（PRD F13）
  const birthday = useApi<{ birthday: string | null }>(user ? "/me/birthday" : null);
  // 服务者和运营人员才显示工作台、运营后台入口（接口对其他人返回 403）
  const work = useApi<unknown>(user && features.services ? "/work/me" : null,locale,String(user?.id));
  const ops = useApi<unknown>(user && features.services ? "/ops/me" : null,locale,String(user?.id));
  // 密码入口放在账号卡片里：放进下面的列表时，手机上第一屏正好被底部导航挡住
  const password = useApi<{ set: boolean }>(user ? "/auth/password" : null);
  const words = passwordCopy[locale];
  const savedBirthday = user ? birthday.data?.birthday : null;

  const deleteBirthday = async () => {
    if (!window.confirm(t.me.deleteBirthdayConfirm)) return;
    await api("/me/birthday", { method: "DELETE" });
    birthday.setData({ birthday: null });
  };

  const manual = useBrowserValue(savedLocale);
  const pickLocale = (choice: Locale | null) => {
    const next = choice ?? browserLocale();
    return switchLocale(next, !!user, pathname.replace(`/${locale}`, `/${next}`) + window.location.search + window.location.hash, !choice);
  };

  const rows: { icon: IconName; label: string; path: string }[] = [
    { icon: "book", label: myGrowth[locale].title, path: "/my-growth" },
    ...(features.services ? [{ icon: "calendar" as const, label: t.me.bookings, path: "/bookings" }] : []),
    ...(user ? [{ icon: "bell" as const, label: t.me.notifications, path: "/notifications" }] : []),
    ...(features.community ? [{ icon: "people" as const, label: t.me.community, path: "/community/me" }] : []),
    ...(work.data || work.error?.code==="NOT_PROVIDER" ? [{ icon: "briefcase" as const, label: work.data?t.me.work:operations[locale].apply, path: "/work" }] : []),
    ...(features.membership ? [{ icon: "sparkle" as const, label: growth[locale].title, path: "/growth" }] : []),
    ...(features.readerPilot ? [{ icon: "cards" as const, label: discovery[locale].reader, path: "/reader" }] : []),
    ...(ops.data ? [{ icon: "check" as const, label: t.me.ops, path: "/ops" }] : []),
    { icon: "lock", label: user ? t.privacy.title : t.privacy.ticket, path: user ? "/privacy" : "/privacy/ticket" },
    { icon: "lifebuoy", label: t.common.help, path: "/help" },
  ];

  return (
    <main className="me-view flex flex-col gap-5 px-4 pt-[max(20px,env(safe-area-inset-top))]">
      <h1 className="serif px-1 text-[30px] font-bold">{t.me.title}</h1>

      <section className="glass-strong flex items-center gap-4 rounded-[26px] px-5 py-4">
        <span className="flex size-14 shrink-0 items-center justify-center rounded-full bg-[linear-gradient(135deg,var(--primary-from),var(--primary-to))] text-[var(--on-primary)]">
          <Icon name="moon" size={26} />
        </span>
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-[18px] font-semibold">{user ? user.displayName : t.me.guest}</span>
          <span className="text-[13px] leading-5 text-muted [overflow-wrap:anywhere]">{user ? user.email : t.me.loginHint}</span>
          {user && (
            <Link href={href("/password")} className="-mb-2 flex min-h-11 items-center gap-1 self-start text-[14px] font-semibold text-tab">
              {password.data ? (password.data.set ? words.changeTitle : words.setTitle) : words.row}
              <Icon name="chevronRight" size={15} />
            </Link>
          )}
        </div>
        {/* 还不知道有没有登录时先占住位置，免得按钮一出来就把旁边的字挤成两行 */}
        {!user && (
          <Link href={href("/login")} className={`btn-primary !min-h-10 !px-5 !text-[15px] ${ready ? "" : "invisible"}`}>
            {t.me.login}
          </Link>
        )}
      </section>

      <section aria-labelledby="theme" className="flex flex-col gap-2">
        <h2 id="theme" className="px-1 text-[14px] text-muted">
          {t.me.theme}
        </h2>
        <div role="radiogroup" aria-labelledby="theme" className="grid grid-cols-2 gap-3">
          {(["moon", "night"] as const).map((key) => (
            <button
              key={key}
              type="button"
              role="radio"
              aria-checked={theme === key}
              onClick={() => pickTheme(key)}
              className={`glass flex min-h-[100px] flex-row items-end justify-between gap-1 overflow-hidden rounded-[22px] p-4 text-left ${
                theme === key ? "ring-2 ring-[var(--tab-active)]" : ""
              }`}
              style={{
                backgroundSize:"cover",backgroundPosition:"center",backgroundImage:
                  key === "moon"
                    ? "linear-gradient(25deg,#e8eeff 4%,#cedaff55 70%),url(/art/moon/hero-lake.webp)"
                    : "linear-gradient(25deg,#070b1b 4%,#080e2730 70%),url(/art/night/hero-lake.webp)",
              }}
            >
              <span className={`serif text-[18px] font-bold ${key === "moon" ? "text-[#1b2150]" : "text-[#f4e3bd]"}`}>{t.me[key]}</span>
              {theme === key && <Icon name="check" size={18} className={key === "moon" ? "text-[#1b2150]" : "text-[#f4e3bd]"} />}
            </button>
          ))}
        </div>
      </section>

      <section aria-labelledby="lang" className="flex flex-col gap-2">
        <h2 id="lang" className="flex items-center gap-1.5 px-1 text-[14px] text-muted">
          <Icon name="globe" size={15} />
          {t.me.language}
        </h2>
        <button type="button" aria-pressed={manual === null} onClick={() => pickLocale(null)}
            className="glass min-h-11 rounded-full px-4 text-[14px] text-muted aria-pressed:font-semibold aria-pressed:text-tab">
            {manual === null && "✓ "}{automaticLabel[locale]}
          </button>
          <div className="glass grid grid-cols-4 rounded-full p-1">
          {locales.map((l) => (
            <button
              key={l}
              type="button"
              lang={l}
              aria-pressed={l === manual}
              onClick={() => pickLocale(l)}
              className={`min-h-10 rounded-full text-[14px] ${l === manual ? "glass-strong font-semibold text-tab" : "text-muted"}`}
            >
              {localeNames[l]}
            </button>
          ))}
        </div>
      </section>

      {savedBirthday && (
        <section aria-labelledby="privacy" className="flex flex-col gap-2">
          <h2 id="privacy" className="flex items-center gap-1.5 px-1 text-[14px] text-muted">
            <Icon name="lock" size={14} />
            {t.me.privacy}
          </h2>
          <div className="glass flex items-center gap-3 rounded-[22px] py-3 pl-5 pr-3">
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="text-[15px]">
                {t.me.birthday} · {new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "UTC" }).format(new Date(`${savedBirthday}T00:00:00Z`))}
              </span>
              <span className="text-[12px] leading-5 text-soft">{t.me.birthdayHint}</span>
            </span>
            <button type="button" onClick={deleteBirthday} className="min-h-11 shrink-0 rounded-full px-3 text-[14px] text-danger">
              {t.me.deleteBirthday}
            </button>
          </div>
        </section>
      )}

      <nav className="glass flex flex-col rounded-[22px] px-2">
        {rows.map((r, i) => (
          <Link
            key={r.label}
            href={href(r.path)}
            className={`flex min-h-14 items-center gap-3 px-3 ${i < rows.length - 1 ? "border-b border-[var(--line)]" : ""}`}
          >
            <Icon name={r.icon} size={20} className={r.icon === "lifebuoy" ? "text-danger" : ""} />
            <span className="flex-1 text-[16px]">{r.label}</span>
            <Icon name="chevronRight" size={18} className="text-soft" />
          </Link>
        ))}
      </nav>

      {user && (
        <button type="button" onClick={signOut} className="btn-ghost glass">
          {t.me.logout}
        </button>
      )}
      <LegalLinks />
      <p className="-mt-3 pb-2 text-center text-[12px] text-soft">SoulAtlys · M{stage}</p>
    </main>
  );
}
