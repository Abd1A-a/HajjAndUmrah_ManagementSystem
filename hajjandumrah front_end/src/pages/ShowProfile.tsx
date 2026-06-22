import { useEffect, useRef, useState } from 'react'
import { isCancelledError, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import axios from 'axios'
import { FaPaypal } from 'react-icons/fa'
import {
  Bell,
  CalendarDays,
  ChevronDown,
  CreditCard,
  Loader2,
  Ticket,
  Trash2,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
} from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Checkbox } from '@/components/ui/checkbox'
import { Skeleton } from '@/components/ui/skeleton'
import { useToast } from '@/hooks/use-toast'
import { Toaster } from '@/components/ui/toaster'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'

// Add interface for the hero images response
interface HeroImage {
  path: string
}

interface ProfileData {
  id: number
  name: string
  contact: string
  role: string
  phone_number?: string
  address?: string
}

type PaymentStatus = 'pending' | 'paid' | 'failed' | 'cancelled'
type CheckoutMode = 'demo' | 'paypal'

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
  checkout_mode?: CheckoutMode | null
  approval_url?: string | null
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

interface NotificationItem {
  id: number
  type: string
  target_type: string | null
  title: string
  message: string
  related_type: string | null
  related_id: number | null
  reservation_id: number | null
  payment_id: number | null
  is_read: boolean
  read_at: string | null
  created_at: string | null
}

interface NotificationsPayload {
  items: NotificationItem[]
  unread_count: number
}

interface NotificationDeleteResponse {
  deleted_id?: number
  deleted_ids?: number[]
  deleted_count: number
}

interface NotificationDeleteAction {
  mode: 'single' | 'selected' | 'all'
  ids: number[]
  title: string
  description: string
}

const PROFILE_QUERY_KEY = ['profile'] as const
const RESERVATIONS_QUERY_KEY = ['reservations'] as const
const NOTIFICATIONS_QUERY_KEY = ['notifications'] as const

interface ApiEnvelope<T> {
  success: boolean
  message: string
  data: T
}

async function parseApiJson<T>(response: Response): Promise<ApiEnvelope<T>> {
  const contentType = response.headers.get('content-type') || ''

  if (!response.ok) {
    if (!contentType.includes('application/json')) {
      const fallbackText = await response.text()
      throw new Error(
        `Request failed with status ${response.status}. ${
          fallbackText.trim() ? 'The server returned a non-JSON response.' : 'Please try again later.'
        }`,
      )
    }

    const errorData = (await response.json()) as Partial<ApiEnvelope<T>>
    throw new Error(
      errorData.message || `Request failed with status ${response.status}.`,
    )
  }

  if (!contentType.includes('application/json')) {
    throw new Error('The server returned an unexpected response format.')
  }

  return (await response.json()) as ApiEnvelope<T>
}

interface Reservation {
  id: number
  status: 'pending' | 'confirmed' | 'canceled'
  number_of_tickets: number
  trip_id: number
  canceled_by?: {
    id: number
    name: string
    contact: string
    actor: string
  }
  trip?: {
    id: number
    name: string
    price: number
    start_date: string
    end_date: string
  }
  latest_payment?: PaymentSummary | null
}

interface ReservationDetails {
  id: number
  status: string
  number_of_tickets: number
  trip_id: number
  canceled_by?: {
    id: number
    name: string
    contact: string
    actor: string
  }
  user: {
    id: number
    name: string
    contact: string
    phone_number: string
    address: string
  }
  trip: {
    id: number
    name: string
    price: number
    is_active: number
    start_date: string
    end_date: string
    description: string | null
    image: string | null
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    hotels: any[]
  }
  latest_payment?: PaymentSummary | null
}
interface ReservationDetailsModalProps {
  isOpen: boolean
  onClose: () => void
  details: ReservationDetails | null
}
function ReservationDetailsModal({
  isOpen,
  onClose,
  details,
}: ReservationDetailsModalProps) {
  if (!isOpen || !details) return null

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Reservation Details</DialogTitle>
        </DialogHeader>
        <ScrollArea className="max-h-[80vh]">
          <div className="space-y-6 p-4">
            {/* Trip Information */}
            <div className="grid gap-4">
              <h3 className="text-lg font-semibold">Trip Information</h3>
              <div className="grid grid-cols-2 gap-2 text-sm">
                <div className="font-medium">Name:</div>
                <div>{details.trip?.name || 'N/A'}</div>
                <div className="font-medium">Price:</div>
                <div>${details.trip?.price || 'N/A'}</div>
                <div className="font-medium">Start Date:</div>
                <div>{details.trip?.start_date || 'N/A'}</div>
                <div className="font-medium">End Date:</div>
                <div>{details.trip?.end_date || 'N/A'}</div>
              </div>
            </div>
            {/* User Information */}
            <div className="grid gap-4">
              <h3 className="text-lg font-semibold">User Information</h3>
              <div className="grid grid-cols-2 gap-2 text-sm">
                <div className="font-medium">Name:</div>
                <div>{details.user?.name || 'N/A'}</div>
                <div className="font-medium">Email:</div>
                <div>{details.user?.contact || 'N/A'}</div>
                <div className="font-medium">Phone:</div>
                <div>{details.user?.phone_number || 'N/A'}</div>
                <div className="font-medium">Address:</div>
                <div>{details.user?.address || 'N/A'}</div>
              </div>
            </div>
            {/* Reservation Details */}
            <div className="grid gap-4">
              <h3 className="text-lg font-semibold">Reservation Details</h3>
              <div className="grid grid-cols-2 gap-2 text-sm">
                <div className="font-medium">Status:</div>
                <div className="capitalize">{details.status}</div>
                <div className="font-medium">Number of Tickets:</div>
                <div>{details.number_of_tickets}</div>
                <div className="font-medium">Total Amount:</div>
                <div>
                  $
                  {(
                    details.number_of_tickets * (details.trip?.price || 0)
                  ).toFixed(2)}
                </div>
              </div>
            </div>
            {details.latest_payment && (
              <div className="grid gap-4">
                <h3 className="text-lg font-semibold">Latest Payment</h3>
                <div className="grid grid-cols-2 gap-2 text-sm">
                  <div className="font-medium">Reference:</div>
                  <div>{details.latest_payment.reference}</div>
                  <div className="font-medium">Status:</div>
                  <div className="capitalize">{details.latest_payment.status}</div>
                  <div className="font-medium">Amount:</div>
                  <div>${details.latest_payment.amount.toFixed(2)}</div>
                </div>
              </div>
            )}
            {/* Cancellation Details */}
            {details.canceled_by && (
              <div className="grid gap-4">
                <h3 className="text-lg font-semibold">Cancellation Details</h3>
                <div className="grid grid-cols-2 gap-2 text-sm">
                  <div className="font-medium">Canceled By:</div>
                  <div>{details.canceled_by.name}</div>
                  <div className="font-medium">Actor Type:</div>
                  <div className="capitalize">{details.canceled_by.actor}</div>
                </div>
              </div>
            )}
          </div>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  )
}
async function fetchProfile(): Promise<ProfileData> {
  const token = localStorage.getItem('token')
  const response = await fetch(`${import.meta.env.VITE_API_URL}/api/me`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  })
  const data = await parseApiJson<ProfileData>(response)
  if (!data.success) {
    throw new Error(data.message)
  }
  return data.data
}

