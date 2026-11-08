'use client'

import { useMutation, useQuery } from '@tanstack/react-query'
import { ErrorText, Panel } from '@/components/retro'
import { PixelLogo } from '@/components/PixelLogo'
import { api } from '@/lib/api'

/**
 * README dashboard: "podsumowanie AI". Gemini writes a descriptive summary of schedules,
 * activities and behaviour from the activity numbers (no message contents) — here the Joker
 * "reads the room" and speaks it from a comic speech bubble.
 */
export function AiSummary({
  guildId,
  userId,
  guildLabel,
}: {
  guildId: string
  userId?: string
  guildLabel?: string
}) {
  const status = useQuery({ queryKey: ['ai-status'], queryFn: api.getAiStatus, staleTime: Infinity })
  const summary = useMutation({ mutationFn: () => api.summarize(guildId, userId) })
  const off = status.data && !status.data.enabled

  const title = userId
    ? `The Joker reads ${guildLabel ? `them on ${guildLabel}` : 'them'}`
    : 'The Joker reads the room'

  return (
    <Panel title={title}>
      <div className="flex flex-col gap-4">
        {!off && status.data?.model && (
          <span className="sticker is-purple self-start">AI · {status.data.model}</span>
        )}

        {off ? (
          <p className="text-nes-muted">AI is off: set GEMINI_API_KEY for the backend.</p>
        ) : summary.data ? (
          <>
            <div className="flex items-start gap-4">
              <PixelLogo className="h-16 w-16 shrink-0 drop-shadow-[0_0_14px_rgba(93,214,0,0.4)]" />
              <div className="speech-bubble min-w-0 flex-1">
                <p className="whitespace-pre-line font-bold leading-snug">{summary.data.text}</p>
              </div>
            </div>
            <span className="text-sm text-nes-muted">cached for 30 min</span>
          </>
        ) : (
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              className="nes-btn is-primary"
              onClick={() => summary.mutate()}
              disabled={summary.isPending}
            >
              {summary.isPending ? 'Thinking...' : 'Ask the Joker'}
            </button>
            <span className="text-nes-muted">
              {userId
                ? 'When they are active, where, and what they do.'
                : 'When the server is active, where, and who.'}
            </span>
          </div>
        )}

        {summary.error && <ErrorText error={summary.error} />}
      </div>
    </Panel>
  )
}
