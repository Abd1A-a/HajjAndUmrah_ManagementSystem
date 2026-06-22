import { useEffect, useRef } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import { ArrowLeft, Home, Loader2, RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'

type PaymentStatus = 'pending' | 'paid' | 'failed' | 'cancelled'

interface PaymentSummary {
  id: number
  reservation_id: number
  amount: number
  provider: string
  reference: string
  status: PaymentStatus
  paid_at: string | null
  failure_message: string | null
  created_at: string | null
  updated_at: string | null
  reservation?: {
    id: number
    status: string
    number_of_tickets: number
    trip?: {
      id: number
      name: string
      price: number
      start_date: string
      end_date: string
    }
  } | null
}

interface ApiEnvelope<T> {
  success: boolean
  message: string
  data: T
}

async function parseApiJson<T>(response: Response): Promise<ApiEnvelope<T>> {
  const contentType = response.headers.get('content-type') || ''

  if (!response.ok) {
    if (!contentType.includes('application/json')) {
      throw new Error('The server returned a non-JSON response.')
    }

    const errorPayload = (await response.json()) as Partial<ApiEnvelope<T>>
    throw new Error(errorPayload.message || `Request failed with status ${response.status}.`)
  }

  if (!contentType.includes('application/json')) {
    throw new Error('The server returned an unexpected response format.')
  }

  return (await response.json()) as ApiEnvelope<T>
}

async function cancelPayPalPayment(
  paymentId: number,
  orderToken: string,
): Promise<PaymentSummary> {
  const token = localStorage.getItem('token')
  const response = await fetch(
    `${import.meta.env.VITE_API_URL}/api/payments/${paymentId}/cancel`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ order_token: orderToken }),
    },
  )

  const payload = await parseApiJson<PaymentSummary>(response)
  if (!payload.success) {
    throw new Error(payload.message)
  }

  return payload.data
}

function playCancellationTone() {
  const AudioContextClass =
    window.AudioContext ||
    (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext

  if (!AudioContextClass) {
    return
  }

  const context = new AudioContextClass()
  const gain = context.createGain()
  const firstTone = context.createOscillator()
  const secondTone = context.createOscillator()

  gain.connect(context.destination)
  gain.gain.setValueAtTime(0.0001, context.currentTime)
  gain.gain.exponentialRampToValueAtTime(0.04, context.currentTime + 0.02)
  gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.44)

  firstTone.type = 'triangle'
  firstTone.frequency.setValueAtTime(415, context.currentTime)
  secondTone.type = 'sine'
  secondTone.frequency.setValueAtTime(330, context.currentTime + 0.12)

  firstTone.connect(gain)
  secondTone.connect(gain)

  firstTone.start(context.currentTime)
  secondTone.start(context.currentTime + 0.12)
  firstTone.stop(context.currentTime + 0.24)
  secondTone.stop(context.currentTime + 0.44)
}

