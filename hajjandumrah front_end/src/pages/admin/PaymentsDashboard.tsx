import { useMemo, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import axios from 'axios'
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  AlertCircle,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  BadgeDollarSign,
  CheckCircle2,
  CreditCard,
  WalletCards,
  XCircle,
} from 'lucide-react'
import { AdminLayout } from '@/pages/Layout'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'

interface PaymentTransaction {
  payment_id: number
  reservation_id: number
  user_name: string
  trip_name: string
  amount: number
  status: 'paid' | 'pending' | 'failed' | 'cancelled'
  provider: string
  created_at: string | null
}

interface MonthlyRevenuePoint {
  month: string
  revenue: number
}

interface TrendPayload {
  current: number
  previous: number
  percentage: number
  direction: 'up' | 'down' | 'flat'
}

interface PaymentDashboardData {
  total_payments: number
  total_paid: number
  total_pending: number
  total_failed: number
  total_cancelled: number
  total_revenue: number
  status_distribution: Record<string, number>
  monthly_revenue: MonthlyRevenuePoint[]
  monthly_revenue_note: string | null
  monthly_revenue_is_simulated: boolean
  trends: {
    total_revenue: TrendPayload
    total_payments: TrendPayload
    total_paid: TrendPayload
    total_pending: TrendPayload
    total_failed: TrendPayload
  }
  recent_transactions: PaymentTransaction[]
}

interface ApiResponse<T> {
  success: boolean
  message: string
  data: T
}

const currencyFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

const compactNumberFormatter = new Intl.NumberFormat('en-US')

const formatDate = (value: string | null) => {
  if (!value) {
    return 'N/A'
  }

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return 'N/A'
  }

  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date)
}

const getStatusBadgeClassName = (status: PaymentTransaction['status']) => {
  switch (status) {
    case 'paid':
      return 'border-emerald-200 bg-emerald-50 text-emerald-700'
    case 'pending':
      return 'border-amber-200 bg-amber-50 text-amber-700'
    case 'failed':
      return 'border-red-200 bg-red-50 text-red-700'
    case 'cancelled':
      return 'border-stone-300 bg-stone-100 text-stone-700'
    default:
      return 'border-stone-200 bg-stone-50 text-stone-700'
  }
}

const fetchPaymentDashboard = async (): Promise<PaymentDashboardData> => {
  const token = localStorage.getItem('token')

  const response = await axios.get<ApiResponse<PaymentDashboardData>>(
    `${import.meta.env.VITE_API_URL}/api/admin/payments/dashboard`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  )

  return response.data.data
}

function StatCard({
  title,
  value,
  helper,
  icon,
  accentClassName,
  trend,
}: {
  title: string
  value: string
  helper: string
  icon: ReactNode
  accentClassName: string
  trend: TrendPayload
}) {
  const trendColorClassName =
    trend.direction === 'up'
      ? 'text-emerald-600'
      : trend.direction === 'down'
        ? 'text-red-600'
        : 'text-stone-500'

  const TrendIcon =
    trend.direction === 'up'
      ? ArrowUpRight
      : trend.direction === 'down'
        ? ArrowDownRight
        : ArrowRight

  const trendPrefix = trend.direction === 'down' ? '-' : trend.direction === 'up' ? '+' : ''

  return (
    <Card className="border-0 bg-white shadow-sm">
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
        <CardTitle className="text-sm font-medium text-stone-600">{title}</CardTitle>
        <div className={`rounded-full p-2 ${accentClassName}`}>
          {icon}
        </div>
      </CardHeader>
      <CardContent>
        <div className="text-3xl font-semibold text-stone-900">{value}</div>
        <div className={`mt-2 flex items-center gap-1.5 text-xs font-medium ${trendColorClassName}`}>
          <TrendIcon className="h-3.5 w-3.5" />
          <span>
            {trend.direction === 'flat'
              ? 'No change from last month'
              : `${trendPrefix}${trend.percentage}% from last month`}
          </span>
        </div>
        <p className="mt-2 text-xs text-stone-500">{helper}</p>
      </CardContent>
    </Card>
  )
}

