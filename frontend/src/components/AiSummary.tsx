'use client'

import { useMutation, useQuery } from '@tanstack/react-query'
import { ErrorText, Panel } from '@/components/ui'
import { api } from '@/lib/api'

/**
 * README dashboard: "podsumowanie AI". Gemini writes a descriptive summary of schedules,
 * activities and behaviour from the activity numbers (no message contents).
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

  const title = userId && guildLabel ? `AI summary · ${guildLabel}` : 'AI summary'
  const model =
    !off && status.data?.model ? (
      <span className="text-xs text-fg-faint">{status.data.model}</span>
    ) : undefined

  return (
    <Panel title={title} aside={model}>
      <div className="flex flex-col gap-3">
        {off ? (
          <p className="text-sm text-fg-muted">AI is off: set GEMINI_API_KEY for the backend.</p>
        ) : summary.data ? (
          <>
            <p className="note whitespace-pre-line">{summary.data.text}</p>
            <span className="text-xs text-fg-faint">Cached for 30 min</span>
          </>
        ) : (
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => summary.mutate()}
              disabled={summary.isPending}
            >
              {summary.isPending ? 'Writing summary…' : 'Write summary'}
            </button>
            <span className="text-sm text-fg-muted">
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
