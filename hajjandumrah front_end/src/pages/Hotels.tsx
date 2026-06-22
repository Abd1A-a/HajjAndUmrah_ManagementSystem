import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { useQuery } from '@tanstack/react-query'
import axios from 'axios'
import { useEffect, useState } from 'react'
import { MapPin, Star } from 'lucide-react'

interface Hotel {
  id: number
  name: string
  address: string
  longitude: string
  latitude: string
  room_description: string
  city: {
    id: number
    name: string
  }
  description: string
  amenities: string[] | null
  image: string
  average_rating?: number | null
  reviews_count?: number
}

interface HotelsResponse {
  success: boolean
  message: string
  data: Hotel[]
}

interface HeroImage {
  path: string
}

const scrollToTop = () => {
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

const formatRatingLabel = (averageRating?: number | null, reviewsCount?: number) => {
  if (!reviewsCount || !averageRating) {
    return 'New'
  }

  return `${averageRating.toFixed(1)} (${reviewsCount} review${reviewsCount === 1 ? '' : 's'})`
}

const HotelsPageSkeleton = () => (
  <div className="min-h-screen bg-background">
    <div className="relative h-[70vh] overflow-hidden bg-stone-900 sm:h-[74vh]">
      <Skeleton className="h-full w-full rounded-none" />
      <div className="absolute inset-0 flex items-center justify-center">
        <div className="space-y-4 text-center">
          <Skeleton className="mx-auto h-12 w-64 rounded-full bg-white/20" />
          <Skeleton className="mx-auto h-5 w-80 rounded-full bg-white/20" />
        </div>
      </div>
    </div>

    <div className="container mx-auto px-4 py-16">
      <div className="grid gap-8 md:grid-cols-2">
        {[0, 1, 2, 3].map((item) => (
          <div
            key={item}
            className="overflow-hidden rounded-[1.35rem] border border-stone-200 bg-white p-0 shadow-[0_16px_40px_-30px_rgba(15,23,42,0.28)]"
          >
            <Skeleton className="h-64 w-full rounded-none" />
            <div className="space-y-4 p-6">
              <Skeleton className="h-8 w-2/3" />
              <Skeleton className="h-8 w-32 rounded-full" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-5/6" />
              <div className="space-y-3 pt-1">
                <Skeleton className="h-4 w-4/5" />
                <Skeleton className="h-4 w-2/3" />
                <Skeleton className="h-4 w-3/4" />
              </div>
              <Skeleton className="mt-4 h-11 w-full rounded-xl" />
            </div>
          </div>
        ))}
      </div>
    </div>
  </div>
)

export default function Hotels() {
  const [currentHeroIndex, setCurrentHeroIndex] = useState(0)

  const { data: heroImages, isLoading: heroImagesLoading, error: heroImagesError } = useQuery<HeroImage[]>({
    queryKey: ['heroImages', 'hotels'],
    queryFn: async () => {
      const response = await axios.get(
        `${import.meta.env.VITE_API_URL}/api/hero-images/hotels`
      )
      return response.data.data
    },
  })

  const { data: hotelsData, isLoading: hotelsLoading, error: hotelsError } = useQuery<HotelsResponse>({
    queryKey: ['hotels'],
    queryFn: async () => {
      const response = await axios.get<HotelsResponse>(
        `${import.meta.env.VITE_API_URL}/api/hotels`
      )
      return response.data
    },
  })

  useEffect(() => {
    if (!heroImages?.length) return

    const timer = setInterval(() => {
      setCurrentHeroIndex((prev) =>
        prev === heroImages.length - 1 ? 0 : prev + 1
      )
    }, 5000)

    return () => clearInterval(timer)
  }, [heroImages])

  if (heroImagesLoading || hotelsLoading) return <HotelsPageSkeleton />
  if (heroImagesError || hotelsError) return <p>Error loading data.</p>

  const hotels = hotelsData?.data || []

  const getImageUrl = (imageUrl: string) => {
    if (imageUrl.startsWith('http')) {
      return imageUrl
    }

    return `${import.meta.env.VITE_API_URL}${imageUrl}`
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="relative h-[70vh] bg-black sm:h-[74vh]">
        {heroImages?.map((image, index) => (
          <div
            key={index}
            className={`absolute inset-0 transition-opacity duration-1000 ${
              index === currentHeroIndex ? 'opacity-100' : 'opacity-0'
            }`}
          >
            <img
              src={getImageUrl(image.path)}
              alt={`Hero ${index + 1}`}
              className="h-full w-full object-cover opacity-70"
            />
          </div>
        ))}
        <div className="absolute inset-0 bg-gradient-to-r from-black/60 to-black/30" />

        <div className="absolute bottom-4 left-1/2 z-20 flex -translate-x-1/2 transform space-x-2">
          {heroImages?.map((_, index) => (
            <button
              key={index}
              onClick={() => setCurrentHeroIndex(index)}
              className={`h-2 w-2 rounded-full transition-all duration-300 ${
                index === currentHeroIndex
                  ? 'w-4 bg-white'
                  : 'bg-white/50 hover:bg-white/75'
              }`}
              aria-label={`Go to slide ${index + 1}`}
            />
          ))}
        </div>

        <div className="absolute inset-0 flex items-center justify-center text-center">
          <div className="space-y-4 text-white">
            <h1 className="text-4xl font-bold sm:text-5xl md:text-6xl">
              Our Hotels
            </h1>
            <p className="text-xl">
              Experience luxury and comfort during your spiritual journey
            </p>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 py-16">
        <div className="grid gap-8 md:grid-cols-2">
          {hotels.map((hotel) => (
            <Card
              key={hotel.id}
              className="group relative flex h-full flex-col justify-between overflow-hidden border-stone-200 bg-white/95"
            >
              <div className="relative h-64 w-full overflow-hidden">
                <img
                  src={getImageUrl(hotel.image)}
                  alt={hotel.name}
                  className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                  onError={(e) => {
                    const target = e.target as HTMLImageElement
                    target.style.display = 'none'
                    const fallbackElement = e.currentTarget.nextElementSibling as HTMLElement
                    if (fallbackElement) {
                      fallbackElement.style.display = 'flex'
                    }
                  }}
                />
                <div
                  className="absolute inset-0 hidden items-center justify-center bg-stone-200 text-stone-500"
                  style={{ display: 'none' }}
                >
                  Image not available
                </div>
              </div>

              <CardContent className="flex flex-grow flex-col justify-between p-6">
                <div>
                  <h2 className="mb-2 text-2xl font-bold text-stone-900">{hotel.name}</h2>
                  <div className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-stone-100 px-3 py-1.5 text-sm text-stone-700 shadow-sm">
                    <Star className="h-3.5 w-3.5 fill-yellow-500 text-yellow-500" />
                    <span className="font-medium">{formatRatingLabel(hotel.average_rating, hotel.reviews_count)}</span>
                  </div>
                  <p className="mb-4 leading-7 text-stone-600">
                    {hotel.description || hotel.room_description}
                  </p>
                  <ul className="mb-6 space-y-2">
                    <li className="flex items-center gap-2 text-sm text-stone-600">
                      <MapPin className="h-4 w-4 text-yellow-700" />
                      {hotel.address}
                    </li>
                    <li className="flex items-center gap-2 text-sm text-stone-600">
                      <MapPin className="h-4 w-4 text-yellow-700" />
                      {hotel.city.name}
                    </li>
                    {hotel.amenities?.slice(0, 3).map((amenity, index) => (
                      <li key={index} className="flex items-center gap-2 text-sm text-stone-600">
                        <span className="h-1.5 w-1.5 rounded-full bg-yellow-700" />
                        {amenity}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-auto">
                  <Button asChild className="w-full">
                    <Link to={`/hotels/${hotel.id}`} onClick={scrollToTop}>
                      View Details
                    </Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </div>
  )
}
