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

async function capturePayPalPayment(
  paymentId: number,
  orderToken: string,
): Promise<PaymentSummary> {
  const token = localStorage.getItem('token')
  const response = await fetch(
    `${import.meta.env.VITE_API_URL}/api/payments/${paymentId}/capture`,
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

function playSuccessTone() {
  const AudioContextClass = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext

  if (!AudioContextClass) {
    return
  }

  const context = new AudioContextClass()
  const gain = context.createGain()
  const firstTone = context.createOscillator()
  const secondTone = context.createOscillator()

  gain.connect(context.destination)
  gain.gain.setValueAtTime(0.0001, context.currentTime)
  gain.gain.exponentialRampToValueAtTime(0.08, context.currentTime + 0.02)
  gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.55)

  firstTone.type = 'sine'
  firstTone.frequency.setValueAtTime(740, context.currentTime)
  secondTone.type = 'sine'
  secondTone.frequency.setValueAtTime(1046, context.currentTime + 0.12)

  firstTone.connect(gain)
  secondTone.connect(gain)

  firstTone.start(context.currentTime)
  secondTone.start(context.currentTime + 0.12)
  firstTone.stop(context.currentTime + 0.28)
  secondTone.stop(context.currentTime + 0.55)
}

function playFailureTone() {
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
  gain.gain.exponentialRampToValueAtTime(0.045, context.currentTime + 0.02)
  gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.48)

  firstTone.type = 'triangle'
  firstTone.frequency.setValueAtTime(392, context.currentTime)
  secondTone.type = 'sine'
  secondTone.frequency.setValueAtTime(311, context.currentTime + 0.16)

  firstTone.connect(gain)
  secondTone.connect(gain)

  firstTone.start(context.currentTime)
  secondTone.start(context.currentTime + 0.16)
  firstTone.stop(context.currentTime + 0.26)
  secondTone.stop(context.currentTime + 0.48)
}

