import { CLUB } from '../../shared/config'
import type { Track } from '../../shared/types'
import { useT } from '../i18n'
import { Cover, GhostButton, InstagramIcon, Logo, Modal, PrimaryButton } from './ui'

export function WarningModal({ onAccept }: { onAccept: () => void }) {
  const { t } = useT()
  return (
    <Modal label={t.warningTitle}>
      <Logo className="mx-auto mb-6 w-28" />
      <h2 className="mb-3 text-center text-2xl font-extrabold">{t.warningTitle}</h2>
      <p className="mb-4 text-center text-base leading-relaxed text-white/90">{t.warningBody}</p>
      <p className="mb-6 rounded-lg border border-line px-4 py-3 text-center text-sm text-muted">{t.warningRule}</p>
      <PrimaryButton onClick={onAccept} autoFocusMe>
        {t.warningOk}
      </PrimaryButton>
    </Modal>
  )
}

export function ConfirmSheet({
  track,
  sending,
  onConfirm,
  onCancel,
}: {
  track: Track
  sending: boolean
  onConfirm: () => void
  onCancel: () => void
}) {
  const { t } = useT()
  return (
    <Modal label={t.confirmTitle} onClose={sending ? undefined : onCancel} position="bottom">
      <h2 className="mb-5 text-center text-lg font-bold">{t.confirmTitle}</h2>
      <div className="mb-5 flex items-center gap-4">
        <Cover src={track.cover} size={88} className="rounded-lg" />
        <div className="min-w-0">
          <p className="line-clamp-2 text-lg leading-snug font-bold">{track.title}</p>
          <p className="truncate text-muted">{track.artist}</p>
        </div>
      </div>
      <p className="mb-5 text-sm text-muted">{t.confirmNote}</p>
      <PrimaryButton onClick={onConfirm} disabled={sending} autoFocusMe>
        {sending ? t.sending : t.confirmCta}
      </PrimaryButton>
      <GhostButton onClick={onCancel} disabled={sending} className="mt-1">
        {t.cancel}
      </GhostButton>
    </Modal>
  )
}

function IgLink({ handle, big = false }: { handle: string; big?: boolean }) {
  return (
    <a
      href={`https://www.instagram.com/${handle}/`}
      target="_blank"
      rel="noopener noreferrer"
      className={`flex items-center justify-center gap-2 rounded-xl font-bold transition active:scale-[.98] ${
        big ? 'min-h-13 bg-accent text-base text-black' : 'min-h-12 border border-line px-3 text-sm text-white'
      }`}
    >
      <InstagramIcon className={big ? 'size-5' : 'size-4'} />
      <span className="truncate">@{handle}</span>
    </a>
  )
}

export function SuccessModal({ track, onClose }: { track: Track; onClose: () => void }) {
  const { t } = useT()
  return (
    <Modal label={t.successTitle} onClose={onClose}>
      <div className="anim-pop mx-auto mb-4 flex size-16 items-center justify-center rounded-full bg-accent text-black">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3} className="size-8" aria-hidden>
          <path d="M5 12.5l4.5 4.5L19 7.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
      <h2 className="mb-1 text-center text-2xl font-extrabold">{t.successTitle}</h2>
      <p className="mb-5 text-center text-sm text-muted">{t.successBody}</p>

      <div className="mb-6 flex items-center gap-3 rounded-xl border border-line p-3">
        <Cover src={track.cover} size={44} />
        <div className="min-w-0">
          <p className="truncate font-bold">{track.title}</p>
          <p className="truncate text-sm text-muted">{track.artist}</p>
        </div>
      </div>

      <p className="mb-3 text-center text-sm font-bold tracking-wide uppercase">{t.followUs}</p>
      <IgLink handle={CLUB.instagram.club} big />
      <p className="mt-4 mb-2 text-center text-xs tracking-wider text-muted uppercase">{t.residentDjs}</p>
      <div className="flex flex-col gap-2">
        {CLUB.instagram.djs.map((h) => (
          <IgLink key={h} handle={h} />
        ))}
      </div>

      <GhostButton onClick={onClose} className="mt-4 text-white" data-autofocus="">
        {t.seeRanking} ↓
      </GhostButton>
    </Modal>
  )
}