async function fetchNotifications(): Promise<NotificationsPayload> {
  const token = localStorage.getItem('token')
  const response = await fetch(`${import.meta.env.VITE_API_URL}/api/notifications`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  })
  const data = await parseApiJson<NotificationsPayload>(response)
  if (!data.success) {
    throw new Error(data.message)
  }
  return data.data
}

async function markNotificationAsRead(notificationId: number): Promise<NotificationItem> {
  const token = localStorage.getItem('token')
  const response = await fetch(
    `${import.meta.env.VITE_API_URL}/api/notifications/${notificationId}`,
    {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    },
  )
  const data = await parseApiJson<NotificationItem>(response)
  if (!data.success) {
    throw new Error(data.message)
  }
  return data.data
}

async function markAllNotificationsAsRead(): Promise<{ updated_count: number }> {
  const token = localStorage.getItem('token')
  const response = await fetch(
    `${import.meta.env.VITE_API_URL}/api/notifications/read-all`,
    {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    },
  )
  const data = await parseApiJson<{ updated_count: number }>(response)
  if (!data.success) {
    throw new Error(data.message)
  }
  return data.data
}

async function deleteNotification(notificationId: number): Promise<NotificationDeleteResponse> {
  const token = localStorage.getItem('token')
  const response = await fetch(
    `${import.meta.env.VITE_API_URL}/api/notifications/${notificationId}`,
    {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    },
  )
  const data = await parseApiJson<NotificationDeleteResponse>(response)
  if (!data.success) {
    throw new Error(data.message)
  }
  return data.data
}

async function deleteSelectedNotifications(
  notificationIds: number[],
): Promise<NotificationDeleteResponse> {
  const token = localStorage.getItem('token')
  const response = await fetch(
    `${import.meta.env.VITE_API_URL}/api/notifications/selected`,
    {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ notification_ids: notificationIds }),
    },
  )
  const data = await parseApiJson<NotificationDeleteResponse>(response)
  if (!data.success) {
    throw new Error(data.message)
  }
  return data.data
}

async function deleteAllNotifications(): Promise<NotificationDeleteResponse> {
  const token = localStorage.getItem('token')
  const response = await fetch(`${import.meta.env.VITE_API_URL}/api/notifications/all`, {
    method: 'DELETE',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  })
  const data = await parseApiJson<NotificationDeleteResponse>(response)
  if (!data.success) {
    throw new Error(data.message)
  }
  return data.data
}

async function createPaymentSession(
  reservationId: number,
): Promise<PaymentSummary> {
  const token = localStorage.getItem('token')
  const response = await fetch(
    `${import.meta.env.VITE_API_URL}/api/reservations/${reservationId}/payments`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ provider: 'paypal' }),
    },
  )
  const data = await parseApiJson<PaymentSummary>(response)
  if (!data.success) {
    throw new Error(data.message)
  }
  return data.data
}

async function fetchReservations(): Promise<Reservation[]> {
  const token = localStorage.getItem('token')
  const response = await fetch(
    `${import.meta.env.VITE_API_URL}/api/reservations`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    },
  )
  const data = await parseApiJson<Reservation[]>(response)
  if (!data.success) {
    throw new Error(data.message)
  }
  return data.data
}

async function fetchReservationDetails(
  id: number,
): Promise<ReservationDetails> {
  const token = localStorage.getItem('token')
  const response = await fetch(
    `${import.meta.env.VITE_API_URL}/api/reservations/${id}`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    },
  )
  const data = await parseApiJson<ReservationDetails>(response)
  if (!data.success) {
    throw new Error(data.message)
  }
  return data.data
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function updateReservation(id: number, data: any) {
  const token = localStorage.getItem('token')
  const response = await fetch(
    `${import.meta.env.VITE_API_URL}/api/reservations/${id}`,
    {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(data),
    },
  )
  const responseData = await parseApiJson<ReservationDetails>(response)
  if (!responseData.success) {
    throw new Error(responseData.message)
  }
  return responseData.data
}

interface EditReservationModalProps {
  isOpen: boolean
  onClose: () => void
  reservation: ReservationDetails | null
  onSubmit: (formData: FormData) => Promise<void>
}
function EditReservationModal({
  isOpen,
  onClose,
  reservation,
  onSubmit,
}: EditReservationModalProps) {
  if (!isOpen || !reservation) return null

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Edit Reservation</DialogTitle>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            const formData = new FormData(e.currentTarget)
            if (reservation && reservation.trip_id) {
              formData.append('trip_id', reservation.trip_id.toString())
            }
            onSubmit(formData)
          }}
        >
          <input type="hidden" name="_method" value="PUT" />
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="number_of_tickets">Number of Tickets</Label>
              <Input
                id="number_of_tickets"
                name="number_of_tickets"
                type="number"
                min="1"
                max="255"
                defaultValue={reservation.number_of_tickets}
              />
            </div>
            {reservation.status !== 'canceled' && (
              <div className="space-y-2">
                <Label htmlFor="status">Cancel Reservation</Label>
                <div className="flex items-center space-x-2">
                  <Checkbox id="cancel" name="status" value="on" />
                  <label
                    htmlFor="cancel"
                    className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                  >
                    Cancel this reservation
                  </label>
                </div>
              </div>
            )}
          </div>
          <div className="flex justify-end gap-4">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit">Save Changes</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

interface PaymentDialogProps {
  isOpen: boolean
  onClose: () => void
  reservation: Reservation | null
  paymentSession: PaymentSummary | null
  isStartingPayment: boolean
  onCreateSession: () => Promise<void>
}

