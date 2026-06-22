import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AnimatePresence, motion } from 'framer-motion'
import { Loader2, MessageSquareQuote, ShieldCheck, Star, Trash2 } from 'lucide-react'
import { format } from 'date-fns'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Textarea } from '@/components/ui/textarea'
import { useToast } from '@/hooks/use-toast'
import { cn } from '@/lib/utils'
import StarRating from './StarRating'

interface ReviewItem {
  id: number
  user_id: number
  user_name: string
  trip_id: number | null
  hotel_id: number | null
  rating: number
  comment: string
  created_at: string
  is_own_review: boolean
  verified_booking: boolean
}

interface ReviewSummary {
  average_rating: number | null
  reviews_count: number
  rating_distribution: Record<string, number>
  can_review: boolean
  has_reviewed: boolean
  eligibility_message: string | null
  reviews: ReviewItem[]
}

interface ApiResponse<T> {
  success: boolean
  message: string
  data: T
}

interface ReviewSectionProps {
  title?: string
  fetchUrl: string
  targetPayload: {
    trip_id?: number
    hotel_id?: number
  }
  emptyMessage?: string
  className?: string
  allowSubmission?: boolean
  ineligibleMessage?: string | null
}

const getAuthHeaders = (includeJson = false): HeadersInit => {
  const headers: HeadersInit = {
    Accept: 'application/json',
  }

  if (includeJson) {
    headers['Content-Type'] = 'application/json'
  }

  const token = localStorage.getItem('token')
  if (token) {
    headers.Authorization = `Bearer ${token}`
  }

  return headers
}

const parseApiError = async (response: Response) => {
  const isJson = response.headers.get('content-type')?.includes('application/json')

  if (!isJson) {
    return 'The server returned a non-JSON response.'
  }

  const payload = await response.json()

  if (payload?.errors) {
    const firstError = Object.values(payload.errors)[0]

    if (Array.isArray(firstError) && firstError[0]) {
      return firstError[0] as string
    }
  }

  return payload?.message || 'Something went wrong. Please try again.'
}

const fetchReviews = async (fetchUrl: string): Promise<ReviewSummary> => {
  const response = await fetch(fetchUrl, {
    headers: getAuthHeaders(),
  })

  if (!response.ok) {
    throw new Error(await parseApiError(response))
  }

  const payload: ApiResponse<ReviewSummary> = await response.json()

  if (!payload.success) {
    throw new Error(payload.message || 'Unable to load reviews right now.')
  }

  return payload.data
}