export default function PaymentSuccess() {
  const [searchParams] = useSearchParams()
  const queryClient = useQueryClient()
  const hasPlayedTone = useRef(false)
  const hasPlayedFailureTone = useRef(false)

  const paymentId = Number(searchParams.get('payment_id') || 0)
  const orderToken = searchParams.get('token') || ''

  const {
    data: payment,
    isLoading,
    error,
  } = useQuery<PaymentSummary, Error>({
    queryKey: ['paypal-payment-success', paymentId, orderToken],
    queryFn: () => capturePayPalPayment(paymentId, orderToken),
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

    if (payment.status === 'paid' && !hasPlayedTone.current) {
      hasPlayedTone.current = true
      playSuccessTone()
    }

    if (payment.status !== 'paid' && !hasPlayedFailureTone.current) {
      hasPlayedFailureTone.current = true
      playFailureTone()
    }
  }, [payment, queryClient])

  useEffect(() => {
    if (error && !hasPlayedFailureTone.current) {
      hasPlayedFailureTone.current = true
      playFailureTone()
    }
  }, [error])

  const reservation = payment?.reservation
  const trip = reservation?.trip
  const travelDate = trip
    ? `${trip.start_date}${trip.end_date ? ` - ${trip.end_date}` : ''}`
    : 'Travel date will appear here.'

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#f7f3ea] px-4 py-28">
        <div className="mx-auto flex min-h-[70vh] max-w-2xl items-center justify-center">
          <Card className="w-full rounded-3xl border-yellow-200 shadow-lg">
              <CardContent className="flex flex-col items-center gap-4 py-14 text-center">
                <Loader2 className="h-10 w-10 animate-spin text-yellow-700" />
                <h1 className="text-2xl font-semibold text-zinc-900">Confirming your payment...</h1>
                <p className="max-w-md text-sm leading-6 text-zinc-600">
                  Please wait while we verify your PayPal payment and confirm your reservation.
                </p>
              </CardContent>
            </Card>
        </div>
      </div>
    )
  }

  if (error || !payment || payment.status !== 'paid') {
    return (
      <div className="min-h-screen bg-[#f7f3ea] px-4 py-28">
        <div className="mx-auto flex min-h-[70vh] max-w-2xl items-center justify-center">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: 'easeOut' }}
            className="w-full"
          >
            <Card className="w-full overflow-hidden rounded-[2rem] border-red-200 shadow-[0_18px_60px_rgba(24,24,27,0.12)]">
              <CardContent className="space-y-8 bg-white px-6 py-14 text-center">
                <div className="mx-auto flex h-24 w-24 items-center justify-center rounded-full bg-red-50 shadow-inner shadow-red-100">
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
                      stroke="#DC2626"
                      strokeWidth="4"
                      initial={{ pathLength: 0 }}
                      animate={{ pathLength: 1 }}
                      transition={{ duration: 0.6, ease: 'easeOut' }}
                    />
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
                  </motion.svg>
                </div>

                <div className="space-y-3">
                  <p className="text-sm font-semibold uppercase tracking-[0.28em] text-red-600">
                    Payment Status
                  </p>
                  <h1 className="text-3xl font-semibold text-zinc-900">Payment Failed</h1>
                  <p className="mx-auto max-w-lg text-sm leading-7 text-zinc-600">
                    {error?.message ||
                      payment?.failure_message ||
                      'Your payment could not be completed. Your reservation has not been confirmed.'}
                  </p>
                </div>

                <div className="grid gap-4 rounded-[1.5rem] border border-red-100 bg-[#fff8f7] p-5 text-left sm:grid-cols-2">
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
                      {trip?.name || 'Umrah Package'}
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
                      ${payment?.amount.toFixed(2) ?? '0.00'}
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

  return (
    <div className="min-h-screen overflow-hidden bg-[#f7f3ea] px-4 py-28">
      <div className="mx-auto flex min-h-[70vh] max-w-4xl items-center justify-center">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, ease: 'easeOut' }}
          className="relative w-full overflow-hidden rounded-[2rem] border border-yellow-200 bg-white shadow-[0_20px_70px_rgba(24,24,27,0.12)]"
        >
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,#fff6db_0%,transparent_55%)]" />
          {[...Array(10)].map((_, index) => (
            <motion.span
              key={index}
              className="absolute h-2.5 w-2.5 rounded-full bg-yellow-300/70"
              initial={{ opacity: 0, y: 0 }}
              animate={{ opacity: [0, 0.9, 0], y: [-12, 42, 96] }}
              transition={{
                duration: 2.8,
                repeat: Infinity,
                repeatDelay: 1.2,
                delay: index * 0.14,
                ease: 'easeOut',
              }}
              style={{
                left: `${8 + index * 8}%`,
                top: `${10 + (index % 3) * 6}%`,
              }}
            />
          ))}

          <div className="relative grid gap-10 px-6 py-12 md:grid-cols-[1.05fr_0.95fr] md:px-12">
            <div className="flex flex-col justify-center text-center md:text-left">
              <motion.div
                initial={{ scale: 0.86, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ delay: 0.15, duration: 0.4 }}
                className="mb-6 flex justify-center md:justify-start"
              >
                <div className="flex h-24 w-24 items-center justify-center rounded-full bg-green-50 shadow-inner shadow-green-100">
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
                      stroke="#16A34A"
                      strokeWidth="4"
                      initial={{ pathLength: 0 }}
                      animate={{ pathLength: 1 }}
                      transition={{ duration: 0.7, ease: 'easeOut' }}
                    />
                    <motion.path
                      d="M22 35.5L30.5 44L47 27.5"
                      stroke="#16A34A"
                      strokeWidth="4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      initial={{ pathLength: 0 }}
                      animate={{ pathLength: 1 }}
                      transition={{ delay: 0.35, duration: 0.45, ease: 'easeOut' }}
                    />
                  </motion.svg>
                </div>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.25, duration: 0.45 }}
                className="space-y-4"
              >
                <p className="text-sm font-semibold uppercase tracking-[0.28em] text-yellow-700">
                  Secure PayPal Confirmation
                </p>
                <h1 className="text-4xl font-semibold tracking-tight text-zinc-900">
                  Payment Successful
                </h1>
                <p className="max-w-xl text-base leading-8 text-zinc-600 md:max-w-none">
                  Your reservation has been confirmed successfully. Everything is now ready to review from your profile.
                </p>
              </motion.div>
            </div>

            <motion.div
              initial={{ opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.35, duration: 0.5 }}
              className="rounded-[1.75rem] border border-yellow-100 bg-[#fcfaf5] p-6 shadow-sm"
            >
              <div className="mb-5 flex items-center justify-between">
                <h2 className="text-xl font-semibold text-zinc-900">Reservation Summary</h2>
                <span className="rounded-full bg-green-100 px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-green-700">
                  Confirmed
                </span>
              </div>

              <div className="space-y-4">
                <div className="rounded-2xl border border-zinc-200 bg-white px-4 py-3">
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-zinc-500">
                    Reservation ID
                  </p>
                  <p className="mt-2 text-lg font-semibold text-zinc-900">
                    #{reservation?.id ?? payment.reservation_id}
                  </p>
                </div>
                <div className="rounded-2xl border border-zinc-200 bg-white px-4 py-3">
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-zinc-500">
                    Package Name
                  </p>
                  <p className="mt-2 text-lg font-semibold text-zinc-900">
                    {trip?.name || 'Umrah Package'}
                  </p>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="rounded-2xl border border-zinc-200 bg-white px-4 py-3">
                    <p className="text-xs font-semibold uppercase tracking-[0.18em] text-zinc-500">
                      Travel Date
                    </p>
                    <p className="mt-2 text-sm font-medium text-zinc-900">
                      {travelDate}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-zinc-200 bg-white px-4 py-3">
                    <p className="text-xs font-semibold uppercase tracking-[0.18em] text-zinc-500">
                      Price
                    </p>
                    <p className="mt-2 text-sm font-medium text-zinc-900">
                      ${payment.amount.toFixed(2)}
                    </p>
                  </div>
                </div>
                <div className="rounded-2xl border border-zinc-200 bg-white px-4 py-3">
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-zinc-500">
                    Payment Reference
                  </p>
                  <p className="mt-2 break-all text-sm font-medium text-zinc-900">
                    {payment.reference}
                  </p>
                </div>
              </div>

              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Link to="/profile" className="flex-1">
                  <Button className="w-full bg-[#18181B] text-white hover:bg-[#27272A] hover:text-yellow-500">
                    View Reservation
                  </Button>
                </Link>
                <Link to="/" className="flex-1">
                  <Button variant="outline" className="w-full">
                    <Home className="mr-2 h-4 w-4" />
                    Back to Home
                  </Button>
                </Link>
              </div>
            </motion.div>
          </div>
        </motion.div>
      </div>
    </div>
  )
}
