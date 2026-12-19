"use client";

import { useState } from "react";
import { Avatar, Notice } from "@/components/ui";
import { useI18n } from "@/i18n/provider";
import { api } from "@/lib/api";
import { errorText, type CommunityProfile } from "@/lib/talk";

const AVATARS = ["moon", "star", "leaf", "wave", "cloud", "flower", "bird", "mountain"];

/** 社区昵称和头像，单独设置，不复用私人资料（PRD F07 公开身份） */
export function NicknameForm({ current, onSaved }: { current: CommunityProfile | null; onSaved: (p: CommunityProfile) => void }) {
  const { t } = useI18n();
  const [nickname, setNickname] = useState(current?.nickname ?? "");
  const [avatar, setAvatar] = useState(current?.avatar ?? "moon");
  const [notifyReplies, setNotify] = useState(current?.notifyReplies ?? true);
  const [err, setErr] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const save = async () => {
    setErr(null);
    setSaved(false);
    try {
      const p = await api<CommunityProfile>("/community/profile", { method: "PUT", body: { nickname: nickname.trim(), avatar, notifyReplies } });
      setSaved(true);
      onSaved(p);
    } catch (e) {
      setErr(errorText(t, e));
    }
  };

  return (
    <section className="glass flex flex-col gap-3 rounded-[22px] p-4">
      {!current && (
        <>
          <h2 className="serif text-[18px] font-semibold">{t.community.nickname.title}</h2>
          <p className="text-[13px] leading-6 text-muted">{t.community.nickname.lead}</p>
        </>
      )}
      <label className="flex flex-col gap-1 text-[13px] text-muted">
        {t.community.nickname.label}
        <input value={nickname} maxLength={20} onChange={(e) => setNickname(e.target.value)} className="field text-[15px] text-ink" />
        <span className="text-[12px] text-soft">{t.community.nickname.hint}</span>
      </label>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-[13px] text-muted">{t.community.nickname.avatar}</legend>
        <div className="flex flex-wrap gap-2">
          {AVATARS.map((a, i) => (
            <button
              key={a}
              type="button"
              aria-pressed={avatar === a}
              aria-label={`${t.community.nickname.avatar} ${i + 1}`}
              onClick={() => setAvatar(a)}
              className={`rounded-full p-0.5 ${avatar === a ? "ring-2 ring-[var(--tab-active)]" : ""}`}
            >
              <Avatar name={a} size={36} />
            </button>
          ))}
        </div>
      </fieldset>
      <label className="flex items-center gap-2 text-[14px]">
        <input type="checkbox" checked={notifyReplies} onChange={(e) => setNotify(e.target.checked)} className="size-4 accent-[var(--tab-active)]" />
        {t.community.nickname.notify}
      </label>
      {err && <Notice tone="danger">{err}</Notice>}
      {saved && current && <p className="text-[13px] text-accent">{t.community.form.saved}</p>}
      <button type="button" disabled={nickname.trim().length < 2} onClick={save} className="btn-primary !min-h-11 !text-base">
        {t.community.nickname.save}
      </button>
    </section>
  );
}