function PaymentDialog({
  isOpen,
  onClose,
  reservation,
  paymentSession,
  isStartingPayment,
  onCreateSession,
}: PaymentDialogProps) {
  if (!reservation) return null

  const totalAmount = (reservation.trip?.price || 0) * reservation.number_of_tickets
  const paymentStatus = paymentSession?.status
  const tripDates = reservation.trip
    ? `${reservation.trip.start_date} - ${reservation.trip.end_date}`
    : 'Travel dates will be shown here.'
  const canStartSession = paymentStatus !== 'paid'
  const paymentReference =
    paymentSession?.provider === 'paypal' ? paymentSession.reference : null

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-xl overflow-hidden border-none bg-white p-0 shadow-2xl">
        <DialogHeader className="border-b bg-gradient-to-r from-[#151515] via-[#1F2937] to-[#0F172A] px-6 py-5 text-left">
          <DialogTitle className="flex items-center gap-3 text-2xl font-semibold text-white">
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-[#FFC439]">
              <FaPaypal className="h-5 w-5" />
            </span>
            Secure Payment
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-6 px-6 py-6">
          <div className="rounded-2xl border border-yellow-200 bg-[linear-gradient(135deg,#fffaf0,#fff7d6)] p-5 text-sm text-zinc-700">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.24em] text-yellow-700">
                  PayPal Checkout
                </p>
                <p className="mt-2 max-w-lg leading-6">
                  Complete your reservation using a secure PayPal approval flow. You will be redirected to PayPal and returned automatically after confirmation.
                </p>
              </div>
              <div className="shrink-0 rounded-full border border-yellow-300 bg-white px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-yellow-700">
                Presentation Ready
              </div>
            </div>
          </div>

          <div className="rounded-[1.5rem] border border-zinc-200 bg-[#fcfaf5] p-5 shadow-sm">
            <div className="mb-4 flex items-start justify-between gap-4">
              <div>
                <div className="text-sm font-medium text-zinc-500">Reservation</div>
                <div className="text-xl font-semibold text-zinc-900">
                  {reservation.trip?.name || 'Trip Reservation'}
                </div>
                <p className="mt-1 text-sm text-zinc-500">{tripDates}</p>
              </div>
              <Badge
                variant="outline"
                className={
                  paymentStatus === 'paid'
                    ? 'border-green-300 bg-green-50 text-green-700'
                    : paymentStatus === 'pending'
                      ? 'border-yellow-300 bg-yellow-50 text-yellow-700'
                      : paymentStatus === 'failed'
                        ? 'border-red-300 bg-red-50 text-red-700'
                        : paymentStatus === 'cancelled'
                          ? 'border-gray-300 bg-gray-100 text-gray-700'
                          : 'border-blue-300 bg-blue-50 text-blue-700'
                }
              >
                {paymentStatus
                  ? paymentStatus.charAt(0).toUpperCase() + paymentStatus.slice(1)
                  : 'Not Started'}
              </Badge>
            </div>

            <div className="grid gap-3 text-sm text-zinc-700 sm:grid-cols-2">
              <div className="flex justify-between gap-4 rounded-xl border border-zinc-200 bg-white px-4 py-3">
                <span className="text-zinc-500">Tickets</span>
                <span className="font-semibold text-zinc-900">{reservation.number_of_tickets}</span>
              </div>
              <div className="flex justify-between gap-4 rounded-xl border border-zinc-200 bg-white px-4 py-3">
                <span className="text-zinc-500">Price per Person</span>
                <span className="font-semibold text-zinc-900">
                  ${(reservation.trip?.price || 0).toFixed(2)}
                </span>
              </div>
              <div className="flex justify-between gap-4 rounded-xl border border-zinc-200 bg-white px-4 py-3 sm:col-span-2">
                <span className="text-zinc-500">Total Amount</span>
                <span className="font-semibold text-zinc-900">${totalAmount.toFixed(2)}</span>
              </div>
              {paymentReference && (
                <div className="flex justify-between gap-4 rounded-xl border border-zinc-200 bg-white px-4 py-3 sm:col-span-2">
                  <span className="text-zinc-500">Payment Reference</span>
                  <span className="break-all text-right font-semibold text-zinc-900">
                    {paymentReference}
                  </span>
                </div>
              )}
            </div>
          </div>

          {paymentSession?.failure_message && paymentStatus !== 'paid' && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm leading-6 text-red-700">
              {paymentSession.failure_message}
            </div>
          )}

          {paymentStatus === 'paid' ? (
            <div className="rounded-xl border border-green-200 bg-green-50 p-4 text-sm leading-6 text-green-700">
              Your PayPal payment has been completed successfully. This reservation is now confirmed and ready to review from your profile.
            </div>
          ) : canStartSession ? (
            <div className="space-y-3">
              <div className="rounded-2xl border border-zinc-200 bg-white px-5 py-4 text-sm leading-6 text-zinc-600 shadow-sm">
                {paymentSession && paymentStatus === 'pending'
                  ? 'A previous approval was not completed. Continue securely with PayPal to finish this reservation.'
                  : 'You will be redirected to PayPal to approve the payment securely and then returned to the website automatically.'}
              </div>
              <Button
                onClick={onCreateSession}
                className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#FFC439] font-semibold text-[#003087] shadow-sm transition-transform hover:scale-[1.01] hover:bg-[#f6b800]"
                disabled={isStartingPayment}
              >
                {isStartingPayment ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Opening PayPal...
                  </>
                ) : (
                  <>
                    <FaPaypal className="h-5 w-5 text-[#003087]" />
                    Pay with PayPal
                  </>
                )}
              </Button>
            </div>
          ) : (
            <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm leading-6 text-blue-700">
              This payment has already been completed successfully.
            </div>
          )}
        </div>

        <div className="border-t px-6 py-4">
          <Button variant="outline" onClick={onClose} className="w-full">
            Close
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

