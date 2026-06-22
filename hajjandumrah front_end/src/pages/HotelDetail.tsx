'use client'

import { useEffect, useMemo, useState, type ReactNode, type SyntheticEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import axios from 'axios'
import {
  Coffee,
  ConciergeBell,
  MapPin,
  ShieldCheck,
  Sparkles,
  Utensils,
  Wifi,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { DynamicIcon } from '@/components/ui/dynamic-icon'
import ReviewSection from '@/components/reviews/ReviewSection'
import { Skeleton } from '@/components/ui/skeleton'
import { Toaster } from '@/components/ui/toaster'

interface Facility {
  id: number
  name: string
  icon: string
}

interface Image {
  id: number
  path: string
}

interface RelatedTrip {
  id: number
  name: string
  description: string | null
  start_date: string
  end_date: string
  price: number
  image: string | null
}

interface HotelData {
  id: number
  name: string
  description: string
  images: Image[]
  amenities: string[] | null
  address: string
  facilities: Facility[]
  longitude: string
  latitude: string
  room_description: string
  city: {
    id: number
    name: string
  }
  image: string | null
  trips?: RelatedTrip[]
}

interface DisplayFeature {
  key: string
  label: string
  icon?: string | null
}

const FALLBACK_HOTEL_IMAGE =
  "data:image/svg+xml;charset=UTF-8," +
  encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1000" viewBox="0 0 1600 1000">
      <defs>
        <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#fbf6ea"/>
          <stop offset="45%" stop-color="#edd7a1"/>
          <stop offset="100%" stop-color="#ca9b49"/>
        </linearGradient>
      </defs>
      <rect width="1600" height="1000" fill="url(#bg)"/>
      <circle cx="1210" cy="170" r="90" fill="rgba(255,255,255,0.18)"/>
      <path d="M255 705h1090" stroke="rgba(101,74,25,0.2)" stroke-width="32" stroke-linecap="round"/>
      <path d="M330 705V392m220 313V312m220 393V366m220 339V252" stroke="rgba(101,74,25,0.22)" stroke-width="28" stroke-linecap="round"/>
      <path d="M255 392h1090" stroke="rgba(101,74,25,0.16)" stroke-width="30" stroke-linecap="round"/>
      <path d="M315 392c115-128 278-205 485-205s370 77 485 205" fill="none" stroke="rgba(101,74,25,0.12)" stroke-width="36" stroke-linecap="round"/>
      <text x="50%" y="82%" dominant-baseline="middle" text-anchor="middle" fill="#70531d" font-family="Arial, sans-serif" font-size="54" font-weight="700">
        Hotel Image Preview
      </text>
    </svg>
  `)

const trimLeadingSlash = (value: string) => value.replace(/^\/+/, '')

const resolveImageUrl = (imageUrl?: string | null): string | null => {
  if (!imageUrl) {
    return null
  }

  if (imageUrl.startsWith('http') || imageUrl.startsWith('data:image')) {
    return imageUrl
  }

  if (imageUrl.startsWith('/storage/') || imageUrl.startsWith('storage/')) {
    return `${import.meta.env.VITE_API_URL}/${trimLeadingSlash(imageUrl)}`
  }

  return `${import.meta.env.VITE_API_URL}/storage/${trimLeadingSlash(imageUrl)}`
}

const summarizeText = (text?: string | null, fallback?: string) => {
  const safeText = text?.trim()

  if (!safeText) {
    return fallback || 'Information is currently unavailable.'
  }

  if (safeText.length <= 260) {
    return safeText
  }

  return `${safeText.slice(0, 257).trim()}...`
}

const getPriceRange = (trips: RelatedTrip[]) => {
  if (trips.length === 0) {
    return null
  }

  const prices = trips
    .map((trip) => Number(trip.price))
    .filter((price) => Number.isFinite(price) && price > 0)

  if (prices.length === 0) {
    return null
  }

  return Math.min(...prices)
}

const inferAmenityIcon = (label: string): ReactNode => {
  const normalizedLabel = label.toLowerCase()

  if (normalizedLabel.includes('wifi') || normalizedLabel.includes('internet')) {
    return <Wifi className="h-4 w-4 text-yellow-700" />
  }

  if (
    normalizedLabel.includes('reception') ||
    normalizedLabel.includes('service') ||
    normalizedLabel.includes('desk')
  ) {
    return <ConciergeBell className="h-4 w-4 text-yellow-700" />
  }

  if (
    normalizedLabel.includes('breakfast') ||
    normalizedLabel.includes('restaurant') ||
    normalizedLabel.includes('food')
  ) {
    return <Utensils className="h-4 w-4 text-yellow-700" />
  }

  if (normalizedLabel.includes('coffee') || normalizedLabel.includes('tea')) {
    return <Coffee className="h-4 w-4 text-yellow-700" />
  }

  if (
    normalizedLabel.includes('security') ||
    normalizedLabel.includes('safe') ||
    normalizedLabel.includes('privacy')
  ) {
    return <ShieldCheck className="h-4 w-4 text-yellow-700" />
  }

  return <Sparkles className="h-4 w-4 text-yellow-700" />
}

const HotelDetailSkeleton = () => (
  <div className="min-h-screen bg-[#f8f5ee] pb-16 pt-24 md:pt-28">
    <div className="container mx-auto space-y-8 px-4">
      <Skeleton className="h-[420px] rounded-[1.5rem] md:h-[520px]" />
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-6">
          <Skeleton className="h-40 rounded-[1rem]" />
          <Skeleton className="h-32 rounded-[1rem]" />
          <Skeleton className="h-52 rounded-[1rem]" />
        </div>
        <div className="space-y-6">
          <Skeleton className="h-64 rounded-[1rem]" />
          <Skeleton className="h-40 rounded-[1rem]" />
        </div>
      </div>
    </div>
  </div>
)

export default function HotelDetail() {
  const { id } = useParams<{ id: string }>()
  const [activeImageIndex, setActiveImageIndex] = useState(0)

  const { data: hotel, isLoading, error } = useQuery<HotelData>({
    queryKey: ['hotel', id],
    queryFn: async () => {
      const response = await axios.get(`${import.meta.env.VITE_API_URL}/api/hotels/${id}`)

      if (!response.data?.data) {
        throw new Error('Hotel details are unavailable right now.')
      }

      return response.data.data
    },
    retry: false,
    refetchOnWindowFocus: false,
    staleTime: 1000 * 60 * 5,
  })

  const galleryImages = useMemo(() => {
    return Array.from(
      new Set(
        [hotel?.image, ...(hotel?.images ?? []).map((image) => image.path)]
          .map((imagePath) => resolveImageUrl(imagePath))
          .filter((imagePath): imagePath is string => Boolean(imagePath))
      )
    )
  }, [hotel])

  const displayImages = galleryImages.length > 0 ? galleryImages : [FALLBACK_HOTEL_IMAGE]
  const activeImage = displayImages[Math.min(activeImageIndex, displayImages.length - 1)]
  const hasCoordinates =
    hotel &&
    Number.isFinite(Number(hotel.latitude)) &&
    Number.isFinite(Number(hotel.longitude)) &&
    hotel.latitude !== '' &&
    hotel.longitude !== ''

  const mergedFeatures = useMemo(() => {
    if (!hotel) {
      return [] as DisplayFeature[]
    }

    const featureMap = new Map<string, DisplayFeature>()

    hotel.facilities.forEach((facility) => {
      const key = facility.name.trim().toLowerCase()
      if (!key || featureMap.has(key)) {
        return
      }

      featureMap.set(key, {
        key: `facility-${facility.id}`,
        label: facility.name,
        icon: facility.icon,
      })
    })

    ;(hotel.amenities ?? []).forEach((amenity, index) => {
      const key = amenity.trim().toLowerCase()
      if (!key || featureMap.has(key)) {
        return
      }

      featureMap.set(key, {
        key: `amenity-${index}`,
        label: amenity,
      })
    })

    return Array.from(featureMap.values())
  }, [hotel])

  const keyHighlights = mergedFeatures.slice(0, 4)
  const minimumTripPrice = hotel?.trips ? getPriceRange(hotel.trips) : null

  useEffect(() => {
    setActiveImageIndex(0)
  }, [hotel?.id])

  const handleImageFallback = (event: SyntheticEvent<HTMLImageElement>) => {
    const image = event.currentTarget

    if (image.src !== FALLBACK_HOTEL_IMAGE) {
      image.src = FALLBACK_HOTEL_IMAGE
    }
  }

  if (isLoading) {
    return <HotelDetailSkeleton />
  }

  if (error) {
    return (
      <div className="flex min-h-[calc(100vh-64px)] items-center justify-center bg-[#f8f5ee] px-4 pt-24">
        <Card className="w-full max-w-2xl rounded-xl border-0 bg-white shadow-sm">
          <CardContent className="space-y-5 p-8 text-center">
            <h1 className="text-3xl font-semibold text-stone-900">Error Loading Hotel</h1>
            <p className="text-base leading-7 text-stone-600">
              {error instanceof Error ? error.message : 'An unexpected error occurred.'}
            </p>
            <Button asChild className="bg-yellow-700 text-white hover:bg-yellow-800">
              <Link to="/hotels">Back to Hotels</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  if (!hotel) {
    return (
      <div className="flex min-h-[calc(100vh-64px)] items-center justify-center bg-[#f8f5ee] px-4 pt-24">
        <Card className="w-full max-w-2xl rounded-xl border-0 bg-white shadow-sm">
          <CardContent className="space-y-5 p-8 text-center">
            <h1 className="text-3xl font-semibold text-stone-900">Hotel Not Found</h1>
            <p className="text-base leading-7 text-stone-600">
              Sorry, we couldn&apos;t find the hotel you&apos;re looking for.
            </p>
            <Button asChild className="bg-yellow-700 text-white hover:bg-yellow-800">
              <Link to="/hotels">Back to Hotels</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[#f8f5ee] pb-16 pt-24 text-stone-900 md:pt-28">
      <div className="container mx-auto space-y-8 px-4">
        <section className="overflow-hidden rounded-[1.5rem] bg-white shadow-sm">
          <div className="relative h-[420px] md:h-[520px]">
            <img
              src={activeImage}
              alt={hotel.name}
              className="h-full w-full object-cover"
              onError={handleImageFallback}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-black/10" />

            <div className="absolute inset-x-0 bottom-0 p-6 md:p-8">
              <div className="max-w-3xl space-y-3">
                <div className="flex flex-wrap items-center gap-3">
                  <Badge className="border-white/20 bg-white/10 text-white backdrop-blur-sm">
                    {hotel.city.name}
                  </Badge>
                  {minimumTripPrice !== null && (
                    <Badge className="border-white/20 bg-white/10 text-white backdrop-blur-sm">
                      From ${minimumTripPrice.toLocaleString()}
                    </Badge>
                  )}
                </div>

                <h1 className="text-3xl font-semibold tracking-tight text-white md:text-5xl">
                  {hotel.name}
                </h1>

                <p className="flex items-center gap-2 text-sm text-white/90 md:text-base">
                  <MapPin className="h-4 w-4 text-yellow-300" />
                  {hotel.address}
                </p>
              </div>
            </div>
          </div>

          {displayImages.length > 1 && (
            <div className="flex gap-3 overflow-x-auto bg-stone-50 px-4 py-4">
              {displayImages.map((imageUrl, index) => (
                <button
                  key={`${imageUrl}-${index}`}
                  type="button"
                  onClick={() => setActiveImageIndex(index)}
                  className={`h-20 w-28 shrink-0 overflow-hidden rounded-xl bg-white shadow-sm ring-2 transition-all ${
                    activeImageIndex === index
                      ? 'ring-yellow-500'
                      : 'ring-transparent hover:ring-yellow-300'
                  }`}
                  aria-label={`Select hotel image ${index + 1}`}
                >
                  <img
                    src={imageUrl}
                    alt={`${hotel.name} thumbnail ${index + 1}`}
                    className="h-full w-full object-cover"
                    onError={handleImageFallback}
                  />
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="space-y-6">
            <Card className="rounded-xl border-0 bg-white shadow-sm">
              <CardContent className="space-y-3 p-6">
                <h2 className="text-2xl font-semibold text-stone-900">About the Hotel</h2>
                <p className="text-sm leading-7 text-stone-600 md:text-base">
                  {summarizeText(
                    hotel.description,
                    'A welcoming stay prepared for your Umrah and cultural travel experience.'
                  )}
                </p>
              </CardContent>
            </Card>

            <Card className="rounded-xl border-0 bg-white shadow-sm">
              <CardContent className="space-y-3 p-6">
                <h2 className="text-2xl font-semibold text-stone-900">Rooms Info</h2>
                <p className="text-sm leading-7 text-stone-600 md:text-base">
                  {summarizeText(
                    hotel.room_description,
                    'Room details are currently unavailable, but this hotel is included in curated Umrah stays.'
                  )}
                </p>
              </CardContent>
            </Card>

            <Card className="rounded-xl border-0 bg-white shadow-sm">
              <CardContent className="space-y-4 p-6">
                <h2 className="text-2xl font-semibold text-stone-900">Amenities & Facilities</h2>
                {mergedFeatures.length > 0 ? (
                  <div className="grid gap-3 sm:grid-cols-2">
                    {mergedFeatures.map((feature) => (
                      <div
                        key={feature.key}
                        className="flex items-center gap-3 rounded-xl bg-stone-50 px-4 py-3"
                      >
                        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-yellow-100">
                          {feature.icon ? (
                            <DynamicIcon iconName={feature.icon} />
                          ) : (
                            inferAmenityIcon(feature.label)
                          )}
                        </div>
                        <span className="text-sm font-medium text-stone-700">{feature.label}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm leading-7 text-stone-500">
                    Amenities and facility details are not available yet.
                  </p>
                )}
              </CardContent>
            </Card>

            <ReviewSection
              title="Guest Reviews"
              fetchUrl={`${import.meta.env.VITE_API_URL}/api/hotels/${hotel.id}/reviews`}
              targetPayload={{ hotel_id: hotel.id }}
              emptyMessage="No reviews yet. Be the first to share your hotel experience."
              allowSubmission
              ineligibleMessage="You can review this hotel after completing a reservation that includes it."
            />
          </div>

          <aside className="space-y-6">
            <Card className="rounded-xl border-0 bg-white shadow-sm">
              <CardContent className="space-y-4 p-6">
                <h2 className="text-xl font-semibold text-stone-900">Location</h2>
                {hasCoordinates ? (
                  <div className="overflow-hidden rounded-xl bg-stone-100">
                    <div className="h-[260px]">
                      <iframe
                        title={`${hotel.name} location`}
                        width="100%"
                        height="100%"
                        frameBorder="0"
                        scrolling="no"
                        marginHeight={0}
                        marginWidth={0}
                        src={`https://www.openstreetmap.org/export/embed.html?bbox=${
                          parseFloat(hotel.longitude) - 0.01
                        },${parseFloat(hotel.latitude) - 0.01},${
                          parseFloat(hotel.longitude) + 0.01
                        },${parseFloat(hotel.latitude) + 0.01}&layer=mapnik&marker=${hotel.latitude},${hotel.longitude}`}
                      />
                    </div>
                  </div>
                ) : (
                  <div className="rounded-xl bg-stone-50 px-4 py-6 text-sm leading-7 text-stone-500">
                    Map information is currently unavailable for this hotel.
                  </div>
                )}
                <p className="text-sm leading-6 text-stone-600">{hotel.address}</p>
              </CardContent>
            </Card>

            <Card className="rounded-xl border-0 bg-white shadow-sm">
              <CardContent className="space-y-4 p-6">
                <h2 className="text-xl font-semibold text-stone-900">Quick Info</h2>

                <div className="space-y-3">
                  <div className="rounded-xl bg-stone-50 px-4 py-3">
                    <div className="text-xs font-semibold uppercase tracking-[0.16em] text-stone-500">
                      City
                    </div>
                    <div className="mt-1 text-sm font-medium text-stone-900">{hotel.city.name}</div>
                  </div>

                  {minimumTripPrice !== null && (
                    <div className="rounded-xl bg-stone-50 px-4 py-3">
                      <div className="text-xs font-semibold uppercase tracking-[0.16em] text-stone-500">
                        Price Range
                      </div>
                      <div className="mt-1 text-sm font-medium text-stone-900">
                        From ${minimumTripPrice.toLocaleString()} per package
                      </div>
                    </div>
                  )}

                  <div className="rounded-xl bg-stone-50 px-4 py-3">
                    <div className="text-xs font-semibold uppercase tracking-[0.16em] text-stone-500">
                      Key Features
                    </div>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {keyHighlights.length > 0 ? (
                        keyHighlights.map((feature) => (
                          <span
                            key={feature.key}
                            className="rounded-full bg-white px-3 py-1 text-xs font-medium text-stone-700 shadow-sm"
                          >
                            {feature.label}
                          </span>
                        ))
                      ) : (
                        <span className="text-sm text-stone-500">No key features available yet.</span>
                      )}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </aside>
        </section>
      </div>
      <Toaster />
    </div>
  )
}
