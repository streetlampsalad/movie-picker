// The phone's copy of the server's view, and the queue of actions on their way to it
// (docs/decisions/0009 and docs/technical-spec.md#optimistic-updates).
import { QueryClient, skipToken, useMutationState, useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import type { ActionBody } from '../../shared/actions.ts'
import type { Details, WatchOptions } from '../../shared/card.ts'
import { isNewer, type PendingAction } from '../../shared/screens.ts'
import type { AppConfig, Found, View } from '../../shared/view.ts'
import { api, Refused, Unreachable } from './api.ts'
import { load, save } from './storage.ts'

export const queryClient = new QueryClient()

const VIEW = ['view']
const REFUSED = ['refused']
const ACTION = ['action']
queryClient.setQueryDefaults(VIEW, { gcTime: Infinity })
queryClient.setQueryDefaults(REFUSED, { gcTime: Infinity })

/** The only way the view is written: an older one than the phone holds is dropped. */
export function acceptView(view: View): void {
  queryClient.setQueryData<View>(VIEW, (current) => (isNewer(current, view) ? view : current))
}

export function useView(): View | undefined {
  return useQuery<View>({ queryKey: VIEW, queryFn: skipToken }).data
}

export function useConfig(): AppConfig | undefined {
  return useQuery({
    queryKey: ['config'],
    queryFn: () => api<AppConfig>('GET', '/api/config'),
    staleTime: Infinity,
    retry: true,
  }).data
}

// One queue for the phone's actions, so that none overtakes another.
queryClient.setMutationDefaults(ACTION, {
  mutationFn: ({ sessionId, action }: PendingAction) =>
    api<{ view: View }>('POST', `/api/sessions/${sessionId}/actions`, action),
  scope: { id: 'actions' },
  // Send even if the browser says it is offline: a home network need not reach the internet.
  networkMode: 'always',
  retry: (_count, error) => error instanceof Unreachable,
  retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 5000),
  onSuccess: (data) => {
    acceptView(data.view)
  },
  onError: (error) => {
    if (!(error instanceof Refused)) return
    const view = (error.body as { view?: View } | null)?.view
    if (view) acceptView(view)
    // A session that has ended says so by itself.
    if (error.status !== 410) queryClient.setQueryData(REFUSED, true)
  },
  onSettled: (_data, _error, variables) => {
    const done: PendingAction = variables
    save(
      'pending',
      stored().filter((p) => p.sessionId !== done.sessionId || p.action.seq !== done.action.seq),
    )
  },
})

const stored = () => load<PendingAction[]>('pending', [])

function run(item: PendingAction) {
  const mutation = queryClient
    .getMutationCache()
    .build<unknown, Error, PendingAction, unknown>(queryClient, { mutationKey: ACTION })
  // Failures are dealt with in `onError` above.
  void mutation.execute(item).catch(() => undefined)
}

/** Sends one thing the person did. It is shown at once and saved until the server has it. */
export function send(body: ActionBody): void {
  const session = queryClient.getQueryData<View>(VIEW)?.session
  if (!session) return
  const seq = Math.max(load('seq', 0), session.me.lastSeq) + 1
  save('seq', seq)
  const item = { sessionId: session.id, action: { ...body, seq } }
  save('pending', [...stored(), item])
  run(item)
}

/** Starts again whatever had not arrived when the page was closed or reloaded. */
export function restorePending(): void {
  for (const item of stored()) run(item)
}

/** Director, cast and trailer of a card someone has opened. */
const detailsQuery = (movieId: number) => ({
  queryKey: ['details', movieId],
  queryFn: () => api<Details>('GET', `/api/movies/${String(movieId)}`),
  staleTime: Infinity,
  retry: false,
})

export function useDetails(movieId: number | undefined): { details?: Details; failed: boolean } {
  const { data, isError } = useQuery({
    ...detailsQuery(movieId ?? 0),
    enabled: movieId !== undefined,
  })
  return { ...(data && { details: data }), failed: isError }
}

/** Where to watch a listed movie someone has opened. A failure is tried again on reopening. */
export function useWatchOptions(movieId: number | undefined): {
  options?: WatchOptions
  failed: boolean
} {
  const { data, isError, isFetching } = useQuery({
    queryKey: ['watch', movieId],
    queryFn: () => api<WatchOptions>('GET', `/api/movies/${String(movieId)}/watch`),
    enabled: movieId !== undefined,
    staleTime: 60 * 60 * 1000,
    retry: false,
  })
  return { ...(data && { options: data }), failed: isError && !isFetching }
}

/** Fetches ahead for the next card, so that opening it does not wait. */
export function prefetchDetails(movieId: number): void {
  void queryClient.prefetchQuery(detailsQuery(movieId))
}

/** Typing must pause this long before a search is sent. */
const SEARCH_PAUSE_MS = 300
const SEARCH_AGAIN_MS = 5000

interface Failure {
  error?: string
  retryAfterMs?: number
}
const failure = (error: Error) =>
  (error instanceof Unreachable ? (error.body as Failure | undefined) : undefined) ?? {}

export interface Search {
  /** The text the rest is about. Empty while there is too little to search for. */
  query: string
  results?: Found[]
  problem?: 'busy' | 'unavailable'
}

/** Movies matching what has been typed, once typing pauses. A failed search is tried again. */
export function useSearch(text: string): Search {
  const typed = text.trim()
  const [paused, setPaused] = useState('')
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setPaused(typed)
    }, SEARCH_PAUSE_MS)
    return () => {
      window.clearTimeout(timer)
    }
  }, [typed])
  const query = typed.length >= 2 && paused.length >= 2 ? paused : ''
  // Each text has its own answer, so a late one for earlier text cannot take its place.
  const { data, error } = useQuery({
    queryKey: ['search', query],
    queryFn: () => api<{ results: Found[] }>('GET', `/api/search?q=${encodeURIComponent(query)}`),
    enabled: query !== '',
    staleTime: 5 * 60 * 1000,
    retry: false,
    refetchInterval: ({ state }) =>
      state.error ? failure(state.error).retryAfterMs || SEARCH_AGAIN_MS : false,
  })
  return {
    query,
    ...(data && { results: data.results }),
    ...(error && { problem: failure(error).error === 'busy' ? 'busy' : 'unavailable' }),
  }
}

export function usePending(): PendingAction[] {
  return useMutationState({
    filters: { mutationKey: ACTION, status: 'pending' },
    select: (mutation) => mutation.state.variables as PendingAction,
  })
}

export function useRetrying(): boolean {
  return useMutationState({
    filters: { mutationKey: ACTION, status: 'pending' },
    select: (mutation) => mutation.state.failureCount > 0,
  }).some(Boolean)
}

export function useRefused(): [boolean, () => void] {
  const { data } = useQuery<boolean>({ queryKey: REFUSED, queryFn: skipToken })
  return [data === true, () => queryClient.setQueryData(REFUSED, false)]
}