export default function ReviewSection({
  title = 'Reviews & Ratings',
  fetchUrl,
  targetPayload,
  emptyMessage = 'No reviews yet. Be the first to share your experience.',
  className,
  allowSubmission = true,
  ineligibleMessage = null,
}: ReviewSectionProps) {
  const queryClient = useQueryClient()
  const { toast } = useToast()
  const [rating, setRating] = useState(0)
  const [comment, setComment] = useState('')

  const {
    data: reviewSummary,
    isLoading,
    isFetching,
  } = useQuery<ReviewSummary, Error>({
    queryKey: ['reviews', fetchUrl, Boolean(localStorage.getItem('token'))],
    queryFn: () => fetchReviews(fetchUrl),
    staleTime: 60 * 1000,
  })

  const ownReview = useMemo(
    () => reviewSummary?.reviews.find((review) => review.is_own_review) ?? null,
    [reviewSummary]
  )

  const ratingDistribution = useMemo(() => {
    if (!reviewSummary) {
      return [
        { stars: 5, count: 0, percentage: 0 },
        { stars: 4, count: 0, percentage: 0 },
        { stars: 3, count: 0, percentage: 0 },
        { stars: 2, count: 0, percentage: 0 },
        { stars: 1, count: 0, percentage: 0 },
      ]
    }

    return [5, 4, 3, 2, 1].map((stars) => {
      const count = Number(reviewSummary.rating_distribution?.[stars] ?? reviewSummary.rating_distribution?.[String(stars)] ?? 0)
      const percentage = reviewSummary.reviews_count > 0
        ? Math.round((count / reviewSummary.reviews_count) * 100)
        : 0

      return { stars, count, percentage }
    })
  }, [reviewSummary])

  const submitReviewMutation = useMutation({
    mutationFn: async () => {
      if (!localStorage.getItem('token')) {
        throw new Error('Please log in before submitting a review.')
      }

      const response = await fetch(`${import.meta.env.VITE_API_URL}/api/reviews`, {
        method: 'POST',
        headers: getAuthHeaders(true),
        body: JSON.stringify({
          ...targetPayload,
          rating,
          comment: comment.trim(),
        }),
      })

      if (!response.ok) {
        throw new Error(await parseApiError(response))
      }

      return response.json()
    },
    onSuccess: async () => {
      setRating(0)
      setComment('')
      await queryClient.invalidateQueries({ queryKey: ['reviews', fetchUrl] })
      toast({
        title: 'Review submitted',
        description: 'Thank you for sharing your experience.',
      })
    },
    onError: (error) => {
      toast({
        title: 'Review not submitted',
        description: error instanceof Error ? error.message : 'Unable to submit your review right now.',
        variant: 'destructive',
      })
    },
  })

  const deleteReviewMutation = useMutation({
    mutationFn: async (reviewId: number) => {
      const token = localStorage.getItem('token')
      if (!token) {
        throw new Error('Please log in before deleting your review.')
      }

      const response = await fetch(`${import.meta.env.VITE_API_URL}/api/reviews/${reviewId}`, {
        method: 'DELETE',
        headers: getAuthHeaders(),
      })

      if (!response.ok) {
        throw new Error(await parseApiError(response))
      }

      return response.json()
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['reviews', fetchUrl] })
      toast({
        title: 'Review deleted',
        description: 'Your review was removed successfully.',
      })
    },
    onError: (error) => {
      toast({
        title: 'Unable to delete review',
        description: error instanceof Error ? error.message : 'Please try again later.',
        variant: 'destructive',
      })
    },
  })

  const isFormDisabled =
    submitReviewMutation.isPending
    || rating === 0
    || comment.trim().length < 5

  const displayedEligibilityMessage =
    ineligibleMessage
    || reviewSummary?.eligibility_message
    || null

  return (
    <Card className={cn('rounded-2xl border border-stone-200 bg-white shadow-sm', className)}>
      <CardContent className="space-y-6 p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h4 className="text-xl font-semibold text-stone-900">{title}</h4>
            <p className="mt-1 text-sm text-stone-500">
              Ratings from travelers who booked and experienced this stay.
            </p>
          </div>

          <div className="rounded-2xl border border-stone-200 bg-stone-50 px-4 py-3 shadow-sm">
            {isLoading ? (
              <div className="flex items-center gap-2 text-sm text-stone-500">
                <Loader2 className="h-4 w-4 animate-spin" />
                Loading rating...
              </div>
            ) : (
              <div className="space-y-1">
                <div className="flex items-center gap-3">
                  <span className="text-2xl font-semibold text-stone-900">
                    {reviewSummary?.average_rating?.toFixed(1) ?? 'New'}
                  </span>
                  <StarRating value={Math.round(reviewSummary?.average_rating ?? 0)} readOnly />
                </div>
                <div className="text-sm text-stone-500">
                  {reviewSummary?.reviews_count ?? 0} review{reviewSummary?.reviews_count === 1 ? '' : 's'}
                </div>
              </div>
            )}
          </div>
        </div>

        {!isLoading && reviewSummary && (
          <div className="grid gap-6 rounded-2xl border border-stone-200 bg-stone-50/70 p-4 lg:grid-cols-[220px_minmax(0,1fr)]">
            <div className="rounded-2xl bg-white px-4 py-5 shadow-sm">
              <div className="text-xs font-semibold uppercase tracking-[0.18em] text-stone-500">
                Guest score
              </div>
              <div className="mt-3 flex items-end gap-3">
                <span className="text-4xl font-semibold text-stone-900">
                  {reviewSummary.average_rating?.toFixed(1) ?? 'New'}
                </span>
                <span className="pb-1 text-sm text-stone-500">
                  / 5
                </span>
              </div>
              <div className="mt-3">
                <StarRating value={Math.round(reviewSummary.average_rating ?? 0)} readOnly />
              </div>
              <div className="mt-3 text-sm text-stone-500">
                Based on {reviewSummary.reviews_count} review{reviewSummary.reviews_count === 1 ? '' : 's'}
              </div>
            </div>

            <div className="space-y-3">
              {ratingDistribution.map((item) => (
                <div key={item.stars} className="grid grid-cols-[56px_minmax(0,1fr)_48px] items-center gap-3">
                  <div className="flex items-center gap-1 text-sm font-medium text-stone-700">
                    <span>{item.stars}</span>
                    <Star className="h-3.5 w-3.5 fill-yellow-500 text-yellow-500" />
                  </div>
                  <div className="h-2.5 overflow-hidden rounded-full bg-stone-200">
                    <div
                      className="h-full rounded-full bg-yellow-600 transition-all duration-300"
                      style={{ width: `${item.percentage}%` }}
                    />
                  </div>
                  <div className="text-right text-sm text-stone-500">
                    {item.count}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {!isLoading && allowSubmission && reviewSummary?.can_review && (
          <div className="rounded-2xl border border-yellow-200 bg-yellow-50/70 p-4">
            <div className="mb-3 text-sm font-medium text-stone-800">Share your experience</div>
            <div className="space-y-4">
              <StarRating value={rating} onChange={setRating} size="lg" />
              <Textarea
                value={comment}
                onChange={(event) => setComment(event.target.value)}
                placeholder="Tell other travelers what your stay and package experience was like..."
                className="min-h-[120px] rounded-2xl border-stone-200 bg-white text-sm leading-6 text-stone-700 focus-visible:ring-yellow-700"
              />
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs text-stone-500">
                  Minimum 5 characters. You can submit one review for this stay.
                </div>
                <Button
                  className="rounded-xl bg-yellow-700 text-white hover:bg-yellow-800"
                  disabled={isFormDisabled}
                  onClick={() => submitReviewMutation.mutate()}
                >
                  {submitReviewMutation.isPending ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Submitting...
                    </>
                  ) : (
                    'Submit Review'
                  )}
                </Button>
              </div>
            </div>
          </div>
        )}

        {!isLoading && allowSubmission && !reviewSummary?.can_review && displayedEligibilityMessage && (
          <div className="rounded-2xl border border-stone-200 bg-stone-50 px-4 py-3 text-sm leading-6 text-stone-600">
            {displayedEligibilityMessage}
          </div>
        )}

        {!isLoading && allowSubmission && reviewSummary?.has_reviewed && ownReview && (
          <div className="rounded-2xl border border-yellow-200 bg-yellow-50/70 px-4 py-3 text-sm text-yellow-900">
            You already shared a review for this stay. Your review is highlighted below.
          </div>
        )}

        {isLoading ? (
          <div className="space-y-4">
            {[0, 1].map((index) => (
              <div key={index} className="animate-pulse rounded-2xl border border-stone-200 bg-stone-50 p-4">
                <div className="h-5 w-36 rounded-full bg-stone-200" />
                <div className="mt-3 h-4 w-24 rounded-full bg-stone-200" />
                <div className="mt-4 h-4 w-full rounded-full bg-stone-200" />
                <div className="mt-2 h-4 w-5/6 rounded-full bg-stone-200" />
              </div>
            ))}
          </div>
        ) : reviewSummary && reviewSummary.reviews.length > 0 ? (
          <div className="space-y-4">
            <AnimatePresence initial={false}>
              {reviewSummary.reviews.map((review) => (
                <motion.div
                  key={review.id}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.22 }}
                >
                  <div
                    className={cn(
                      'rounded-2xl border border-stone-200 bg-stone-50/70 p-4 shadow-sm transition',
                      review.is_own_review && 'border-yellow-200 bg-yellow-50/70'
                    )}
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <div className="font-semibold text-stone-900">{review.user_name}</div>
                          {review.is_own_review && (
                            <Badge className="border-yellow-200 bg-white text-yellow-900 shadow-sm">
                              Your Review
                            </Badge>
                          )}
                          {review.verified_booking && (
                            <Badge className="border-emerald-200 bg-emerald-50 text-emerald-800 shadow-sm">
                              <ShieldCheck className="mr-1 h-3.5 w-3.5" />
                              Verified booking
                            </Badge>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-3">
                          <StarRating value={review.rating} readOnly size="sm" />
                          <span className="text-xs text-stone-500">
                            {format(new Date(review.created_at), 'MMM d, yyyy')}
                          </span>
                        </div>
                      </div>

                      {allowSubmission && review.is_own_review && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-8 rounded-full px-3 text-stone-500 hover:bg-white hover:text-red-600"
                          onClick={() => deleteReviewMutation.mutate(review.id)}
                          disabled={deleteReviewMutation.isPending}
                        >
                          {deleteReviewMutation.isPending ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <>
                              <Trash2 className="h-4 w-4" />
                              Delete
                            </>
                          )}
                        </Button>
                      )}
                    </div>

                    <p className="mt-4 text-sm leading-7 text-stone-700">{review.comment}</p>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-stone-300 bg-stone-50 px-5 py-8 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-white text-stone-500 shadow-sm">
              <MessageSquareQuote className="h-5 w-5" />
            </div>
            <div className="mt-4 text-lg font-semibold text-stone-900">No reviews yet</div>
            <p className="mt-2 text-sm leading-6 text-stone-600">{emptyMessage}</p>
          </div>
        )}

        {!isLoading && isFetching && (
          <div className="flex items-center gap-2 text-xs text-stone-500">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            Refreshing reviews...
          </div>
        )}
      </CardContent>
    </Card>
  )
}