export default function PaymentCancelled() {
  const [searchParams] = useSearchParams()
  const queryClient = useQueryClient()
  const hasPlayedTone = useRef(false)

  const paymentId = Number(searchParams.get('payment_id') || 0)
  const orderToken = searchParams.get('token') || ''

  const {
    data: payment,
    isLoading,
    error,
  } = useQuery<PaymentSummary, Error>({
    queryKey: ['paypal-payment-cancelled', paymentId, orderToken],
    queryFn: () => cancelPayPalPayment(paymentId, orderToken),
    enabled: paymentId > 0 && orderToken.length > 0,
    retry: false,
    refetchOnWindowFocus: false,
  })

  useEffect(() => {
    if (!payment) {
      return
    }

    void queryClient.invalidateQueries({ queryKey: ['reservations'] })
    void queryClient.invalidateQueries({ queryKey: ['notifications'] })

    if (!hasPlayedTone.current) {
      hasPlayedTone.current = true
      playCancellationTone()
    }
  }, [payment, queryClient])

  useEffect(() => {
    if (error && !hasPlayedTone.current) {
      hasPlayedTone.current = true
      playCancellationTone()
    }
  }, [error])

  const tripName = payment?.reservation?.trip?.name || 'your reservation'
  const isPaid = payment?.status === 'paid'
  const travelDate = payment?.reservation?.trip
    ? `${payment.reservation.trip.start_date}${
        payment.reservation.trip.end_date
          ? ` - ${payment.reservation.trip.end_date}`
          : ''
      }`
    : 'Travel date will appear here.'

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#f7f3ea] px-4 py-28">
        <div className="mx-auto flex min-h-[70vh] max-w-2xl items-center justify-center">
          <Card className="w-full rounded-3xl border-yellow-200 shadow-lg">
            <CardContent className="flex flex-col items-center gap-4 py-14 text-center">
              <Loader2 className="h-10 w-10 animate-spin text-yellow-700" />
              <h1 className="text-2xl font-semibold text-zinc-900">Updating payment status...</h1>
              <p className="max-w-md text-sm leading-6 text-zinc-600">
                Please wait while we safely update the status of your PayPal payment.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[#f7f3ea] px-4 py-28">
      <div className="mx-auto flex min-h-[70vh] max-w-2xl items-center justify-center">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: 'easeOut' }}
          className="w-full"
        >
          <Card className={`overflow-hidden rounded-[2rem] border shadow-[0_18px_60px_rgba(24,24,27,0.12)] ${isPaid ? 'border-green-200' : 'border-red-200'}`}>
            <CardContent className="space-y-8 bg-white px-6 py-14 text-center">
              <div className={`mx-auto flex h-24 w-24 items-center justify-center rounded-full shadow-inner ${isPaid ? 'bg-green-50 text-green-600 shadow-green-100' : 'bg-red-50 text-red-600 shadow-red-100'}`}>
                <motion.svg
                  width="68"
                  height="68"
                  viewBox="0 0 68 68"
                  fill="none"
                  aria-hidden="true"
                >
                  <motion.circle
                    cx="34"
                    cy="34"
                    r="30"
                    stroke={isPaid ? '#16A34A' : '#DC2626'}
                    strokeWidth="4"
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={{ duration: 0.6, ease: 'easeOut' }}
                  />
                  {isPaid ? (
                    <motion.path
                      d="M22 35.5L30.5 44L47 27.5"
                      stroke="#16A34A"
                      strokeWidth="4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      initial={{ pathLength: 0 }}
                      animate={{ pathLength: 1 }}
                      transition={{ delay: 0.32, duration: 0.38, ease: 'easeOut' }}
                    />
                  ) : (
                    <>
                      <motion.path
                        d="M25 25L43 43"
                        stroke="#DC2626"
                        strokeWidth="4"
                        strokeLinecap="round"
                        initial={{ pathLength: 0 }}
                        animate={{ pathLength: 1 }}
                        transition={{ delay: 0.28, duration: 0.28, ease: 'easeOut' }}
                      />
                      <motion.path
                        d="M43 25L25 43"
                        stroke="#DC2626"
                        strokeWidth="4"
                        strokeLinecap="round"
                        initial={{ pathLength: 0 }}
                        animate={{ pathLength: 1 }}
                        transition={{ delay: 0.4, duration: 0.28, ease: 'easeOut' }}
                      />
                    </>
                  )}
                </motion.svg>
              </div>

              <div className="space-y-3">
                <p className={`text-sm font-semibold uppercase tracking-[0.28em] ${isPaid ? 'text-green-700' : 'text-red-600'}`}>
                  Payment Status
                </p>
                <h1 className="text-3xl font-semibold text-zinc-900">
                  {isPaid ? 'Payment Already Completed' : 'Payment Cancelled'}
                </h1>
                <p className="mx-auto max-w-xl text-sm leading-7 text-zinc-600">
                  {error
                    ? error.message
                    : isPaid
                      ? `This payment was already completed successfully for ${tripName}.`
                      : payment?.failure_message ||
                        `Your PayPal checkout for ${tripName} was cancelled. Your reservation is still pending and has not been confirmed.`}
                </p>
              </div>

              <div className={`grid gap-4 rounded-[1.5rem] p-5 text-left sm:grid-cols-2 ${isPaid ? 'border border-green-100 bg-[#f6fbf6]' : 'border border-red-100 bg-[#fff8f7]'}`}>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-zinc-500">
                    Reservation
                  </p>
                  <p className="mt-2 text-base font-semibold text-zinc-900">
                    #{payment?.reservation?.id ?? payment?.reservation_id ?? 'N/A'}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-zinc-500">
                    Package
                  </p>
                  <p className="mt-2 text-base font-semibold text-zinc-900">
                    {tripName}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-zinc-500">
                    Travel Date
                  </p>
                  <p className="mt-2 text-sm font-medium text-zinc-900">
                    {travelDate}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-zinc-500">
                    Amount
                  </p>
                  <p className="mt-2 text-sm font-medium text-zinc-900">
                    ${payment?.amount?.toFixed(2) ?? '0.00'}
                  </p>
                </div>
              </div>

              <div className="flex flex-col justify-center gap-3 sm:flex-row">
                <Link to="/profile">
                  <Button className="w-full bg-[#18181B] text-white hover:bg-[#27272A] hover:text-yellow-500 sm:w-auto">
                    <RotateCcw className="mr-2 h-4 w-4" />
                    Try Again
                  </Button>
                </Link>
                <Link to="/profile">
                  <Button variant="outline" className="w-full sm:w-auto">
                    <ArrowLeft className="mr-2 h-4 w-4" />
                    Back to Reservations
                  </Button>
                </Link>
                <Link to="/">
                  <Button variant="outline" className="w-full sm:w-auto">
                    <Home className="mr-2 h-4 w-4" />
                    Back to Home
                  </Button>
                </Link>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </div>
  )
}
