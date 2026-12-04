import { useId, useState } from 'react';
import { colorById, NAME_MAX_LENGTH } from '@/core/players';
import type { Profile } from '@/core/storage';
import { useI18n } from '@/core/i18n';
import { usePlayers } from '@/stores/players';
import { Avatar, Button, Sheet } from '@/ui';
import { AvatarPicker, ColorPicker } from './pickers';

/** Create or edit a saved profile. */
export function ProfileEditor({
  open,
  profile,
  onClose,
  onSaved,
}: {
  open: boolean;
  profile?: Profile;
  onClose: () => void;
  onSaved?: (p: Profile) => void;
}) {
  if (!open) return null;
  // Remount per profile so the form starts from that profile's values.
  return <Editor key={profile?.id ?? 'new'} profile={profile} onClose={onClose} onSaved={onSaved} />;
}

function Editor({
  profile,
  onClose,
  onSaved,
}: {
  profile?: Profile;
  onClose: () => void;
  onSaved?: (p: Profile) => void;
}) {
  const { t } = useI18n();
  const titleId = useId();
  const { createProfile, updateProfile, deleteProfile } = usePlayers();
  const [name, setName] = useState(profile?.name ?? '');
  const [avatarId, setAvatarId] = useState(profile?.avatarId ?? 'blob');
  const [colorId, setColorId] = useState(profile?.colorId ?? 'p1');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const color = colorById(colorId);
  const valid = name.trim().length > 0;

  const save = async () => {
    if (!valid || busy) return;
    setBusy(true);
    setFailed(false);
    try {
      // Note: never write onSaved?.(await createProfile(...)) — when onSaved is not
      // passed, `?.` skips evaluating the argument and the profile is never saved.
      let saved: Profile;
      if (profile) {
        await updateProfile(profile.id, { name, avatarId, colorId });
        saved = { ...profile, name, avatarId, colorId };
      } else {
        saved = await createProfile({ name, avatarId, colorId });
      }
      onSaved?.(saved);
      onClose();
    } catch (error) {
      console.error('[PLAYVERSE] could not save profile', error);
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!profile || !window.confirm(t.profile.confirmDelete(profile.name))) return;
    await deleteProfile(profile.id);
    onClose();
  };

  return (
    <Sheet open onClose={onClose} labelledBy={titleId} className="max-h-[90dvh] max-w-md overflow-y-auto">
      <h2 id={titleId} className="text-2xl">
        {profile ? t.profile.edit : t.profile.create}
      </h2>
      <div className="mt-4 flex items-center gap-3">
        <Avatar id={avatarId} color={color.hex} size={72} className="shrink-0" />
        <label className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="text-sm text-ink-soft">{t.profile.name}</span>
          <input
            value={name}
            maxLength={NAME_MAX_LENGTH}
            placeholder={t.profile.namePlaceholder}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && void save()}
            className="min-h-11 rounded-2xl border-2 border-line bg-surface px-3 text-lg outline-none focus:border-sky"
          />
        </label>
      </div>
      <h3 className="mt-5 mb-2 text-base">{t.profile.color}</h3>
      <ColorPicker value={colorId} onChange={setColorId} />
      <h3 className="mt-5 mb-2 text-base">{t.profile.avatar}</h3>
      <AvatarPicker value={avatarId} color={color.hex} onChange={setAvatarId} />
      {failed && (
        <p role="alert" className="mt-4 rounded-2xl border-2 border-pop bg-pop/10 px-3 py-2 text-sm">
          {t.profile.saveFailed}
        </p>
      )}
      <div className="mt-6 flex gap-3">
        <Button variant="secondary" block onClick={onClose}>
          {t.profile.cancel}
        </Button>
        <Button block disabled={!valid || busy} onClick={() => void save()}>
          {t.profile.save}
        </Button>
      </div>
      {profile && (
        <Button variant="ghost" block className="mt-2 text-pop-ink" onClick={() => void remove()}>
          {t.profile.delete}
        </Button>
      )}
    </Sheet>
  );
}
