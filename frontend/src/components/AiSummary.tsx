'use client'

import { useMutation, useQuery } from '@tanstack/react-query'
import { ErrorText, Panel } from '@/components/retro'
import { api } from '@/lib/api'

/**
 * README dashboard: "podsumowanie AI". Gemini writes a descriptive summary of schedules,
 * activities and behaviour from the activity numbers (no message contents).
 */
export function AiSummary({ guildId, userId, guildLabel }: { guildId: string; userId?: string; guildLabel?: string }) {
  const status = useQuery({ queryKey: ['ai-status'], queryFn: api.getAiStatus, staleTime: Infinity })
  const summary = useMutation({ mutationFn: () => api.summarize(guildId, userId) })

  return (
    <Panel title={userId ? `AI summary${guildLabel ? ` on ${guildLabel}` : ''}` : 'AI summary'}>
      {status.data && !status.data.enabled ? (
        <p className="text-nes-muted">AI is off: set GEMINI_API_KEY for the backend.</p>
      ) : summary.data ? (
        <div className="flex flex-col gap-4">
          <p className="whitespace-pre-line leading-snug">{summary.data.text}</p>
          <span className="text-lg text-nes-muted">
            {status.data?.model} · cached for 30 min
          </span>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-4">
          <button
            type="button"
            className="nes-btn is-primary"
            onClick={() => summary.mutate()}
            disabled={summary.isPending}
          >
            {summary.isPending ? 'Thinking...' : 'Summarise'}
          </button>
          <span className="text-nes-muted">
            {userId ? 'When they are active, where, and what they do.' : 'When the server is active, where, and who.'}
          </span>
        </div>
      )}
      {summary.error && <ErrorText error={summary.error} />}
    </Panel>
  )
}
