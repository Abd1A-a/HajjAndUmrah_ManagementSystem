'use client'

import { useState, useEffect, type CSSProperties, type SyntheticEvent } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowRight, CalendarDays, Check, ChevronDown, Loader2, MapPin, Search, SlidersHorizontal, Sparkles, Star, X } from 'lucide-react'
import { AnimatePresence, motion } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { useToast } from "@/hooks/use-toast"
import { Toaster } from "@/components/ui/toaster"
import { ToastAction } from '@/components/ui/toast'
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
  type CarouselApi,
} from '@/components/ui/carousel'
import ReviewSection from '@/components/reviews/ReviewSection'
import { format } from 'date-fns'

// Types
type HotelLevel = 'basic' | 'economy' | 'standard' | 'comfort' | 'premium'
type PlannerPreference = 'cheap' | 'comfort' | 'best_value'
type TripSortOption = 'newest' | 'price_asc' | 'price_desc' | 'duration' | 'best_match'
type FilterHotelLevel = HotelLevel | ''

interface Plan {
  id: number
  name: string
  price: number
  average_rating?: number | null
  reviews_count?: number
  description: string | null
  start_date: string
  end_date: string
  match_score?: number | null
  short_reason?: string | null
  explanation?: string | null
  recommendation_explanation?: string[] | null
  recommended_hotel_level?: string | null
  recommended_duration_days?: number | null
  selected_preference?: PlannerPreference | null
  selected_city_preference?: string | null
  visited_cities?: string[] | null
  duration_days?: number | null
  hotel_level?: HotelLevel | null
  quality_badge?: string | null
  route_summary?: string | null
  featured_hotel_name?: string | null
  featured_city_name?: string | null
  image: { id: number; path: string } | null
  hotels: {
    id: number
    name: string
    image?: string | null
    city_id: number
    city_name: string
    number_of_nights: number
    description: string
  }[]
}

interface ApiResponse {
  success: boolean
  message: string
  data: Plan[]
}

interface TripFilters {
  search: string
  city: string
  minPrice: string
  maxPrice: string
  days: string
  hotelLevel: FilterHotelLevel
  dateFrom: string
  dateTo: string
  sort: TripSortOption | ''
}

interface ReservationCreationResponse {
  success: boolean
  message: string
  data: {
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
  }
}

interface CrowdAdvisorResponse {
  success: boolean
  message: string
  data: CrowdAdvisorData
}

interface CrowdAdvisorData {
  trip_id: number
  crowd_level: 'Low' | 'Moderate' | 'High'
  crowd_score: number
  summary: string
  best_time_slots: string[]
  busiest_periods: string[]
  advisory_points: string[]
  mecca_stay_nights: number
}

async function fetchPlans(): Promise<Plan[]> {
  const response = await fetch(`${import.meta.env.VITE_API_URL}/api/trips`)
  const data: ApiResponse = await response.json()
  if (!data.success) {
    throw new Error(data.message)
  }
  return data.data
}

const DEFAULT_TRIP_FILTERS: TripFilters = {
  search: '',
  city: '',
  minPrice: '',
  maxPrice: '',
  days: '',
  hotelLevel: '',
  dateFrom: '',
  dateTo: '',
  sort: '',
}

const TRIP_SORT_LABELS: Record<Exclude<TripSortOption, 'best_match'>, string> = {
  newest: 'Newest first',
  price_asc: 'Price: low to high',
  price_desc: 'Price: high to low',
  duration: 'Shortest duration',
}

const FILTER_DEBOUNCE_MS = 320
const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/

const formatCurrency = (amount: number) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(amount)

const formatCompactRating = (averageRating?: number | null, reviewsCount?: number) => {
  if (!reviewsCount || !averageRating) {
    return 'New'
  }

  return `${averageRating.toFixed(1)} (${reviewsCount} review${reviewsCount === 1 ? '' : 's'})`
}

const getHotelLevelLabel = (hotelLevel?: string | null) => {
  if (!hotelLevel) {
    return 'Standard'
  }

  return hotelLevel === 'basic'
    ? 'Economy'
    : hotelLevel.charAt(0).toUpperCase() + hotelLevel.slice(1)
}

const buildTripQueryString = (filters: TripFilters) => {
  const searchParams = new URLSearchParams()

  if (filters.search.trim()) searchParams.set('search', filters.search.trim())
  if (filters.city) searchParams.set('city', filters.city)
  if (filters.minPrice) searchParams.set('min_price', filters.minPrice)
  if (filters.maxPrice) searchParams.set('max_price', filters.maxPrice)
  if (filters.days) searchParams.set('days', filters.days)
  if (filters.hotelLevel) searchParams.set('hotel_level', filters.hotelLevel)
  if (filters.dateFrom) searchParams.set('date_from', filters.dateFrom)
  if (filters.dateTo) searchParams.set('date_to', filters.dateTo)
  if (filters.sort) searchParams.set('sort', filters.sort)

  return searchParams.toString()
}

const sanitizeDateInput = (value: string) =>
  value
    .replace(/[^\d-]/g, '')
    .slice(0, 10)

async function fetchFilteredPlans(filters: TripFilters): Promise<Plan[]> {
  const queryString = buildTripQueryString(filters)
  const endpoint = queryString
    ? `${import.meta.env.VITE_API_URL}/api/trips?${queryString}`
    : `${import.meta.env.VITE_API_URL}/api/trips`

  const response = await fetch(endpoint)
  const data: ApiResponse = await response.json()

  if (!data.success) {
    throw new Error(data.message)
  }

  return data.data
}

const clampText = (lines: number): CSSProperties => ({
  display: '-webkit-box',
  WebkitLineClamp: lines,
  WebkitBoxOrient: 'vertical',
  overflow: 'hidden',
})