export default function PaymentsDashboard() {
  const { data, isLoading, error } = useQuery<PaymentDashboardData, Error>({
    queryKey: ['admin-payment-dashboard'],
    queryFn: fetchPaymentDashboard,
    staleTime: 60_000,
  })

  const statusCards = useMemo(() => {
    if (!data) {
      return []
    }

    return [
      {
        title: 'Total Revenue',
        value: currencyFormatter.format(data.total_revenue),
        helper: 'Calculated from paid payments only',
        icon: <BadgeDollarSign className="h-5 w-5" />,
        accentClassName: 'bg-emerald-50 text-emerald-700',
        trend: data.trends.total_revenue,
      },
      {
        title: 'Total Payments',
        value: compactNumberFormatter.format(data.total_payments),
        helper: 'All payment attempts in the system',
        icon: <WalletCards className="h-5 w-5" />,
        accentClassName: 'bg-sky-50 text-sky-700',
        trend: data.trends.total_payments,
      },
      {
        title: 'Paid',
        value: compactNumberFormatter.format(data.total_paid),
        helper: 'Successfully completed transactions',
        icon: <CheckCircle2 className="h-5 w-5" />,
        accentClassName: 'bg-emerald-50 text-emerald-700',
        trend: data.trends.total_paid,
      },
      {
        title: 'Pending',
        value: compactNumberFormatter.format(data.total_pending),
        helper: 'Transactions still awaiting completion',
        icon: <CreditCard className="h-5 w-5" />,
        accentClassName: 'bg-amber-50 text-amber-700',
        trend: data.trends.total_pending,
      },
      {
        title: 'Failed',
        value: compactNumberFormatter.format(data.total_failed),
        helper: 'Transactions that did not complete',
        icon: <XCircle className="h-5 w-5" />,
        accentClassName: 'bg-red-50 text-red-700',
        trend: data.trends.total_failed,
      },
    ]
  }, [data])

  const hasMonthlyRevenueData = data?.monthly_revenue.some((month) => month.revenue > 0) ?? false

  if (isLoading) {
    return (
      <AdminLayout>
        <div className="space-y-6">
          <div className="space-y-2">
            <Skeleton className="h-10 w-64" />
            <Skeleton className="h-4 w-80" />
          </div>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
            {[0, 1, 2, 3, 4].map((card) => (
              <Card key={card} className="border-0 bg-white shadow-sm">
                <CardHeader className="space-y-3 pb-3">
                  <div className="flex items-center justify-between">
                    <Skeleton className="h-4 w-24" />
                    <Skeleton className="h-10 w-10 rounded-full" />
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  <Skeleton className="h-9 w-28" />
                  <Skeleton className="h-4 w-36" />
                  <Skeleton className="h-3 w-40" />
                </CardContent>
              </Card>
            ))}
          </div>
          <div className="grid gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(320px,0.9fr)]">
            <Card className="border-0 bg-white shadow-sm">
              <CardHeader className="space-y-3">
                <Skeleton className="h-6 w-40" />
                <Skeleton className="h-4 w-72" />
              </CardHeader>
              <CardContent className="h-[320px]">
                <Skeleton className="h-full w-full rounded-[1.25rem]" />
              </CardContent>
            </Card>
            <Card className="border-0 bg-white shadow-sm">
              <CardHeader>
                <Skeleton className="h-6 w-44" />
              </CardHeader>
              <CardContent className="space-y-5">
                {[0, 1, 2, 3].map((item) => (
                  <div key={item} className="space-y-2">
                    <div className="flex items-center justify-between">
                      <Skeleton className="h-4 w-16" />
                      <Skeleton className="h-4 w-14" />
                    </div>
                    <Skeleton className="h-2.5 w-full rounded-full" />
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
          <Card className="border-0 bg-white shadow-sm">
            <CardHeader>
              <Skeleton className="h-6 w-48" />
            </CardHeader>
            <CardContent className="space-y-4">
              {[0, 1, 2, 3].map((row) => (
                <div key={row} className="grid gap-3 md:grid-cols-8">
                  {[0, 1, 2, 3, 4, 5, 6, 7].map((cell) => (
                    <Skeleton key={cell} className="h-5 w-full" />
                  ))}
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </AdminLayout>
    )
  }

  if (error || !data) {
    return (
      <AdminLayout>
        <div className="flex min-h-[60vh] items-center justify-center">
          <Card className="max-w-xl border-0 bg-white shadow-sm">
            <CardContent className="flex flex-col items-center gap-4 p-8 text-center">
              <div className="rounded-full bg-red-50 p-3 text-red-600">
                <AlertCircle className="h-6 w-6" />
              </div>
              <div>
                <h2 className="text-2xl font-semibold text-stone-900">Unable to load payment dashboard</h2>
                <p className="mt-2 text-sm leading-6 text-stone-600">
                  {error?.message || 'An unexpected error occurred while loading payment analytics.'}
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </AdminLayout>
    )
  }

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div className="flex flex-col gap-2">
          <h1 className="text-3xl font-bold tracking-tight text-stone-900">Payment Dashboard</h1>
          <p className="text-sm text-stone-600">
            Monitor transaction health, recent payment activity, and paid revenue in one place.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
          {statusCards.map((card) => (
            <StatCard
              key={card.title}
              title={card.title}
              value={card.value}
              helper={card.helper}
              icon={card.icon}
              accentClassName={card.accentClassName}
              trend={card.trend}
            />
          ))}
        </div>

        <div className="grid gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(320px,0.9fr)]">
          <Card className="border-0 bg-white shadow-sm">
            <CardHeader className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <CardTitle className="text-xl text-stone-900">Monthly Revenue</CardTitle>
                {data.monthly_revenue_is_simulated && (
                  <Badge className="border-amber-200 bg-amber-50 text-amber-700">
                    Presentation distribution
                  </Badge>
                )}
              </div>
              {data.monthly_revenue_note && (
                <p className="text-sm text-stone-500">{data.monthly_revenue_note}</p>
              )}
            </CardHeader>
            <CardContent className="h-[320px]">
              {hasMonthlyRevenueData ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.monthly_revenue} margin={{ top: 8, right: 10, left: 6, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" vertical={false} />
                    <XAxis dataKey="month" stroke="#78716c" fontSize={12} tickLine={false} axisLine={false} />
                    <YAxis
                      stroke="#78716c"
                      fontSize={12}
                      tickLine={false}
                      axisLine={false}
                      tickFormatter={(value) => `$${compactNumberFormatter.format(value)}`}
                    />
                    <Tooltip
                      formatter={(value: number) => currencyFormatter.format(value)}
                      labelStyle={{ color: '#1c1917', fontWeight: 600 }}
                      contentStyle={{
                        borderRadius: '14px',
                        borderColor: '#e7e5e4',
                        boxShadow: '0 12px 35px rgba(15, 23, 42, 0.08)',
                      }}
                    />
                    <Bar dataKey="revenue" fill="#ca8a04" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex h-full items-center justify-center rounded-2xl border border-dashed border-stone-300 bg-stone-50 text-center">
                  <div>
                    <div className="text-lg font-semibold text-stone-900">No sufficient data yet</div>
                    <p className="mt-2 text-sm text-stone-500">
                      Monthly revenue will become available once enough paid transactions are recorded.
                    </p>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="border-0 bg-white shadow-sm">
            <CardHeader>
              <CardTitle className="text-xl text-stone-900">Status Distribution</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
                {[
                  { key: 'paid', label: 'Paid', color: 'bg-emerald-500', textColor: 'text-emerald-700' },
                  { key: 'pending', label: 'Pending', color: 'bg-amber-500', textColor: 'text-amber-700' },
                  { key: 'failed', label: 'Failed', color: 'bg-red-500', textColor: 'text-red-700' },
                  { key: 'cancelled', label: 'Cancelled', color: 'bg-stone-500', textColor: 'text-stone-700' },
                ].map((item) => {
                  const count = data.status_distribution[item.key] ?? 0
                  const percentage = data.total_payments > 0
                    ? Math.round((count / data.total_payments) * 100)
                    : 0

                  return (
                    <div key={item.key} className="space-y-2">
                      <div className="flex items-center justify-between text-sm">
                        <span className={`font-medium ${item.textColor}`}>{item.label}</span>
                        <span className={`${item.textColor} opacity-80`}>
                          {count} ({percentage}%)
                        </span>
                      </div>
                    <div className="h-2.5 overflow-hidden rounded-full bg-stone-200">
                      <div
                        className={`${item.color} h-full rounded-full transition-all duration-300`}
                        style={{ width: `${percentage}%` }}
                      />
                    </div>
                  </div>
                )
              })}
            </CardContent>
          </Card>
        </div>

        <Card className="border-0 bg-white shadow-sm">
          <CardHeader>
            <CardTitle className="text-xl text-stone-900">Recent Transactions</CardTitle>
          </CardHeader>
          <CardContent>
            {data.recent_transactions.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-stone-300 bg-stone-50 px-6 py-12 text-center">
                <div className="text-lg font-semibold text-stone-900">No transactions yet</div>
                <p className="mt-2 text-sm text-stone-600">
                  Payment activity will appear here as soon as the first transactions are created.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-stone-200">
                  <thead>
                    <tr className="text-left text-xs uppercase tracking-[0.16em] text-stone-500">
                      <th className="px-4 py-3 font-semibold">Payment</th>
                      <th className="px-4 py-3 font-semibold">Reservation</th>
                      <th className="px-4 py-3 font-semibold">Traveler</th>
                      <th className="px-4 py-3 font-semibold">Package</th>
                      <th className="px-4 py-3 font-semibold">Amount</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 font-semibold">Provider</th>
                      <th className="px-4 py-3 font-semibold">Created</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {data.recent_transactions.map((transaction) => (
                      <tr key={transaction.payment_id} className="align-top transition-colors hover:bg-stone-50/80">
                        <td className="px-4 py-4 text-sm font-medium text-stone-900">
                          #{transaction.payment_id}
                        </td>
                        <td className="px-4 py-4 text-sm text-stone-600">
                          #{transaction.reservation_id}
                        </td>
                        <td className="px-4 py-4 text-sm text-stone-700">
                          {transaction.user_name}
                        </td>
                        <td className="px-4 py-4 text-sm text-stone-700">
                          {transaction.trip_name}
                        </td>
                        <td className="px-4 py-4 text-sm font-medium text-stone-900">
                          {currencyFormatter.format(transaction.amount)}
                        </td>
                        <td className="px-4 py-4">
                          <Badge className={getStatusBadgeClassName(transaction.status)}>
                            {transaction.status.charAt(0).toUpperCase() + transaction.status.slice(1)}
                          </Badge>
                        </td>
                        <td className="px-4 py-4 text-sm uppercase tracking-[0.14em] text-stone-500">
                          {transaction.provider === 'paypal' ? 'PayPal' : transaction.provider}
                        </td>
                        <td className="px-4 py-4 text-sm text-stone-500">
                          {formatDate(transaction.created_at)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </AdminLayout>
  )
}