export default function ShowProfile() {
  const location = useLocation()
  const navigate = useNavigate()
  const {
    data: profile,
    error: profileError,
    isLoading: isProfileLoading,
  } = useQuery<ProfileData, Error>({
    queryKey: PROFILE_QUERY_KEY,
    queryFn: fetchProfile,
  })

  const {
    data: reservations,
    error: reservationsError,
    isLoading: isReservationsLoading,
    refetch: refetchReservations,
  } = useQuery<Reservation[], Error>({
    queryKey: RESERVATIONS_QUERY_KEY,
    queryFn: fetchReservations,
  })

  const {
    data: notificationsData,
    error: notificationsError,
    isLoading: isNotificationsLoading,
    refetch: refetchNotifications,
  } = useQuery<NotificationsPayload, Error>({
    queryKey: NOTIFICATIONS_QUERY_KEY,
    queryFn: fetchNotifications,
    refetchOnMount: 'always',
    refetchOnWindowFocus: true,
  })

  const [selectedReservation, setSelectedReservation] = useState<number | null>(
    null,
  )
  const [reservationDetails, setReservationDetails] =
    useState<ReservationDetails | null>(null)
  const [editingReservation, setEditingReservation] = useState<number | null>(
    null,
  )
  const [paymentReservation, setPaymentReservation] = useState<Reservation | null>(null)
  const [paymentSession, setPaymentSession] = useState<PaymentSummary | null>(null)
  const [isPaymentDialogOpen, setIsPaymentDialogOpen] = useState(false)
  const [isStartingPayment, setIsStartingPayment] = useState(false)
  const [markingNotificationId, setMarkingNotificationId] = useState<number | null>(null)
  const [isMarkingAllNotifications, setIsMarkingAllNotifications] = useState(false)
  const [isNotificationsSectionOpen, setIsNotificationsSectionOpen] = useState(false)
  const [isReservationsSectionOpen, setIsReservationsSectionOpen] = useState(false)
  const [expandedReservationIds, setExpandedReservationIds] = useState<number[]>([])
  const [pendingReservationNavigationId, setPendingReservationNavigationId] = useState<number | null>(null)
  const [highlightedReservationId, setHighlightedReservationId] = useState<number | null>(null)
  const [selectedNotificationIds, setSelectedNotificationIds] = useState<number[]>([])
  const [pendingDeleteAction, setPendingDeleteAction] =
    useState<NotificationDeleteAction | null>(null)
  const [isDeletingNotifications, setIsDeletingNotifications] = useState(false)
  const queryClient = useQueryClient()
  const { toast } = useToast()
  const reservationItemRefs = useRef<Record<number, HTMLDivElement | null>>({})

  const isQueryCancellationError = (error: unknown) =>
    isCancelledError(error) ||
    (error instanceof Error &&
      (error.name === 'CancelledError' || error.name === 'CanceledError'))

  const refreshNotifications = async () => {
    await queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_QUERY_KEY })

    try {
      await refetchNotifications()
    } catch (error) {
      if (!isQueryCancellationError(error)) {
        throw error
      }
    }
  }

  const refreshReservationsAndNotifications = async () => {
    await queryClient.invalidateQueries({ queryKey: RESERVATIONS_QUERY_KEY })

    try {
      await Promise.all([refetchReservations(), refetchNotifications()])
    } catch (error) {
      if (!isQueryCancellationError(error)) {
        throw error
      }
    }
  }

  const syncNotificationsAfterDelete = (deletedIds: number[] | 'all') => {
    queryClient.setQueryData<NotificationsPayload>(
      NOTIFICATIONS_QUERY_KEY,
      (current) => {
        if (!current) return current

        if (deletedIds === 'all') {
          return {
            unread_count: 0,
            items: [],
          }
        }

        const deletedIdSet = new Set(deletedIds)
        const remainingItems = current.items.filter(
          (notification) => !deletedIdSet.has(notification.id),
        )

        return {
          unread_count: remainingItems.filter((notification) => !notification.is_read).length,
          items: remainingItems,
        }
      },
    )
  }

  const toggleReservationItem = (reservationId: number) => {
    setExpandedReservationIds((current) =>
      current.includes(reservationId)
        ? current.filter((id) => id !== reservationId)
        : [...current, reservationId],
    )
  }

  const navigateToReservationFromNotification = (notification: NotificationItem) => {
    if (!notification.reservation_id) {
      return
    }

    const reservationExists = reservations?.some(
      (reservation) => reservation.id === notification.reservation_id,
    )

    if (!reservationExists) {
      toast({
        title: 'Reservation unavailable',
        description:
          'The reservation linked to this notification is no longer available in your account.',
        variant: 'destructive',
      })
      return
    }

    setIsReservationsSectionOpen(true)
    setExpandedReservationIds((current) =>
      current.includes(notification.reservation_id!)
        ? current
        : [...current, notification.reservation_id!],
    )
    setPendingReservationNavigationId(notification.reservation_id)
  }

  const openDeleteDialog = (action: NotificationDeleteAction) => {
    setPendingDeleteAction(action)
  }

  const closeDeleteDialog = () => {
    if (isDeletingNotifications) return
    setPendingDeleteAction(null)
  }

  const [currentHeroIndex, setCurrentHeroIndex] = useState(0)
  const [heroImages, setHeroImages] = useState<HeroImage[]>([])

  useEffect(() => {
    if (isReservationsLoading) {
      return
    }

    const searchParams = new URLSearchParams(location.search)
    const reservationFromQuery = Number(
      searchParams.get('reservation_id') || searchParams.get('reservation') || '',
    )
    const reservationFromState = Number(
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      ((location.state as any)?.reservationId as number | undefined) ?? '',
    )
    const targetReservationId = Number.isFinite(reservationFromQuery) && reservationFromQuery > 0
      ? reservationFromQuery
      : Number.isFinite(reservationFromState) && reservationFromState > 0
        ? reservationFromState
        : null

    if (!targetReservationId) {
      return
    }

    const reservationExists = reservations?.some(
      (reservation) => reservation.id === targetReservationId,
    )

    if (!reservationExists) {
      toast({
        title: 'Reservation not found',
        description:
          'The reservation linked to this notification could not be found in your account.',
        variant: 'destructive',
      })
      navigate('/profile', { replace: true })
      return
    }

    setIsReservationsSectionOpen(true)
    setExpandedReservationIds((current) =>
      current.includes(targetReservationId)
        ? current
        : [...current, targetReservationId],
    )
    setPendingReservationNavigationId(targetReservationId)
    navigate('/profile', { replace: true })
  }, [isReservationsLoading, location.search, location.state, navigate, reservations, toast])

  useEffect(() => {
    setSelectedNotificationIds((current) => {
      const availableIds = new Set(
        (notificationsData?.items ?? []).map((notification) => notification.id),
      )

      return current.filter((id) => availableIds.has(id))
    })
  }, [notificationsData])

  useEffect(() => {
    if (
      !pendingReservationNavigationId ||
      !isReservationsSectionOpen ||
      !expandedReservationIds.includes(pendingReservationNavigationId)
    ) {
      return
    }

    const targetElement = reservationItemRefs.current[pendingReservationNavigationId]

    if (!targetElement) {
      return
    }

    const navigationTimer = window.setTimeout(() => {
      targetElement.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      })
      setHighlightedReservationId(pendingReservationNavigationId)
      setPendingReservationNavigationId(null)
    }, 180)

    return () => window.clearTimeout(navigationTimer)
  }, [
    expandedReservationIds,
    isReservationsSectionOpen,
    pendingReservationNavigationId,
    reservations,
  ])

  useEffect(() => {
    if (!highlightedReservationId) {
      return
    }

    const highlightTimer = window.setTimeout(() => {
      setHighlightedReservationId(null)
    }, 2400)

    return () => window.clearTimeout(highlightTimer)
  }, [highlightedReservationId])

  useEffect(() => {
    const fetchHeroImages = async () => {
      try {
        const response = await axios.get(
          `${import.meta.env.VITE_API_URL}/api/hero-images/profile`,
        )
        setHeroImages(response.data.data)
      } catch (error) {
        console.error('Error fetching hero images:', error)
      }
    }

    fetchHeroImages()
  }, [])

  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentHeroIndex((prevIndex) => (prevIndex + 1) % heroImages.length)
    }, 5000) // Change image every 5 seconds

    return () => clearInterval(interval)
  }, [heroImages.length])

  const handleEdit = async (id: number) => {
    try {
      const details = await fetchReservationDetails(id)
      setReservationDetails(details)
      setEditingReservation(id)
    } catch (error) {
      console.error('Error fetching reservation details for edit:', error)
    }
  }

  const handleEditSubmit = async (formData: FormData) => {
    if (!editingReservation) return

    try {
      const updatedData = {
        trip_id: formData.get('trip_id'),
        number_of_tickets: formData.get('number_of_tickets'),
        status: formData.get('status') === 'on' ? 'canceled' : undefined,
      }

      await updateReservation(editingReservation, updatedData)
      await refreshReservationsAndNotifications()
      setEditingReservation(null)

      toast({
        title: 'Success',
        description: 'Reservation updated successfully',
      })
    } catch (error) {
      console.error('Error updating reservation:', error)
      toast({
        title: 'Error',
        description:
          error instanceof Error
            ? error.message
            : 'Failed to update reservation',
        variant: 'destructive',
      })
    }
  }

  const handleOpenPaymentDialog = (reservation: Reservation) => {
    const latestPayPalPayment =
      reservation.latest_payment?.provider === 'paypal'
        ? reservation.latest_payment
        : null

    setPaymentReservation(reservation)
    setPaymentSession(latestPayPalPayment)
    setIsPaymentDialogOpen(true)
  }

  const handleClosePaymentDialog = () => {
    setIsPaymentDialogOpen(false)
    setPaymentReservation(null)
    setPaymentSession(null)
    setIsStartingPayment(false)
  }

  const handleCreatePaymentSession = async () => {
    if (!paymentReservation) return

    try {
      setIsStartingPayment(true)
      const payment = await createPaymentSession(paymentReservation.id)
      setPaymentSession(payment)
      await refreshReservationsAndNotifications()

      if (payment.approval_url && payment.provider === 'paypal') {
        toast({
          title: 'Redirecting to PayPal',
          description: 'You will be redirected to approve the payment securely.',
        })
        window.location.assign(payment.approval_url)
        return
      }

      setPaymentSession(null)
      toast({
        title: 'Secure checkout unavailable',
        description:
          'PayPal checkout is not available right now. Please verify the payment configuration and try again.',
        variant: 'destructive',
      })
    } catch (error) {
      if (isQueryCancellationError(error)) {
        return
      }

      toast({
        title: 'Unable to start payment',
        description:
          error instanceof Error
            ? error.message
            : 'Failed to start the payment session.',
        variant: 'destructive',
      })
    } finally {
      setIsStartingPayment(false)
    }
  }

  const handleMarkNotificationAsRead = async (notificationId: number) => {
    try {
      setMarkingNotificationId(notificationId)
      await markNotificationAsRead(notificationId)
      queryClient.setQueryData<NotificationsPayload>(
        NOTIFICATIONS_QUERY_KEY,
        (current) => {
          if (!current) return current

          const wasUnread = current.items.find(
            (notification) => notification.id === notificationId,
          )?.is_read === false

          return {
            unread_count: wasUnread
              ? Math.max(0, current.unread_count - 1)
              : current.unread_count,
            items: current.items.map((notification) =>
              notification.id === notificationId
                ? {
                    ...notification,
                    is_read: true,
                    read_at: notification.read_at ?? new Date().toISOString(),
                  }
                : notification,
            ),
          }
        },
      )
      await refreshNotifications()
    } catch (error) {
      toast({
        title: 'Unable to update notification',
        description:
          error instanceof Error
            ? error.message
            : 'Failed to mark notification as read.',
        variant: 'destructive',
      })
    } finally {
      setMarkingNotificationId(null)
    }
  }

  const handleMarkAllNotificationsAsRead = async () => {
    try {
      setIsMarkingAllNotifications(true)
      await markAllNotificationsAsRead()
      queryClient.setQueryData<NotificationsPayload>(
        NOTIFICATIONS_QUERY_KEY,
        (current) => {
          if (!current) return current

          return {
            unread_count: 0,
            items: current.items.map((notification) => ({
              ...notification,
              is_read: true,
              read_at: notification.read_at ?? new Date().toISOString(),
            })),
          }
        },
      )
      await refreshNotifications()
      toast({
        title: 'Notifications updated',
        description: 'All notifications have been marked as read.',
      })
    } catch (error) {
      toast({
        title: 'Unable to update notifications',
        description:
          error instanceof Error
            ? error.message
            : 'Failed to mark all notifications as read.',
        variant: 'destructive',
      })
    } finally {
      setIsMarkingAllNotifications(false)
    }
  }

  const handleToggleNotificationSelection = (notificationId: number, checked: boolean) => {
    setSelectedNotificationIds((current) =>
      checked
        ? Array.from(new Set([...current, notificationId]))
        : current.filter((id) => id !== notificationId),
    )
  }

  const handleToggleSelectAllNotifications = (checked: boolean) => {
    if (!notificationsData?.items.length) {
      setSelectedNotificationIds([])
      return
    }

    setSelectedNotificationIds(
      checked ? notificationsData.items.map((notification) => notification.id) : [],
    )
  }

  const handleConfirmDeleteNotifications = async () => {
    if (!pendingDeleteAction) return

    try {
      setIsDeletingNotifications(true)

      if (pendingDeleteAction.mode === 'single') {
        const targetId = pendingDeleteAction.ids[0]

        if (!targetId) {
          throw new Error('No notification was selected for deletion.')
        }

        const deleted = await deleteNotification(targetId)
        syncNotificationsAfterDelete(deleted.deleted_id ? [deleted.deleted_id] : pendingDeleteAction.ids)
      } else if (pendingDeleteAction.mode === 'selected') {
        const deleted = await deleteSelectedNotifications(pendingDeleteAction.ids)
        syncNotificationsAfterDelete(deleted.deleted_ids ?? pendingDeleteAction.ids)
        setSelectedNotificationIds([])
      } else {
        await deleteAllNotifications()
        syncNotificationsAfterDelete('all')
        setSelectedNotificationIds([])
      }

      await refreshNotifications()

      toast({
        title: 'Notifications deleted',
        description:
          pendingDeleteAction.mode === 'single'
            ? 'The notification has been removed successfully.'
            : pendingDeleteAction.mode === 'selected'
              ? 'Selected notifications have been removed successfully.'
              : 'All notifications have been removed successfully.',
      })

      setPendingDeleteAction(null)
    } catch (error) {
      toast({
        title: 'Unable to delete notifications',
        description:
          error instanceof Error
            ? error.message
            : 'The requested notifications could not be deleted.',
        variant: 'destructive',
      })
    } finally {
      setIsDeletingNotifications(false)
    }
  }

  const notificationItems = notificationsData?.items ?? []
  const unreadNotificationsCount = notificationsData?.unread_count ?? 0
  const allNotificationsSelected =
    notificationItems.length > 0 &&
    selectedNotificationIds.length === notificationItems.length
  const confirmedReservationsCount =
    reservations?.filter((reservation) => reservation.status === 'confirmed').length ?? 0
  const pendingReservationsCount =
    reservations?.filter((reservation) => reservation.status === 'pending').length ?? 0

  const getReservationStatusClasses = (status: Reservation['status']) => {
    switch (status) {
      case 'confirmed':
        return 'bg-green-50 text-green-700 border-green-300'
      case 'pending':
        return 'bg-yellow-50 text-yellow-700 border-yellow-300'
      case 'canceled':
        return 'bg-red-50 text-red-700 border-red-300'
      default:
        return 'bg-blue-50 text-blue-700 border-blue-300'
    }
  }

  const getPaymentStatusClasses = (status: PaymentStatus) => {
    switch (status) {
      case 'paid':
        return 'bg-green-50 text-green-700 border-green-300'
      case 'pending':
        return 'bg-yellow-50 text-yellow-700 border-yellow-300'
      case 'failed':
        return 'bg-red-50 text-red-700 border-red-300'
      case 'cancelled':
      default:
        return 'bg-gray-100 text-gray-700 border-gray-300'
    }
  }

  if (profileError || reservationsError) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-red-700 p-4">
          {profileError?.message || reservationsError?.message}
        </div>
      </div>
    )
  }

  if (isProfileLoading || isReservationsLoading) {
    return (
      <div className="min-h-screen">
        {/* Hero Section */}
        <div className="relative h-[500px]">
          {heroImages.map((image, index) => (
            <div
              key={index}
              className={`absolute inset-0 transition-opacity duration-1000 ${
                index === currentHeroIndex ? 'opacity-100' : 'opacity-0'
              }`}
            >
              <img
                src={image.path}
                alt={`Hero ${index + 1}`}
                className="w-full h-[500px] object-cover"
              />
            </div>
          ))}

          {/* Dots navigation */}
          <div className="absolute bottom-4 left-1/2 transform -translate-x-1/2 flex space-x-2 z-20">
            {heroImages.map((_, index) => (
              <button
                key={index}
                onClick={() => setCurrentHeroIndex(index)}
                className={`w-2 h-2 rounded-full transition-all duration-300 ${
                  index === currentHeroIndex
                    ? 'bg-white w-4'
                    : 'bg-white/50 hover:bg-white/75'
                }`}
                aria-label={`Go to slide ${index + 1}`}
              />
            ))}
          </div>
        </div>

        <div className="max-w-4xl mx-auto px-4 py-8">
          <div className="space-y-8">
            {/* Profile Section Skeleton */}
            <div>
              <h2 className="text-2xl font-semibold mb-8">Profile Details</h2>
              <div className="grid grid-cols-1 gap-8 rounded-[1.35rem] bg-white p-6 shadow-sm md:grid-cols-2">
                <div className="space-y-6">
                  <div>
                    <Skeleton className="mb-2 h-4 w-20 rounded-full" />
                    <Skeleton className="h-6 w-32 rounded-full" />
                  </div>
                  <div>
                    <Skeleton className="mb-2 h-4 w-24 rounded-full" />
                    <Skeleton className="h-6 w-40 rounded-full" />
                  </div>
                  <div>
                    <Skeleton className="mb-2 h-4 w-16 rounded-full" />
                    <Skeleton className="h-6 w-48 rounded-full" />
                  </div>
                </div>
                <div className="flex flex-col justify-between">
                  <div>
                    <Skeleton className="mb-2 h-4 w-20 rounded-full" />
                    <Skeleton className="h-6 w-56 rounded-full" />
                  </div>
                  <Skeleton className="h-10 w-full rounded-xl" />
                </div>
              </div>
            </div>

            {/* Reservations Section Skeleton */}
            <div>
              <h2 className="text-2xl font-semibold mb-8">My Reservations</h2>
              <div className="space-y-4">
                {[1, 2].map((i) => (
                  <div
                    key={i}
                    className="rounded-[1.35rem] bg-white p-6 shadow-sm"
                  >
                    <div className="flex justify-between items-center mb-4">
                      <Skeleton className="h-6 w-48 rounded-full" />
                      <Skeleton className="h-6 w-24 rounded-full" />
                    </div>
                    <div className="space-y-4">
                      <div className="flex justify-between items-center">
                        <Skeleton className="h-4 w-32 rounded-full" />
                        <Skeleton className="h-4 w-16 rounded-full" />
                      </div>
                      <div className="flex justify-between items-center">
                        <Skeleton className="h-4 w-24 rounded-full" />
                        <Skeleton className="h-4 w-20 rounded-full" />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    )
  }
  return (
    <div className="min-h-screen">
      {/* Hero Section */}
      <div className="relative h-[500px]">
        {heroImages?.map((image, index) => (
          <div
            key={index}
            className={`absolute inset-0 transition-opacity duration-1000 ${
              index === currentHeroIndex ? 'opacity-100' : 'opacity-0'
            }`}
          >
            <img
              src={image.path}
              alt={`Hero ${index + 1}`}
              className="w-full h-[500px] object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-black/40 via-black/10 to-transparent z-0"></div>
            <div className="absolute inset-0 bg-gradient-to-b from-black/50 via-black/10 to-transparent z-0"></div>
            <div className="absolute inset-0 bg-gradient-to-l from-black/10 via-black/10 to-transparent z-0"></div>
          </div>
        ))}

        {/* Dots navigation */}
        <div className="absolute bottom-4 left-1/2 transform -translate-x-1/2 flex space-x-2 z-20">
          {heroImages?.map((_, index) => (
            <button
              key={index}
              onClick={() => setCurrentHeroIndex(index)}
              className={`w-2 h-2 rounded-full transition-all duration-300 ${
                index === currentHeroIndex
                  ? 'bg-white w-4'
                  : 'bg-white/50 hover:bg-white/75'
              }`}
              aria-label={`Go to slide ${index + 1}`}
            />
          ))}
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 py-8 space-y-8">
        <div>
          <h2 className="text-2xl font-semibold mb-8">Profile Details</h2>
          <div className="grid grid-cols-2 gap-8 bg-white p-6 rounded-lg shadow">
            {/* Left Column */}
            <div className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-gray-600 mb-1">
                  Name
                </label>
                <div className="text-lg">{profile?.name}</div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-600 mb-1">
                  Phone Number
                </label>
                <div className="text-lg">
                  {profile?.phone_number || 'Not provided'}
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-600 mb-1">
                  Email
                </label>
                <div className="text-lg">{profile?.contact}</div>
              </div>
            </div>

            {/* Right Column */}
            <div className="flex flex-col justify-between">
              <div>
                <label className="block text-sm font-medium text-gray-600 mb-1">
                  Address
                </label>
                <div className="text-lg">
                  {profile?.address || 'Not provided'}
                </div>
              </div>
              <div>
                <Link to="/edit-profile">
                  <Button className="w-full bg-[#18181B] text-white hover:bg-[#27272A] hover:text-yellow-600">
                    Edit Profile
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </div>

        <Card className="overflow-hidden border-zinc-200 shadow-sm">
          <button
            type="button"
            onClick={() => setIsNotificationsSectionOpen((current) => !current)}
            className="flex w-full items-center justify-between gap-4 bg-white px-6 py-5 text-left transition-colors hover:bg-zinc-50"
          >
            <div className="flex min-w-0 items-center gap-4">
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-yellow-50 text-yellow-700">
                <Bell className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-2xl font-semibold text-zinc-900">Notifications</h2>
                <p className="mt-1 text-sm text-zinc-500">
                  Stay updated on bookings, approvals, and payment events.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Badge
                variant="outline"
                className="border-yellow-300 bg-yellow-50 text-yellow-700"
              >
                {unreadNotificationsCount} unread
              </Badge>
              <Badge variant="outline" className="border-zinc-200 text-zinc-600">
                {notificationItems.length} total
              </Badge>
              <ChevronDown
                className={`h-5 w-5 text-zinc-500 transition-transform ${
                  isNotificationsSectionOpen ? 'rotate-180' : ''
                }`}
              />
            </div>
          </button>

          {isNotificationsSectionOpen && (
            <div className="animate-in slide-in-from-top-2 border-t bg-zinc-50/40 px-6 py-6 duration-200">
              <div className="mb-6 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-3 rounded-xl border border-zinc-200 bg-white px-4 py-2">
                    <Checkbox
                      checked={allNotificationsSelected}
                      onCheckedChange={(checked) =>
                        handleToggleSelectAllNotifications(checked === true)
                      }
                      disabled={!notificationItems.length || isDeletingNotifications}
                    />
                    <span className="text-sm font-medium text-zinc-700">Select All</span>
                  </div>
                  <Badge variant="outline" className="border-zinc-200 bg-white text-zinc-600">
                    {selectedNotificationIds.length} selected
                  </Badge>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <Button
                    variant="outline"
                    onClick={handleMarkAllNotificationsAsRead}
                    disabled={
                      isMarkingAllNotifications ||
                      unreadNotificationsCount === 0 ||
                      isDeletingNotifications
                    }
                  >
                    {isMarkingAllNotifications ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Updating...
                      </>
                    ) : (
                      'Mark All as Read'
                    )}
                  </Button>
                  <Button
                    variant="outline"
                    className="border-red-200 text-red-700 hover:bg-red-50 hover:text-red-800"
                    disabled={!selectedNotificationIds.length || isDeletingNotifications}
                    onClick={() =>
                      openDeleteDialog({
                        mode: 'selected',
                        ids: selectedNotificationIds,
                        title: 'Delete selected notifications?',
                        description:
                          'The selected notifications will be permanently removed from your account.',
                      })
                    }
                  >
                    <Trash2 className="h-4 w-4" />
                    Delete Selected
                  </Button>
                  <Button
                    variant="outline"
                    className="border-red-200 text-red-700 hover:bg-red-50 hover:text-red-800"
                    disabled={!notificationItems.length || isDeletingNotifications}
                    onClick={() =>
                      openDeleteDialog({
                        mode: 'all',
                        ids: notificationItems.map((notification) => notification.id),
                        title: 'Delete all notifications?',
                        description:
                          'This will permanently remove all notifications from your account.',
                      })
                    }
                  >
                    <Trash2 className="h-4 w-4" />
                    Delete All
                  </Button>
                </div>
              </div>

              {notificationsError ? (
                <Card>
                  <CardContent className="flex min-h-[120px] items-center justify-center">
                    <p className="text-sm text-red-600">{notificationsError.message}</p>
                  </CardContent>
                </Card>
              ) : isNotificationsLoading ? (
                <div className="grid gap-4">
                  {[1, 2, 3].map((item) => (
                    <Card key={item} className="border-zinc-200 bg-white shadow-sm">
                      <CardContent className="space-y-3 p-6">
                        <Skeleton className="h-5 w-40 rounded-full" />
                        <Skeleton className="h-4 w-full rounded-full" />
                        <Skeleton className="h-4 w-2/3 rounded-full" />
                      </CardContent>
                    </Card>
                  ))}
                </div>
              ) : notificationItems.length > 0 ? (
                <div className="space-y-4">
                  {notificationItems.map((notification) => (
                    <div
                      key={notification.id}
                      role={notification.reservation_id ? 'button' : undefined}
                      tabIndex={notification.reservation_id ? 0 : undefined}
                      onClick={() => {
                        if (notification.reservation_id) {
                          navigateToReservationFromNotification(notification)
                        }
                      }}
                      onKeyDown={(event) => {
                        if (
                          notification.reservation_id &&
                          (event.key === 'Enter' || event.key === ' ')
                        ) {
                          event.preventDefault()
                          navigateToReservationFromNotification(notification)
                        }
                      }}
                      className={`rounded-2xl border bg-white p-5 shadow-sm transition-colors ${
                        notification.is_read
                          ? 'border-zinc-200'
                          : 'border-yellow-300 bg-yellow-50/30'
                      } ${
                        notification.reservation_id
                          ? 'cursor-pointer hover:border-yellow-300 hover:bg-yellow-50/40'
                          : ''
                      }`}
                    >
                      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                        <div className="flex min-w-0 flex-1 gap-4">
                          <div
                            className="pt-1"
                            onClick={(event) => event.stopPropagation()}
                          >
                            <Checkbox
                              checked={selectedNotificationIds.includes(notification.id)}
                              onCheckedChange={(checked) =>
                                handleToggleNotificationSelection(
                                  notification.id,
                                  checked === true,
                                )
                              }
                              disabled={isDeletingNotifications}
                            />
                          </div>

                          <div className="min-w-0 space-y-2">
                            <div className="flex flex-wrap items-center gap-3">
                              <h3 className="text-lg font-semibold text-zinc-900">
                                {notification.title}
                              </h3>
                              {!notification.is_read ? (
                                <Badge
                                  variant="outline"
                                  className="border-yellow-300 bg-yellow-50 text-yellow-700"
                                >
                                  New
                                </Badge>
                              ) : (
                                <Badge
                                  variant="outline"
                                  className="border-green-300 bg-green-50 text-green-700"
                                >
                                  Read
                                </Badge>
                              )}
                            </div>
                            <p className="text-sm leading-6 text-zinc-600">
                              {notification.message}
                            </p>
                            <p className="text-xs text-zinc-400">
                              {notification.created_at
                                ? new Date(notification.created_at).toLocaleString()
                                : 'Just now'}
                            </p>
                            {notification.reservation_id && (
                              <p className="text-xs font-medium text-yellow-700">
                                Click to open the related reservation
                              </p>
                            )}
                          </div>
                        </div>

                        <div
                          className="flex shrink-0 flex-wrap items-center gap-2"
                          onClick={(event) => event.stopPropagation()}
                        >
                          {!notification.is_read && (
                            <Button
                              variant="outline"
                              onClick={() => handleMarkNotificationAsRead(notification.id)}
                              disabled={markingNotificationId === notification.id || isDeletingNotifications}
                            >
                              {markingNotificationId === notification.id ? (
                                <>
                                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                  Updating...
                                </>
                              ) : (
                                'Mark as Read'
                              )}
                            </Button>
                          )}
                          <Button
                            variant="outline"
                            size="icon"
                            className="border-red-200 text-red-700 hover:bg-red-50 hover:text-red-800"
                            disabled={isDeletingNotifications}
                            onClick={() =>
                              openDeleteDialog({
                                mode: 'single',
                                ids: [notification.id],
                                title: 'Delete this notification?',
                                description:
                                  'This notification will be permanently removed from your account.',
                              })
                            }
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <Card>
                  <CardContent className="flex min-h-[160px] flex-col items-center justify-center gap-3 text-center">
                    <Bell className="h-8 w-8 text-zinc-300" />
                    <p className="text-lg font-medium text-gray-700">No notifications yet</p>
                    <p className="text-sm text-gray-500">
                      Reservation and payment updates will appear here.
                    </p>
                  </CardContent>
                </Card>
              )}
            </div>
          )}
        </Card>

        <Card className="overflow-hidden border-zinc-200 shadow-sm">
          <button
            type="button"
            onClick={() => setIsReservationsSectionOpen((current) => !current)}
            className="flex w-full items-center justify-between gap-4 bg-white px-6 py-5 text-left transition-colors hover:bg-zinc-50"
          >
            <div className="flex min-w-0 items-center gap-4">
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-zinc-100 text-zinc-700">
                <Ticket className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-2xl font-semibold text-zinc-900">My Reservations</h2>
                <p className="mt-1 text-sm text-zinc-500">
                  Review bookings, payment progress, and reservation actions.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Badge variant="outline" className="border-zinc-200 text-zinc-600">
                {reservations?.length ?? 0} total
              </Badge>
              <Badge
                variant="outline"
                className="border-yellow-300 bg-yellow-50 text-yellow-700"
              >
                {pendingReservationsCount} pending
              </Badge>
              <Badge
                variant="outline"
                className="border-green-300 bg-green-50 text-green-700"
              >
                {confirmedReservationsCount} confirmed
              </Badge>
              <ChevronDown
                className={`h-5 w-5 text-zinc-500 transition-transform ${
                  isReservationsSectionOpen ? 'rotate-180' : ''
                }`}
              />
            </div>
          </button>

          {isReservationsSectionOpen && (
            <div className="animate-in slide-in-from-top-2 border-t bg-zinc-50/40 px-6 py-6 duration-200">
              <div className="space-y-4">
                {reservations && reservations.length > 0 ? (
                  reservations.map((reservation) => {
                    const isExpanded = expandedReservationIds.includes(reservation.id)
                    const totalAmount =
                      (reservation.trip?.price ?? 0) * reservation.number_of_tickets

                    return (
                      <div
                        key={reservation.id}
                        id={`reservation-${reservation.id}`}
                        ref={(element) => {
                          reservationItemRefs.current[reservation.id] = element
                        }}
                        className={`overflow-hidden rounded-2xl border bg-white shadow-sm transition-all duration-500 ${
                          highlightedReservationId === reservation.id
                            ? 'border-yellow-400 ring-2 ring-yellow-200 shadow-lg'
                            : 'border-zinc-200'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => toggleReservationItem(reservation.id)}
                          className="flex w-full flex-col gap-4 px-5 py-5 text-left transition-colors hover:bg-zinc-50 lg:flex-row lg:items-center lg:justify-between"
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-3">
                              <h3 className="text-lg font-semibold text-zinc-900">
                                {reservation.trip?.name || 'Trip Unavailable'}
                              </h3>
                              <Badge
                                variant="outline"
                                className={getReservationStatusClasses(reservation.status)}
                              >
                                {reservation.status.charAt(0).toUpperCase() +
                                  reservation.status.slice(1)}
                              </Badge>
                              {reservation.latest_payment && (
                                <Badge
                                  variant="outline"
                                  className={getPaymentStatusClasses(
                                    reservation.latest_payment.status,
                                  )}
                                >
                                  Payment:{' '}
                                  {reservation.latest_payment.status.charAt(0).toUpperCase() +
                                    reservation.latest_payment.status.slice(1)}
                                </Badge>
                              )}
                            </div>
                            <div className="mt-2 flex flex-wrap items-center gap-4 text-sm text-zinc-500">
                              <span className="flex items-center gap-2">
                                <CalendarDays className="h-4 w-4" />
                                {reservation.trip
                                  ? `${reservation.trip.start_date} - ${reservation.trip.end_date}`
                                  : 'Dates unavailable'}
                              </span>
                              <span className="flex items-center gap-2">
                                <Ticket className="h-4 w-4" />
                                {reservation.number_of_tickets} ticket(s)
                              </span>
                              <span className="flex items-center gap-2">
                                <CreditCard className="h-4 w-4" />
                                ${totalAmount.toFixed(2)}
                              </span>
                            </div>
                          </div>

                          <ChevronDown
                            className={`h-5 w-5 shrink-0 text-zinc-500 transition-transform ${
                              isExpanded ? 'rotate-180' : ''
                            }`}
                          />
                        </button>

                        {isExpanded && (
                          <div className="border-t bg-white px-5 py-5">
                            <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_260px]">
                              <div className="grid gap-3">
                                <div className="flex items-center justify-between gap-4 rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-3">
                                  <span className="text-sm font-medium text-zinc-500">
                                    Number of Tickets
                                  </span>
                                  <span className="font-semibold text-zinc-900">
                                    {reservation.number_of_tickets}
                                  </span>
                                </div>
                                <div className="flex items-center justify-between gap-4 rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-3">
                                  <span className="text-sm font-medium text-zinc-500">
                                    Price per Ticket
                                  </span>
                                  <span className="font-semibold text-zinc-900">
                                    ${reservation.trip?.price ?? 0}
                                  </span>
                                </div>
                                <div className="flex items-center justify-between gap-4 rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-3">
                                  <span className="text-sm font-medium text-zinc-500">
                                    Total Amount
                                  </span>
                                  <span className="font-semibold text-zinc-900">
                                    ${totalAmount.toFixed(2)}
                                  </span>
                                </div>
                                <div className="flex items-center justify-between gap-4 rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-3">
                                  <span className="text-sm font-medium text-zinc-500">
                                    Payment Status
                                  </span>
                                  {reservation.latest_payment ? (
                                    <Badge
                                      variant="outline"
                                      className={getPaymentStatusClasses(
                                        reservation.latest_payment.status,
                                      )}
                                    >
                                      {reservation.latest_payment.status.charAt(0).toUpperCase() +
                                        reservation.latest_payment.status.slice(1)}
                                    </Badge>
                                  ) : (
                                    <span className="text-sm text-zinc-500">Not started</span>
                                  )}
                                </div>
                                {reservation.latest_payment?.provider === 'paypal' &&
                                  reservation.latest_payment?.reference && (
                                  <div className="flex items-center justify-between gap-4 rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-3">
                                    <span className="text-sm font-medium text-zinc-500">
                                      Payment Reference
                                    </span>
                                    <span className="font-semibold text-zinc-900">
                                      {reservation.latest_payment.reference}
                                    </span>
                                  </div>
                                )}
                              </div>

                              <div className="space-y-4 rounded-2xl border border-zinc-200 bg-zinc-50 p-4">
                                <div>
                                  <p className="text-sm font-medium text-zinc-500">
                                    Available Actions
                                  </p>
                                  <p className="mt-1 text-sm text-zinc-600">
                                    Manage this reservation and continue payment when needed.
                                  </p>
                                </div>

                                {reservation.canceled_by && (
                                  <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3">
                                    <p className="text-sm text-red-700">
                                      {reservation.canceled_by.actor === 'admin' ||
                                      reservation.canceled_by.actor === 'super_admin'
                                        ? 'Cancelled by ICT Admins'
                                        : 'You cancelled this reservation'}
                                    </p>
                                  </div>
                                )}

                                {reservation.status === 'pending' ? (
                                  <div className="flex flex-col gap-3">
                                    <Button
                                      variant="outline"
                                      onClick={() => handleEdit(reservation.id)}
                                    >
                                      Edit Reservation
                                    </Button>
                                    {reservation.latest_payment?.status !== 'paid' && (
                                      <Button
                                        className="bg-[#18181B] text-white hover:bg-[#27272A] hover:text-yellow-500"
                                        onClick={() => handleOpenPaymentDialog(reservation)}
                                      >
                                        Pay with PayPal
                                      </Button>
                                    )}
                                  </div>
                                ) : (
                                  <div className="rounded-xl border border-zinc-200 bg-white px-4 py-3 text-sm text-zinc-600">
                                    {reservation.status === 'confirmed'
                                      ? 'This reservation has already been confirmed successfully.'
                                      : 'This reservation is no longer editable.'}
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    )
                  })
                ) : (
                  <Card>
                    <CardContent className="flex min-h-[160px] flex-col items-center justify-center gap-3 text-center">
                      <Ticket className="h-8 w-8 text-zinc-300" />
                      <p className="text-lg font-medium text-zinc-700">No reservations found</p>
                      <p className="text-sm text-zinc-500">
                        Your confirmed and pending bookings will appear here.
                      </p>
                    </CardContent>
                  </Card>
                )}
              </div>
            </div>
          )}
        </Card>
      </div>
      <ReservationDetailsModal
        isOpen={selectedReservation !== null}
        onClose={() => setSelectedReservation(null)}
        details={reservationDetails}
      />
      <EditReservationModal
        isOpen={editingReservation !== null}
        onClose={() => setEditingReservation(null)}
        reservation={reservationDetails}
        onSubmit={handleEditSubmit}
      />
      <PaymentDialog
        isOpen={isPaymentDialogOpen}
        onClose={handleClosePaymentDialog}
        reservation={paymentReservation}
        paymentSession={paymentSession}
        isStartingPayment={isStartingPayment}
        onCreateSession={handleCreatePaymentSession}
      />
      <AlertDialog
        open={pendingDeleteAction !== null}
        onOpenChange={(open) => {
          if (!open) {
            closeDeleteDialog()
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{pendingDeleteAction?.title}</AlertDialogTitle>
            <AlertDialogDescription>
              {pendingDeleteAction?.description}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeletingNotifications}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={(event) => {
                event.preventDefault()
                void handleConfirmDeleteNotifications()
              }}
              disabled={isDeletingNotifications}
              className="bg-red-600 text-white hover:bg-red-700"
            >
              {isDeletingNotifications ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Deleting...
                </>
              ) : (
                'Delete'
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <Toaster />
    </div>
  )
}