const FALLBACK_PACKAGE_IMAGE =
  "data:image/svg+xml;charset=UTF-8," +
  encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" width="800" height="520" viewBox="0 0 800 520">
      <defs>
        <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#f7f1df"/>
          <stop offset="50%" stop-color="#efe1b7"/>
          <stop offset="100%" stop-color="#d9bf7a"/>
        </linearGradient>
      </defs>
      <rect width="800" height="520" fill="url(#bg)"/>
      <circle cx="640" cy="90" r="42" fill="rgba(255,255,255,0.35)"/>
      <path d="M135 375c40-120 140-230 265-230s225 110 265 230" fill="none" stroke="rgba(122,92,30,0.25)" stroke-width="28" stroke-linecap="round"/>
      <path d="M230 332h340" stroke="rgba(122,92,30,0.32)" stroke-width="22" stroke-linecap="round"/>
      <path d="M305 332v-92m95 92v-132m95 132v-92" stroke="rgba(122,92,30,0.32)" stroke-width="18" stroke-linecap="round"/>
      <text x="50%" y="84%" dominant-baseline="middle" text-anchor="middle" fill="#7a5c1e" font-family="Arial, sans-serif" font-size="34" font-weight="700">
        Umrah Package Preview
      </text>
    </svg>
  `)

export default function Packages() {
  const [selectedPlan, setSelectedPlan] = useState<Plan | null>(null)
  const [isFlipped, setIsFlipped] = useState(false)
  const [tickets, setTickets] = useState(1)
  const [isLoading, setIsLoading] = useState(false)
  const [plannerLoading, setPlannerLoading] = useState(false)
  const { toast } = useToast()
  const [browseFilters, setBrowseFilters] = useState<TripFilters>(DEFAULT_TRIP_FILTERS)
  const [appliedBrowseFilters, setAppliedBrowseFilters] = useState<TripFilters>(DEFAULT_TRIP_FILTERS)
  const [browseFilterError, setBrowseFilterError] = useState<string | null>(null)
  const [plannerBudget, setPlannerBudget] = useState('')
  const [plannerDays, setPlannerDays] = useState('')
  const [plannerHotelLevel, setPlannerHotelLevel] = useState<HotelLevel>('comfort')
  const [plannerPreference, setPlannerPreference] = useState<PlannerPreference>('best_value')
  const [plannerCityPreference, setPlannerCityPreference] = useState('')
  const [plannerResults, setPlannerResults] = useState<Plan[] | null>(null)
  const [plannerMode, setPlannerMode] = useState(false)
  const [isPlannerOpen, setIsPlannerOpen] = useState(false)
  const [isBrowseFiltersOpen, setIsBrowseFiltersOpen] = useState(false)
  const [resultsCarouselApi, setResultsCarouselApi] = useState<CarouselApi>()
  const [crowdAdvisor, setCrowdAdvisor] = useState<CrowdAdvisorData | null>(null)
  const [crowdAdvisorLoading, setCrowdAdvisorLoading] = useState(false)
  const [crowdAdvisorError, setCrowdAdvisorError] = useState<string | null>(null)
  const queryClient = useQueryClient()
  const navigate = useNavigate()

  const getFeaturedHotel = (plan: Plan) => plan.hotels?.[0] ?? null

  const getPlanPreviewImage = (plan: Plan) =>
    getFeaturedHotel(plan)?.image || plan.image?.path || FALLBACK_PACKAGE_IMAGE

  const getShortReason = (plan: Plan) =>
    plan.short_reason ?? plan.recommendation_explanation?.[0] ?? plan.explanation ?? 'Selected as a strong match for your planner preferences.'

  const getRouteSummary = (plan: Plan) =>
    plan.route_summary
    || plan.visited_cities?.join(' / ')
    || Array.from(new Set(plan.hotels.map((hotel) => hotel.city_name).filter(Boolean))).join(' / ')
    || 'Umrah itinerary'

  const getPlanDuration = (plan: Plan) => {
    if (typeof plan.duration_days === 'number' && plan.duration_days > 0) {
      return plan.duration_days
    }

    if (typeof plan.recommended_duration_days === 'number' && plan.recommended_duration_days > 0) {
      return plan.recommended_duration_days
    }

    const startDate = new Date(`${plan.start_date}T00:00:00`)
    const endDate = new Date(`${plan.end_date}T00:00:00`)
    const difference = Math.round((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24))

    return Math.max(1, difference)
  }

  const formatDisplayDate = (dateValue: string) =>
    format(new Date(`${dateValue}T00:00:00`), 'PPP')

  const handleImageFallback = (event: SyntheticEvent<HTMLImageElement>) => {
    const image = event.currentTarget

    if (image.src !== FALLBACK_PACKAGE_IMAGE) {
      image.src = FALLBACK_PACKAGE_IMAGE
    }
  }

  const plannerFieldClassName =
    'h-12 w-full rounded-xl border border-stone-300 bg-white px-4 text-sm text-stone-700 shadow-sm transition focus:border-yellow-700 focus:outline-none focus:ring-2 focus:ring-yellow-700/15'
  const filterFieldClassName =
    'h-12 w-full rounded-2xl border border-stone-200 bg-stone-50/90 px-4 text-sm font-medium text-stone-700 shadow-[inset_0_1px_0_rgba(255,255,255,0.65)] transition placeholder:text-stone-400 focus:border-yellow-700 focus:bg-white focus:outline-none focus:ring-2 focus:ring-yellow-700/15'

  const {
    data: plans,
    error,
    isLoading: plansLoading,
    isFetching: plansFetching,
  } = useQuery<Plan[], Error>({
    queryKey: ['plans', appliedBrowseFilters],
    queryFn: () => fetchFilteredPlans(appliedBrowseFilters),
    placeholderData: (previousData) => previousData,
  })

  const { data: allPlans } = useQuery<Plan[], Error>({
    queryKey: ['plans', 'catalog'],
    queryFn: fetchPlans,
    staleTime: 5 * 60 * 1000,
  })

  const availableCities = Array.from(
    new Set(
      (allPlans ?? plans ?? [])
        .flatMap((plan) => plan.hotels.map((hotel) => hotel.city_name))
        .filter(Boolean)
    )
  ).sort()

  const displayedPlans = plannerMode
    ? plannerResults || []
    : plans || []
  const showCatalogSkeleton = !plannerMode && plansLoading && !plans
  const showRefreshingState = !plannerMode && plansFetching

  const handlePlannerSubmit = async () => {
    const budget = Number(plannerBudget)
    const days = Number(plannerDays)

    if (!budget || !days) {
      toast({
        title: "Missing planner inputs",
        description: "Please enter both your budget and number of days.",
        variant: "destructive",
      })
      return
    }

    setPlannerLoading(true)
    try {
      const searchParams = new URLSearchParams({
        budget: plannerBudget,
        days: plannerDays,
        hotel_level: plannerHotelLevel,
        preference: plannerPreference,
      })

      if (plannerCityPreference) {
        searchParams.set('city_preference', plannerCityPreference)
      }

      const response = await fetch(
        `${import.meta.env.VITE_API_URL}/api/trips/planner?${searchParams.toString()}`
      )

      const data: ApiResponse = await response.json()

      if (!data.success) {
        throw new Error(data.message || 'Failed to fetch recommended trips.')
      }

      setPlannerResults(data.data)
      setPlannerMode(true)

      toast({
        title: "Planner ready",
        description:
          data.data.length > 0
            ? "Recommended packages were found based on your preferences."
            : "No exact recommendations were found. Try adjusting your preferences.",
      })
    } catch (error) {
      toast({
        title: "Planner failed",
        description: error instanceof Error ? error.message : "Unable to fetch recommendations right now.",
        variant: "destructive",
      })
    } finally {
      setPlannerLoading(false)
    }
  }

  const handlePlannerReset = () => {
    setPlannerBudget('')
    setPlannerDays('')
    setPlannerHotelLevel('comfort')
    setPlannerPreference('best_value')
    setPlannerCityPreference('')
    setPlannerResults(null)
    setPlannerMode(false)
  }

  const handleBrowseFilterChange = <Key extends keyof TripFilters>(
    key: Key,
    value: TripFilters[Key]
  ) => {
    setPlannerMode(false)
    setPlannerResults(null)

    setBrowseFilters((previousFilters) => ({
      ...previousFilters,
      [key]: value,
    }))
  }

  const handleResetBrowseFilters = () => {
    setBrowseFilters(DEFAULT_TRIP_FILTERS)
    setAppliedBrowseFilters(DEFAULT_TRIP_FILTERS)
    setBrowseFilterError(null)
    setPlannerMode(false)
    setPlannerResults(null)
  }

  const handleDateFilterChange = (key: 'dateFrom' | 'dateTo', value: string) => {
    handleBrowseFilterChange(key, sanitizeDateInput(value))
  }

  const validateBrowseFilters = (filters: TripFilters) => {
    const minPrice = filters.minPrice ? Number(filters.minPrice) : null
    const maxPrice = filters.maxPrice ? Number(filters.maxPrice) : null

    if (
      minPrice !== null
      && maxPrice !== null
      && Number.isFinite(minPrice)
      && Number.isFinite(maxPrice)
      && minPrice > maxPrice
      ) {
      return 'Minimum price cannot be greater than maximum price.'
    }

    if (filters.dateFrom && !ISO_DATE_PATTERN.test(filters.dateFrom)) {
      return 'Use yyyy-mm-dd for the departure date.'
    }

    if (filters.dateTo && !ISO_DATE_PATTERN.test(filters.dateTo)) {
      return 'Use yyyy-mm-dd for the return date.'
    }

    if (filters.dateFrom && filters.dateTo && filters.dateFrom > filters.dateTo) {
      return 'The date range is invalid. Please choose a return date after the departure date.'
    }

    return null
  }

  const clearBrowseFilter = (filterKey: 'search' | 'city' | 'price' | 'days' | 'hotel' | 'dateFrom' | 'dateTo' | 'sort') => {
    setPlannerMode(false)
    setPlannerResults(null)

    setBrowseFilters((previousFilters) => {
      switch (filterKey) {
        case 'search':
          return { ...previousFilters, search: '' }
        case 'city':
          return { ...previousFilters, city: '' }
        case 'price':
          return { ...previousFilters, minPrice: '', maxPrice: '' }
        case 'days':
          return { ...previousFilters, days: '' }
        case 'hotel':
          return { ...previousFilters, hotelLevel: '' }
        case 'dateFrom':
          return { ...previousFilters, dateFrom: '' }
        case 'dateTo':
          return { ...previousFilters, dateTo: '' }
        case 'sort':
          return { ...previousFilters, sort: '' }
        default:
          return previousFilters
      }
    })
  }

  const activeBrowseFilterChips = [
    appliedBrowseFilters.search ? { key: 'search', label: `Search: ${appliedBrowseFilters.search}` } : null,
    appliedBrowseFilters.city ? { key: 'city', label: `City: ${appliedBrowseFilters.city}` } : null,
    appliedBrowseFilters.minPrice || appliedBrowseFilters.maxPrice
      ? { key: 'price', label: `Budget: ${appliedBrowseFilters.minPrice || '0'} - ${appliedBrowseFilters.maxPrice || 'Any'} USD` }
      : null,
    appliedBrowseFilters.days ? { key: 'days', label: `${appliedBrowseFilters.days} day package` } : null,
    appliedBrowseFilters.hotelLevel ? { key: 'hotel', label: `${getHotelLevelLabel(appliedBrowseFilters.hotelLevel)} stay` } : null,
    appliedBrowseFilters.dateFrom
      ? { key: 'dateFrom', label: `From ${format(new Date(`${appliedBrowseFilters.dateFrom}T00:00:00`), 'MMM d, yyyy')}` }
      : null,
    appliedBrowseFilters.dateTo
      ? { key: 'dateTo', label: `To ${format(new Date(`${appliedBrowseFilters.dateTo}T00:00:00`), 'MMM d, yyyy')}` }
      : null,
    appliedBrowseFilters.sort
      ? { key: 'sort', label: TRIP_SORT_LABELS[appliedBrowseFilters.sort as Exclude<TripSortOption, 'best_match'>] }
      : null,
  ].filter((chip): chip is { key: 'search' | 'city' | 'price' | 'days' | 'hotel' | 'dateFrom' | 'dateTo' | 'sort'; label: string } => Boolean(chip))

  const hasActiveBrowseFilters = activeBrowseFilterChips.length > 0

  useEffect(() => {
    if (plannerMode) {
      return
    }

    const filterError = validateBrowseFilters(browseFilters)
    setBrowseFilterError(filterError)

    if (filterError) {
      return
    }

    const timeoutId = window.setTimeout(() => {
      setAppliedBrowseFilters({ ...browseFilters })
    }, FILTER_DEBOUNCE_MS)

    return () => window.clearTimeout(timeoutId)
  }, [browseFilters, plannerMode])

  useEffect(() => {
    if (!resultsCarouselApi || displayedPlans.length === 0) {
      return
    }

    const animationFrame = window.requestAnimationFrame(() => {
      resultsCarouselApi.reInit()
      resultsCarouselApi.scrollTo(0, true)
    })

    return () => window.cancelAnimationFrame(animationFrame)
  }, [resultsCarouselApi, displayedPlans, plannerMode])

  useEffect(() => {
    if (!selectedPlan) {
      setCrowdAdvisor(null)
      setCrowdAdvisorError(null)
      setCrowdAdvisorLoading(false)
      return
    }

    let isActive = true

    const fetchCrowdAdvisor = async () => {
      setCrowdAdvisorLoading(true)
      setCrowdAdvisorError(null)

      try {
        const response = await fetch(
          `${import.meta.env.VITE_API_URL}/api/trips/${selectedPlan.id}/crowd-advisor`
        )

        const data: CrowdAdvisorResponse = await response.json()

        if (!response.ok || !data.success) {
          throw new Error(data.message || 'Failed to load crowd advisory.')
        }

        if (!isActive) {
          return
        }

        setCrowdAdvisor(data.data)
      } catch (error) {
        if (!isActive) {
          return
        }

        setCrowdAdvisor(null)
        setCrowdAdvisorError(
          error instanceof Error
            ? error.message
            : 'Unable to load crowd advisory right now.'
        )
      } finally {
        if (isActive) {
          setCrowdAdvisorLoading(false)
        }
      }
    }

    fetchCrowdAdvisor()

    return () => {
      isActive = false
    }
  }, [selectedPlan])

  const handleViewDetails = (plan: Plan) => {
    const token = localStorage.getItem('token')
    if (!token) {
      toast({
        title: "Authentication Required",
        description: "Please log in to view trip details and make reservations.",
        variant: "destructive",
      })
      window.location.href = '/auth/login'
      return
    }
    setSelectedPlan(plan)
    setIsFlipped(false)
    setTickets(1)
    setCrowdAdvisor(null)
    setCrowdAdvisorError(null)
  }

  const handleCloseModal = () => {
    setSelectedPlan(null)
    setIsFlipped(false)
    setTickets(1)
    setCrowdAdvisor(null)
    setCrowdAdvisorError(null)
    setCrowdAdvisorLoading(false)
  }

  const handleConfirm = async () => {
    const token = localStorage.getItem('token')
    if (!token || !selectedPlan) return

    setIsLoading(true)
    try {
      const formData = new FormData()
      formData.append('trip_id', selectedPlan.id.toString())
      formData.append('number_of_tickets', tickets.toString())

      const response = await fetch(`${import.meta.env.VITE_API_URL}/api/reservations`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        },
        body: formData
      })

      const data: ReservationCreationResponse = await response.json()

      if (data.success) {
        const createdReservationId = data.data?.id
        await queryClient.invalidateQueries({ queryKey: ['reservations'] })
        await queryClient.invalidateQueries({ queryKey: ['notifications'] })
        await queryClient.refetchQueries({ queryKey: ['notifications'], type: 'active' })
        toast({
          title: "Reservation Successful",
          description: data.message || "Your reservation has been created. You can complete payment from My Reservations.",
          variant: "default",
          onClick: createdReservationId
            ? () => navigate(`/profile?reservation_id=${createdReservationId}`)
            : undefined,
          className: createdReservationId
            ? 'cursor-pointer border-yellow-200 hover:border-yellow-300 hover:bg-yellow-50/70'
            : undefined,
          action: createdReservationId ? (
            <ToastAction
              altText="View reservation"
              onClick={() => navigate(`/profile?reservation_id=${createdReservationId}`)}
            >
              View Reservation
            </ToastAction>
          ) : undefined,
        })
        handleCloseModal()
      } else {
        throw new Error(data.message || "Failed to create reservation. Please try again.")
      }
    } catch (error) {
      toast({
        title: "Reservation Failed",
        description: error instanceof Error ? error.message : "Unable to process your reservation. Please try again later.",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  if (error) {
    toast({
      title: "Error",
      description: `Failed to load packages: ${(error as Error).message}`,
      variant: "destructive",
    })
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="bg-red-50 text-red-700 p-4 rounded-md">
          An error occurred. Please try again later or contact support.
        </div>
      </div>
    )
  }

  if (plansLoading) {
    return (
      <div className="min-h-[400px] flex flex-col items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary mb-4" />
        <p className="text-sm text-muted-foreground">Loading our packages...</p>
      </div>
    )
  }

  return (
    <div className="relative w-full overflow-hidden bg-background py-12">
      <div className="container mx-auto px-4 md:px-[5%]">
        <div className="mb-10 overflow-hidden rounded-[28px] border border-yellow-600/20 bg-white shadow-[0_18px_55px_-34px_rgba(15,23,42,0.22)]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 bg-[linear-gradient(135deg,#fffdf8,_#f6efdf)] px-5 py-4 sm:px-6">
            <button
              type="button"
              onClick={() => setIsPlannerOpen((currentValue) => !currentValue)}
              className="inline-flex items-center gap-3 rounded-full border border-yellow-200 bg-white/90 px-4 py-2 text-sm font-semibold text-stone-800 shadow-sm transition hover:border-yellow-300 hover:bg-yellow-50 focus:outline-none focus:ring-2 focus:ring-yellow-700/20"
            >
              <Sparkles className="h-4 w-4 text-yellow-800" />
              <span>Smart Umrah Planner</span>
              <ChevronDown className={`h-4 w-4 text-stone-500 transition-transform duration-200 ${isPlannerOpen ? 'rotate-180' : ''}`} />
            </button>

            {plannerMode && (
              <div className="inline-flex items-center rounded-full border border-yellow-200 bg-yellow-50 px-3.5 py-2 text-sm font-medium text-yellow-900 shadow-sm">
                Recommendations active
              </div>
            )}
          </div>

          <AnimatePresence initial={false}>
            {isPlannerOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.24, ease: 'easeOut' }}
              className="overflow-hidden"
            >
            <div className="p-5 sm:p-6">
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
                <div className="space-y-2">
                  <label className="mb-2 block text-sm font-medium text-gray-700">
                    Budget per person
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={plannerBudget}
                    onChange={(e) => setPlannerBudget(e.target.value)}
                    className={plannerFieldClassName}
                    placeholder="e.g. 1200"
                  />
                </div>

                <div className="space-y-2">
                  <label className="mb-2 block text-sm font-medium text-gray-700">
                    Number of days
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="60"
                    value={plannerDays}
                    onChange={(e) => setPlannerDays(e.target.value)}
                    className={plannerFieldClassName}
                    placeholder="e.g. 7"
                  />
                </div>

                <div className="space-y-2">
                  <label className="mb-2 block text-sm font-medium text-gray-700">
                    Hotel level
                  </label>
                  <select
                    value={plannerHotelLevel}
                    onChange={(e) => setPlannerHotelLevel(e.target.value as HotelLevel)}
                    className={plannerFieldClassName}
                  >
                    <option value="economy">Economy</option>
                    <option value="standard">Standard</option>
                    <option value="comfort">Comfort</option>
                    <option value="premium">Premium</option>
                  </select>
                </div>

                <div className="space-y-2">
                  <label className="mb-2 block text-sm font-medium text-gray-700">
                    Travel preference
                  </label>
                  <select
                    value={plannerPreference}
                    onChange={(e) => setPlannerPreference(e.target.value as PlannerPreference)}
                    className={plannerFieldClassName}
                  >
                    <option value="cheap">Cheap</option>
                    <option value="comfort">Comfort</option>
                    <option value="best_value">Best Value</option>
                  </select>
                </div>

                <div className="space-y-2">
                  <label className="mb-2 block text-sm font-medium text-gray-700">
                    Preferred city
                  </label>
                  <select
                    value={plannerCityPreference}
                    onChange={(e) => setPlannerCityPreference(e.target.value)}
                    className={plannerFieldClassName}
                  >
                    <option value="">Any city</option>
                    {availableCities.map((city) => (
                      <option key={city} value={city}>
                        {city}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-2 xl:col-span-5">
                  <div className="grid grid-cols-2 gap-3 rounded-2xl border border-stone-200 bg-stone-50/70 p-4 sm:ml-auto sm:max-w-[360px]">
                    <Button
                      className="w-full bg-yellow-600 text-white hover:bg-yellow-700"
                      onClick={handlePlannerSubmit}
                      disabled={plannerLoading}
                    >
                      {plannerLoading ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          Planning...
                        </>
                      ) : (
                        'Find My Package'
                      )}
                    </Button>

                    <Button
                      variant="outline"
                      className="w-full border-stone-300 bg-white hover:bg-stone-100"
                      onClick={handlePlannerReset}
                    >
                      Reset
                    </Button>
                  </div>
                </div>
              </div>
            </div>
            </motion.div>
          )}
          </AnimatePresence>
        </div>

        <div className="mb-10 overflow-hidden rounded-[28px] border border-stone-200 bg-white shadow-[0_18px_55px_-34px_rgba(15,23,42,0.28)]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 bg-[linear-gradient(135deg,#fffdf8,_#f6efdf)] px-5 py-4 sm:px-6">
            <button
              type="button"
              onClick={() => setIsBrowseFiltersOpen((currentValue) => !currentValue)}
              className="inline-flex items-center gap-3 rounded-full border border-yellow-200 bg-white/90 px-4 py-2 text-sm font-semibold text-stone-800 shadow-sm transition hover:border-yellow-300 hover:bg-yellow-50 focus:outline-none focus:ring-2 focus:ring-yellow-700/20"
            >
              <SlidersHorizontal className="h-4 w-4 text-yellow-800" />
              <span>Search & Filters</span>
              <ChevronDown className={`h-4 w-4 text-stone-500 transition-transform duration-200 ${isBrowseFiltersOpen ? 'rotate-180' : ''}`} />
            </button>

            <div className="inline-flex items-center gap-2 rounded-full border border-stone-200 bg-white px-3.5 py-2 text-sm font-medium text-stone-600 shadow-sm">
              {showRefreshingState ? <Loader2 className="h-4 w-4 animate-spin text-yellow-700" /> : null}
              <span>{displayedPlans.length} package{displayedPlans.length === 1 ? '' : 's'} found</span>
            </div>
          </div>

          {hasActiveBrowseFilters && !plannerMode && (
            <div className="flex flex-wrap items-center gap-2 border-b border-stone-100 px-5 py-3 sm:px-6">
              {activeBrowseFilterChips.map((chip) => (
                <button
                  key={chip.key}
                  type="button"
                  onClick={() => clearBrowseFilter(chip.key)}
                  className="inline-flex items-center gap-2 rounded-full border border-yellow-200 bg-yellow-50 px-3 py-1.5 text-sm text-yellow-900 transition hover:border-yellow-300 hover:bg-yellow-100"
                >
                  <span>{chip.label}</span>
                  <X className="h-3.5 w-3.5" />
                </button>
              ))}
              <button
                type="button"
                onClick={handleResetBrowseFilters}
                className="text-sm font-medium text-stone-500 transition hover:text-stone-800"
              >
                Clear all
              </button>
            </div>
          )}

          <AnimatePresence initial={false}>
            {isBrowseFiltersOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.24, ease: 'easeOut' }}
              className="overflow-hidden"
            >
            <div className="space-y-5 bg-[linear-gradient(180deg,rgba(255,255,255,0.98),rgba(248,245,236,0.92))] px-5 py-5 sm:px-6">
              <div className="relative">
                <Search className="pointer-events-none absolute left-5 top-1/2 h-5 w-5 -translate-y-1/2 text-stone-400" />
                <input
                  type="text"
                  value={browseFilters.search}
                  onChange={(event) => handleBrowseFilterChange('search', event.target.value)}
                  className="h-[56px] w-full rounded-[20px] border border-stone-200 bg-white pl-12 pr-5 text-[15px] font-medium text-stone-800 shadow-sm transition placeholder:text-stone-400 focus:border-yellow-700 focus:outline-none focus:ring-2 focus:ring-yellow-700/15"
                  placeholder="Search by package name"
                />
              </div>

              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                <div className="space-y-2">
                  <label className="text-xs font-semibold uppercase tracking-[0.16em] text-stone-500">City</label>
                  <select
                    value={browseFilters.city}
                    onChange={(event) => handleBrowseFilterChange('city', event.target.value)}
                    className={filterFieldClassName}
                  >
                    <option value="">All destinations</option>
                    {availableCities.map((city) => (
                      <option key={city} value={city}>{city}</option>
                    ))}
                  </select>
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-semibold uppercase tracking-[0.16em] text-stone-500">Price range</label>
                  <div className="grid grid-cols-2 gap-3">
                    <input
                      type="number"
                      min="0"
                      value={browseFilters.minPrice}
                      onChange={(event) => handleBrowseFilterChange('minPrice', event.target.value)}
                      className={filterFieldClassName}
                      placeholder="Min"
                    />
                    <input
                      type="number"
                      min="0"
                      value={browseFilters.maxPrice}
                      onChange={(event) => handleBrowseFilterChange('maxPrice', event.target.value)}
                      className={filterFieldClassName}
                      placeholder="Max"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-semibold uppercase tracking-[0.16em] text-stone-500">Duration</label>
                  <input
                    type="number"
                    min="1"
                    max="60"
                    value={browseFilters.days}
                    onChange={(event) => handleBrowseFilterChange('days', event.target.value)}
                    className={filterFieldClassName}
                    placeholder="7 days"
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-semibold uppercase tracking-[0.16em] text-stone-500">Hotel level</label>
                  <select
                    value={browseFilters.hotelLevel}
                    onChange={(event) => handleBrowseFilterChange('hotelLevel', event.target.value as FilterHotelLevel)}
                    className={filterFieldClassName}
                  >
                    <option value="">All levels</option>
                    <option value="economy">Economy</option>
                    <option value="standard">Standard</option>
                    <option value="comfort">Comfort</option>
                    <option value="premium">Premium</option>
                  </select>
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-[1fr_1fr_1fr_auto]">
                <div className="space-y-2">
                  <label className="text-xs font-semibold uppercase tracking-[0.16em] text-stone-500">Departure from</label>
                  <input
                    type="text"
                    value={browseFilters.dateFrom}
                    onChange={(event) => handleDateFilterChange('dateFrom', event.target.value)}
                    className={filterFieldClassName}
                    placeholder="yyyy-mm-dd"
                    inputMode="numeric"
                    autoComplete="off"
                    lang="en"
                    dir="ltr"
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-semibold uppercase tracking-[0.16em] text-stone-500">Return by</label>
                  <input
                    type="text"
                    value={browseFilters.dateTo}
                    onChange={(event) => handleDateFilterChange('dateTo', event.target.value)}
                    className={filterFieldClassName}
                    placeholder="yyyy-mm-dd"
                    inputMode="numeric"
                    autoComplete="off"
                    lang="en"
                    dir="ltr"
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-semibold uppercase tracking-[0.16em] text-stone-500">Sort</label>
                  <select
                    value={browseFilters.sort}
                    onChange={(event) => handleBrowseFilterChange('sort', event.target.value as TripSortOption | '')}
                    className={filterFieldClassName}
                  >
                    <option value="">Upcoming departures</option>
                    <option value="newest">Newest first</option>
                    <option value="price_asc">Price: low to high</option>
                    <option value="price_desc">Price: high to low</option>
                    <option value="duration">Shortest duration</option>
                  </select>
                </div>

                <div className="flex items-end">
                  <Button
                    variant="outline"
                    className="h-12 w-full rounded-[20px] border-stone-300 bg-white text-stone-700 hover:bg-stone-100 md:w-auto"
                    onClick={handleResetBrowseFilters}
                  >
                    Clear filters
                  </Button>
                </div>
              </div>

              {browseFilterError && !plannerMode && (
                <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                  {browseFilterError}
                </div>
              )}
            </div>
            </motion.div>
          )}
          </AnimatePresence>
        </div>

        <div className="mb-6 flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h3 className="text-2xl font-serif text-stone-900">
              {plannerMode ? 'Recommended packages' : 'Available Umrah packages'}
            </h3>
            <p className="mt-2 text-sm text-stone-600">
              {plannerMode
                ? `${displayedPlans.length} recommendation${displayedPlans.length === 1 ? '' : 's'} matched your planner preferences.`
                : `${displayedPlans.length} package${displayedPlans.length === 1 ? '' : 's'} found across future departures.`}
            </p>
          </div>
        </div>

        {showCatalogSkeleton ? (
          <div className="rounded-[30px] border border-stone-200 bg-[linear-gradient(180deg,#fff,#f6f1e4)] p-5 shadow-[0_18px_55px_-34px_rgba(15,23,42,0.28)] sm:p-6">
            <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <Skeleton className="h-4 w-28 rounded-full" />
                <Skeleton className="mt-3 h-8 w-52 rounded-full" />
              </div>
              <Skeleton className="h-10 w-44 rounded-full" />
            </div>

            <div className="flex gap-5 overflow-hidden pb-1">
              {[0, 1, 2].map((skeletonCard) => (
                <div
                  key={skeletonCard}
                  className="min-w-[84%] rounded-[26px] border border-stone-200 bg-white p-4 shadow-sm sm:min-w-[60%] lg:min-w-[42%] xl:min-w-[32%]"
                >
                  <Skeleton className="aspect-[4/3] rounded-[22px]" />
                  <Skeleton className="mt-5 h-7 w-3/4 rounded-full" />
                  <Skeleton className="mt-3 h-4 w-1/2 rounded-full" />
                  <div className="mt-5 grid grid-cols-2 gap-3">
                    <Skeleton className="h-20 rounded-2xl" />
                    <Skeleton className="h-20 rounded-2xl" />
                  </div>
                  <Skeleton className="mt-4 h-16 rounded-2xl" />
                  <Skeleton className="mt-4 h-12 rounded-2xl" />
                </div>
              ))}
            </div>
          </div>
        ) : displayedPlans.length === 0 ? (
          <div className="rounded-[28px] border border-dashed border-stone-300 bg-white px-6 py-14 text-center shadow-sm">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-stone-100 text-stone-500">
              <Search className="h-7 w-7" />
            </div>
            <div className="mt-5 text-2xl font-semibold text-stone-900">
              {plannerMode ? 'No planner matches right now' : 'No packages match your filters.'}
            </div>
            <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-stone-600">
              {plannerMode
                ? 'Try a wider budget, a different hotel level, or a more flexible trip duration to discover better Smart Umrah Planner recommendations.'
                : 'Try widening your price range, clearing the date range, or changing the city to see more future Umrah departures.'}
            </p>
            {!plannerMode && (
              <Button
                variant="outline"
                className="mt-6 border-stone-300 bg-white hover:bg-stone-100"
                onClick={handleResetBrowseFilters}
              >
                Reset Filters
              </Button>
            )}
          </div>
        ) : (
          <div className="rounded-[30px] border border-stone-200 bg-[linear-gradient(180deg,#fff,#f7f2e6)] p-5 shadow-[0_20px_60px_-36px_rgba(15,23,42,0.28)] sm:p-6">
            <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-stone-500">
                  {plannerMode ? 'Planner collection' : 'Swipeable package collection'}
                </div>
                <div className="mt-2 text-sm text-stone-600">
                  Swipe or drag to explore every package without losing your current filter selection.
                </div>
              </div>

              <div className="inline-flex items-center rounded-full border border-stone-200 bg-white/90 px-4 py-2 text-sm font-medium text-stone-600 shadow-sm">
                {displayedPlans.length} package{displayedPlans.length === 1 ? '' : 's'} ready to browse
              </div>
            </div>

            <Carousel
              setApi={setResultsCarouselApi}
              opts={{
                align: 'start',
                containScroll: 'trimSnaps',
                dragFree: true,
              }}
              className="relative px-10 md:px-12"
            >
              {displayedPlans.length > 1 && (
                <>
                  <CarouselPrevious className="left-0 right-auto top-1/2 z-10 h-10 w-10 -translate-y-1/2 border-stone-200 bg-white/95 text-stone-700 shadow-[0_14px_30px_-20px_rgba(15,23,42,0.45)] backdrop-blur transition hover:border-yellow-300 hover:bg-yellow-50 hover:text-yellow-800 disabled:pointer-events-none disabled:opacity-35 md:h-11 md:w-11" />
                  <CarouselNext className="right-0 top-1/2 z-10 h-10 w-10 -translate-y-1/2 border-stone-200 bg-white/95 text-stone-700 shadow-[0_14px_30px_-20px_rgba(15,23,42,0.45)] backdrop-blur transition hover:border-yellow-300 hover:bg-yellow-50 hover:text-yellow-800 disabled:pointer-events-none disabled:opacity-35 md:h-11 md:w-11" />
                </>
              )}

              <CarouselContent className="-ml-5 pb-1">
                {displayedPlans.map((plan) => {
                  const shortReason = getShortReason(plan)
                  const previewImage = getPlanPreviewImage(plan)
                  const duration = getPlanDuration(plan)
                  const routeSummary = getRouteSummary(plan)
                  const featuredHotel = getFeaturedHotel(plan)
                  const hotelLevel = getHotelLevelLabel(plan.hotel_level ?? plan.recommended_hotel_level)
                  const qualityBadge = plan.quality_badge ?? `${hotelLevel} Stay`

                  return (
                    <CarouselItem
                      key={plan.id}
                      className="basis-[88%] pl-5 sm:basis-[68%] lg:basis-[46%] xl:basis-[34%] 2xl:basis-[30%]"
                    >
                      <Card
                        role="button"
                        tabIndex={0}
                        onClick={() => handleViewDetails(plan)}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter' || event.key === ' ') {
                            event.preventDefault()
                            handleViewDetails(plan)
                          }
                        }}
                        className="group flex h-full cursor-pointer flex-col overflow-hidden rounded-[26px] border border-stone-200 bg-white shadow-[0_18px_48px_-30px_rgba(15,23,42,0.28)] transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_24px_60px_-28px_rgba(15,23,42,0.36)] focus:outline-none focus:ring-2 focus:ring-yellow-700/30"
                      >
                        <div className="relative overflow-hidden bg-stone-100">
                          <div className="aspect-[4/3]">
                            <img
                              src={previewImage}
                              alt={`Preview for ${plan.name}`}
                              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                              loading="lazy"
                              onError={handleImageFallback}
                            />
                          </div>

                          <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent" />
                          <div className="absolute inset-x-0 top-0 flex items-start justify-between gap-3 px-5 py-5">
                            <Badge className="border-white/40 bg-white/90 text-stone-900 shadow-sm">
                              {qualityBadge}
                            </Badge>
                            {plannerMode && typeof plan.match_score === 'number' && (
                              <Badge className="border-yellow-300 bg-yellow-50 text-yellow-800 shadow-sm">
                                {plan.match_score}% Match
                              </Badge>
                            )}
                          </div>
                        </div>

                        <CardHeader className="space-y-3 px-5 pb-3 pt-5">
                          <CardTitle className="text-[1.65rem] font-semibold leading-tight text-stone-900" style={clampText(2)}>
                            {plan.name}
                          </CardTitle>
                          <div className="flex items-center gap-2 text-sm text-stone-600">
                            <MapPin className="h-4 w-4 text-yellow-700" />
                            <span style={clampText(1)}>{routeSummary}</span>
                          </div>
                          <div className="flex items-center gap-2 text-sm text-stone-600">
                            <div className="inline-flex items-center gap-1.5 rounded-full bg-stone-100 px-3 py-1.5 shadow-sm">
                              <Star className="h-3.5 w-3.5 fill-yellow-500 text-yellow-500" />
                              <span className="font-medium text-stone-800">
                                {formatCompactRating(plan.average_rating, plan.reviews_count)}
                              </span>
                            </div>
                          </div>
                        </CardHeader>

                        <CardContent className="flex flex-1 flex-col px-5 pb-5 pt-0">
                          <div className="grid grid-cols-2 gap-3">
                            <div className="rounded-2xl bg-stone-50 p-4">
                              <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-stone-500">Price</div>
                              <div className="mt-2 text-xl font-semibold text-stone-900">{formatCurrency(Number(plan.price))}</div>
                              <div className="mt-1 text-xs text-stone-500">per person</div>
                            </div>

                            <div className="rounded-2xl bg-stone-50 p-4">
                              <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-stone-500">Duration</div>
                              <div className="mt-2 text-xl font-semibold text-stone-900">
                                {duration} Days
                              </div>
                              <div className="mt-1 flex items-center gap-1.5 text-xs text-stone-500">
                                <CalendarDays className="h-3.5 w-3.5 text-yellow-700" />
                                Future departure
                              </div>
                            </div>
                          </div>

                          <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-stone-50/80 px-4 py-3">
                            <div className="min-w-0">
                              <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-stone-500">Featured hotel</div>
                              <div className="mt-1 text-sm font-medium text-stone-800" style={clampText(1)}>
                                {plan.featured_hotel_name ?? featuredHotel?.name ?? 'Hotel details available in package overview'}
                              </div>
                            </div>
                            <Badge variant="outline" className="border-stone-200 bg-white text-stone-700">
                              {hotelLevel}
                            </Badge>
                          </div>

                          <div className="mt-4 rounded-2xl bg-yellow-50/85 px-4 py-3 text-sm leading-6 text-stone-700">
                            <div className="mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-yellow-800">
                              <Sparkles className="h-3.5 w-3.5" />
                              {plannerMode ? 'Why Recommended' : 'Quick package note'}
                            </div>
                            <p style={clampText(2)}>
                              {plannerMode
                                ? shortReason
                                : `${routeSummary} with a ${hotelLevel.toLowerCase()} stay and a balanced ${duration}-day itinerary.`}
                            </p>
                          </div>
                        </CardContent>

                        <CardFooter className="mt-auto px-5 pb-5 pt-0">
                          <Button
                            className="w-full rounded-xl bg-yellow-700 text-white transition-colors hover:bg-yellow-800"
                            onClick={(event) => {
                              event.stopPropagation()
                              handleViewDetails(plan)
                            }}
                          >
                            View Details
                            <ArrowRight className="h-4 w-4" />
                          </Button>
                        </CardFooter>
                      </Card>
                    </CarouselItem>
                  )
                })}
              </CarouselContent>
            </Carousel>
          </div>
        )}

        <Dialog open={!!selectedPlan} onOpenChange={(open) => {
          if (!open) handleCloseModal();
        }}>
          <DialogContent className="flex h-[90vh] max-h-[90vh] w-[95vw] max-w-[700px] flex-col overflow-hidden border-none p-0 sm:rounded-xl">
            <div className="relative w-full h-full overflow-hidden">
              {selectedPlan && (
                <motion.div
                  initial={false}
                  animate={{ rotateY: isFlipped ? 180 : 0 }}
                  transition={{ duration: 0.6 }}
                  style={{ 
                    position: 'relative',
                    transformStyle: 'preserve-3d',
                    width: '100%',
                    height: '100%',
                    perspective: '1200px'
                  }}
                >
                  {/* Front side */}
                  <motion.div
                    style={{
                      backfaceVisibility: 'hidden',
                      position: 'absolute',
                      width: '100%',
                      height: '100%',
                      top: 0,
                      left: 0
                    }}
                    animate={{ opacity: isFlipped ? 0 : 1 }}
                    transition={{ duration: 0.3 }}
                  >
                    <div className="flex h-full flex-col overflow-hidden bg-[#faf7ef]">
                      <div className="shrink-0 border-b border-stone-200 bg-white">
                        <div className="h-64 overflow-hidden">
                          <img
                            src={getPlanPreviewImage(selectedPlan)}
                            alt={getFeaturedHotel(selectedPlan)?.name ?? selectedPlan.name}
                            className="h-full w-full object-cover object-center"
                            onError={handleImageFallback}
                          />
                        </div>
                          <div className="space-y-3 p-6 pr-14">
                            <div className="flex flex-wrap items-start justify-between gap-3">
                              <DialogTitle className="text-3xl font-bold text-stone-900">
                                {selectedPlan.name}
                              </DialogTitle>
                            {typeof selectedPlan.match_score === 'number' && (
                              <Badge className="border-yellow-300 bg-yellow-50 text-yellow-800">
                                {selectedPlan.match_score}% Match
                              </Badge>
                            )}
                          </div>
                          <p className="break-words text-base leading-7 text-stone-600">
                            {selectedPlan.description || 'No description available.'}
                          </p>
                        </div>
                      </div>

                      <div className="min-h-0 flex-1 overflow-y-auto p-6">
                        <div className="space-y-6">
                          <div className="rounded-2xl border border-stone-200 bg-white p-5">
                            <h4 className="mb-4 text-xl font-semibold text-stone-900">Package Details</h4>
                            <div className="grid gap-4 md:grid-cols-2">
                              <div>
                                <div className="text-xs font-semibold uppercase tracking-[0.18em] text-stone-500">
                                  Price Per Person
                                </div>
                                <div className="mt-1 text-2xl font-bold text-stone-900">
                                  ${Number(selectedPlan.price).toLocaleString()}
                                </div>
                              </div>

                              <div>
                                <div className="text-xs font-semibold uppercase tracking-[0.18em] text-stone-500">
                                  Trip Duration
                                </div>
                                <div className="mt-1 text-lg font-semibold text-stone-900">
                                  {getPlanDuration(selectedPlan)} Days
                                </div>
                              </div>

                              <div>
                                <div className="text-xs font-semibold uppercase tracking-[0.18em] text-stone-500">
                                  Departure
                                </div>
                                <div className="mt-1 text-sm text-stone-700">
                                  {formatDisplayDate(selectedPlan.start_date)}
                                </div>
                              </div>

                              <div>
                                <div className="text-xs font-semibold uppercase tracking-[0.18em] text-stone-500">
                                  Return
                                </div>
                                <div className="mt-1 text-sm text-stone-700">
                                  {formatDisplayDate(selectedPlan.end_date)}
                                </div>
                              </div>
                            </div>

                            <div className="mt-5 grid gap-4 md:grid-cols-2">
                              <div>
                                <div className="text-xs font-semibold uppercase tracking-[0.18em] text-stone-500">
                                  Featured Hotel
                                </div>
                                <div className="mt-1 text-sm font-medium text-stone-900">
                                  {getFeaturedHotel(selectedPlan)?.name ?? 'Hotel details not available'}
                                </div>
                              </div>

                              <div>
                                <div className="text-xs font-semibold uppercase tracking-[0.18em] text-stone-500">
                                  Included Cities
                                </div>
                                <div className="mt-1 text-sm text-stone-700">
                                  {selectedPlan.visited_cities && selectedPlan.visited_cities.length > 0
                                    ? selectedPlan.visited_cities.join(' • ')
                                    : selectedPlan.hotels.map((hotel) => hotel.city_name).filter(Boolean).join(' • ')}
                                </div>
                              </div>
                            </div>
                          </div>

                          <div>
                            <h4 className="mb-3 text-xl font-semibold text-stone-900">Smart Crowd Advisor</h4>

                            {crowdAdvisorLoading ? (
                              <div className="flex items-center gap-3 rounded-lg border border-stone-200 bg-white p-4 text-stone-700">
                                <Loader2 className="h-5 w-5 animate-spin text-yellow-300" />
                                <span>Analyzing expected crowd activity for this trip...</span>
                              </div>
                            ) : crowdAdvisorError ? (
                              <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                                {crowdAdvisorError}
                              </div>
                            ) : crowdAdvisor ? (
                              <div className="space-y-4 rounded-2xl border border-stone-200 bg-white p-4 text-stone-700">
                                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                                  <div>
                                    <div className="text-xs uppercase tracking-[0.2em] text-yellow-300">
                                      Expected crowd level
                                    </div>
                                    <div className="mt-1 text-2xl font-semibold text-stone-900">
                                      {crowdAdvisor.crowd_level}
                                    </div>
                                  </div>
                                  <div className="rounded-full border border-stone-200 bg-stone-50 px-4 py-2 text-sm text-stone-700">
                                    Crowd Score: {crowdAdvisor.crowd_score}/100
                                  </div>
                                </div>

                                <p className="break-words text-sm leading-6 text-stone-600">
                                  {crowdAdvisor.summary}
                                </p>

                                <div className="grid gap-4 md:grid-cols-2">
                                  <div>
                                    <h5 className="mb-2 text-sm font-semibold text-yellow-300">
                                      Best times for Umrah/Tawaf
                                    </h5>
                                    <ul className="space-y-2 text-sm">
                                      {crowdAdvisor.best_time_slots.map((slot, index) => (
                                        <li key={index} className="flex items-start">
                                          <Check className="mr-2 mt-0.5 h-4 w-4 text-primary" />
                                          <span className="break-words text-stone-600">{slot}</span>
                                        </li>
                                      ))}
                                    </ul>
                                  </div>

                                  <div>
                                    <h5 className="mb-2 text-sm font-semibold text-yellow-300">
                                      Busiest periods
                                    </h5>
                                    <ul className="space-y-2 text-sm">
                                      {crowdAdvisor.busiest_periods.map((period, index) => (
                                        <li key={index} className="flex items-start">
                                          <Check className="mr-2 mt-0.5 h-4 w-4 text-primary" />
                                          <span className="break-words text-stone-600">{period}</span>
                                        </li>
                                      ))}
                                    </ul>
                                  </div>
                                </div>

                                <div>
                                  <h5 className="mb-2 text-sm font-semibold text-yellow-300">
                                    Advisory notes
                                  </h5>
                                  <ul className="space-y-2 text-sm">
                                    {crowdAdvisor.advisory_points.map((point, index) => (
                                      <li key={index} className="flex items-start">
                                        <Check className="mr-2 mt-0.5 h-4 w-4 text-primary" />
                                        <span className="break-words text-stone-600">{point}</span>
                                      </li>
                                    ))}
                                  </ul>
                                </div>
                              </div>
                            ) : null}
                          </div>

                          {plannerMode && selectedPlan.recommendation_explanation && selectedPlan.recommendation_explanation.length > 0 && (
                            <div>
                              <div className="mb-3 flex flex-wrap items-center gap-3">
                                <h4 className="text-xl font-semibold text-stone-900">Recommendation Explanation</h4>
                              </div>
                              {selectedPlan.explanation && (
                                <div className="mb-4 rounded-2xl border border-yellow-200 bg-yellow-50 p-4 text-sm leading-6 text-stone-700">
                                  {selectedPlan.explanation}
                                </div>
                              )}
                              <ul className="space-y-3 text-stone-700">
                                {selectedPlan.recommendation_explanation.map((reason, index) => (
                                  <li key={index} className="flex items-start">
                                    <Check className="mr-2 mt-1 h-4 w-4 text-primary" />
                                    <span className="break-words">{reason}</span>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}

                          {selectedPlan.hotels.length > 0 && (
                            <div>
                              <h4 className="mb-3 text-xl font-semibold text-stone-900">Hotels</h4>
                              <ul className="list-disc space-y-2 pl-5 text-stone-700">
                                {selectedPlan.hotels.map((hotel) => (
                                  <li key={hotel.id} className="break-words">
                                    {hotel.name} in {hotel.city_name} ({hotel.number_of_nights} nights)
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}

                          <ReviewSection
                            title="Traveler Reviews"
                            fetchUrl={`${import.meta.env.VITE_API_URL}/api/reviews/${selectedPlan.id}`}
                            targetPayload={{ trip_id: selectedPlan.id }}
                            emptyMessage="No reviews yet. Be the first to share your package experience."
                            allowSubmission={false}
                          />
                        </div>
                      </div>

                      <div className="mt-auto shrink-0 border-t border-stone-200 bg-white p-6">
                        <Button
                          onClick={() => setIsFlipped(true)}
                          className="w-full"
                          size="lg"
                        >
                          Reserve Now
                        </Button>
                      </div>
                    </div>
                  </motion.div>

                  {/* Back side */}
                  <motion.div
                    style={{
                      backfaceVisibility: 'hidden',
                      position: 'absolute',
                      width: '100%',
                      height: '100%',
                      top: 0,
                      left: 0,
                      transform: 'rotateY(180deg)'
                    }}
                    animate={{ opacity: isFlipped ? 1 : 0 }}
                    transition={{ duration: 0.3 }}
                  >
                    <div className="flex h-full flex-col overflow-hidden bg-background">
                      <DialogHeader className="shrink-0 border-b bg-background p-6 pr-14">
                        <DialogTitle>Complete Your Reservation</DialogTitle>
                      </DialogHeader>
                      <div className="min-h-0 flex-1 overflow-y-auto px-6 py-6">
                        <div className="space-y-6">
                        <div>
                          <label className="text-sm font-medium">
                            Number of Tickets
                          </label>
                          <div className="flex items-center space-x-4 mt-2">
                            <Button
                              variant="outline"
                              size="icon"
                              onClick={() => setTickets(Math.max(1, tickets - 1))}
                            >
                              -
                            </Button>
                            <span className="text-xl font-semibold min-w-[3ch] text-center">
                              {tickets}
                            </span>
                            <Button
                              variant="outline"
                              size="icon"
                              onClick={() => setTickets(Math.min(255, tickets + 1))}
                            >
                              +
                            </Button>
                          </div>
                        </div>
                        <div className="border-t pt-4">
                          <div className="flex justify-between text-lg font-semibold">
                            <span>Total Cost:</span>
                            <span>${(selectedPlan.price * tickets).toLocaleString()}</span>
                          </div>
                        </div>
                        </div>
                      </div>
                      <div className="mt-auto shrink-0 border-t bg-background p-6">
                        <div className="flex space-x-4">
                          <Button
                            variant="outline"
                            className="w-full"
                            onClick={() => setIsFlipped(false)}
                          >
                            Back
                          </Button>
                          <Button
                            className="w-full"
                            onClick={handleConfirm}
                            disabled={isLoading}
                          >
                            {isLoading ? "Confirming..." : "Confirm Reservation"}
                          </Button>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                </motion.div>
              )}
            </div>
          </DialogContent>
        </Dialog>
        <Toaster />
      </div>
    </div>
  )
}
