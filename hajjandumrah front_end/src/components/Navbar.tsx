import { useState, useEffect, useRef } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import BurgerMenu from '@/components/BurgerMenu'
import MobNavBar from '@/components/MobNavBar'
import { FaUserCircle } from 'react-icons/fa'
import logoWhite from '../assets/ICTWHITE.svg'
import logoColor from '../assets/ICT.svg'
import axios from 'axios'
import { useQuery } from '@tanstack/react-query'

interface NotificationPreviewItem {
  id: number
  title: string
  message: string
  type: string
  target_type: string | null
  reservation_id: number | null
  is_read: boolean
  created_at: string | null
}

interface NotificationsBadgePayload {
  items: NotificationPreviewItem[]
  unread_count: number
}

const NOTIFICATIONS_QUERY_KEY = ['notifications'] as const

async function fetchNotificationsBadge(token: string): Promise<NotificationsBadgePayload> {
  const response = await fetch(`${import.meta.env.VITE_API_URL}/api/notifications`, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/json',
    },
  })

  const contentType = response.headers.get('content-type') || ''

  if (!response.ok || !contentType.includes('application/json')) {
    throw new Error('Unable to load notifications')
  }

  const payload = await response.json()

  return payload.data
}

const navigationItems = [
  { label: 'HOME', to: '/' },
  { label: 'HOTELS', to: '/hotels' },
  { label: 'ABOUT US', to: '/about-us' },
  { label: 'CONTACT US', to: '/contact-us' },
]
export default function Navbar() {
  const [isScrolled, setIsScrolled] = useState(false)
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const [isLoggedIn, setIsLoggedIn] = useState(false)
  const [userRole, setUserRole] = useState('')
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false)
  const [isProfileMenuVisible, setIsProfileMenuVisible] = useState(false)
  const profileMenuContainerRef = useRef<HTMLDivElement | null>(null)
  const profileMenuCloseTimeoutRef = useRef<number | null>(null)
  const token = localStorage.getItem('token')
  const location = useLocation()
  const navigate = useNavigate()

  const toggleMenu = () => {
    setIsMenuOpen((prev) => !prev)
  }

  const openProfileMenu = () => {
    if (profileMenuCloseTimeoutRef.current) {
      window.clearTimeout(profileMenuCloseTimeoutRef.current)
      profileMenuCloseTimeoutRef.current = null
    }

    setIsProfileMenuVisible(true)
    window.requestAnimationFrame(() => {
      setIsProfileMenuOpen(true)
    })
  }

  const closeProfileMenu = () => {
    setIsProfileMenuOpen(false)

    if (profileMenuCloseTimeoutRef.current) {
      window.clearTimeout(profileMenuCloseTimeoutRef.current)
    }

    profileMenuCloseTimeoutRef.current = window.setTimeout(() => {
      setIsProfileMenuVisible(false)
      profileMenuCloseTimeoutRef.current = null
    }, 180)
  }

  const toggleProfileMenu = () => {
    if (isProfileMenuVisible && isProfileMenuOpen) {
      closeProfileMenu()
      return
    }

    openProfileMenu()
  }

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 0)
    }
    window.addEventListener('scroll', handleScroll)
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  useEffect(() => {
    window.scrollTo({
      top: 0,
      behavior: 'smooth',
    })
  }, [location.pathname])

  useEffect(() => {
    // Check if the user is logged in and retrieve their role
    const token = localStorage.getItem('token')
    if (token) {
      setIsLoggedIn(true)
      // Fetch user data from the API
      axios
        .get(`${import.meta.env.VITE_API_URL}/api/me`, {
          headers: { Authorization: `Bearer ${token}` },
        })
        .then((response) => {
          setUserRole(response.data.data.role)
        })
        .catch((error) => {
          console.error('Failed to get user role:', error)
        })
    }
  }, [])

  useEffect(() => {
    if (!isProfileMenuVisible) {
      return
    }

    const handleClickOutside = (event: MouseEvent) => {
      if (
        profileMenuContainerRef.current &&
        !profileMenuContainerRef.current.contains(event.target as Node)
      ) {
        closeProfileMenu()
      }
    }

    document.addEventListener('mousedown', handleClickOutside)

    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [isProfileMenuVisible])

  useEffect(() => {
    return () => {
      if (profileMenuCloseTimeoutRef.current) {
        window.clearTimeout(profileMenuCloseTimeoutRef.current)
      }
    }
  }, [])

  const handleLogout = async () => {
    try {
      const token = localStorage.getItem('token')
      await axios.post(
        `${import.meta.env.VITE_API_URL}/api/auth/logout`,
        {},
        {
          headers: { Authorization: `Bearer ${token}` },
        },
      )
      localStorage.removeItem('token')
      setIsLoggedIn(false)
      setUserRole('')
      closeProfileMenu()
      navigate('/auth/login')
    } catch (error) {
      console.error('Logout failed:', error)
    }
  }

  const displayLogo = isScrolled ? logoColor : logoWhite
  const profileIconColor = isScrolled ? 'text-black' : 'text-white'
  const {
    data: notificationsData,
  } = useQuery<NotificationsBadgePayload, Error>({
    queryKey: NOTIFICATIONS_QUERY_KEY,
    queryFn: () => fetchNotificationsBadge(token as string),
    enabled: isLoggedIn && !!token,
    staleTime: 20_000,
    refetchOnWindowFocus: true,
  })
  const unreadNotificationsCount = notificationsData?.unread_count ?? 0
  const unreadNotificationsLabel =
    unreadNotificationsCount > 99 ? '99+' : unreadNotificationsCount.toString()
  const recentNotifications = notificationsData?.items.slice(0, 5) ?? []

  const handleNotificationNavigation = (notification: NotificationPreviewItem) => {
    closeProfileMenu()

    if (notification.reservation_id) {
      navigate(`/profile?reservation=${notification.reservation_id}`)
      return
    }

    navigate('/profile')
  }

  return (
    <>
      <header
        className={cn(
          'hidden lg:block fixed top-0 left-0 right-0 z-50 transition-all duration-150',
          isScrolled ? 'bg-white shadow-md text-black' : 'text-white',
          'w-full',
        )}
        style={{
          boxShadow: isScrolled
            ? '0px 4px 6px rgba(0, 0, 0, 0.1), 4px 0px 6px rgba(0, 0, 0, 0.1)'
            : 'none',
        }}
      >
        <div className="w-full px-4 flex">
          <div className="flex-shrink-0 w-24">
            <Link to="/" className="block h-full">
              <img
                src={displayLogo}
                alt="Logo"
                className="w-full h-full object-contain transition-all duration-150"
              />
            </Link>
          </div>
          <div className="flex-grow flex flex-col justify-between py-4">
            <div className="flex items-center justify-between">
              <div className="flex-grow" />
              <h1
                className="text-lg whitespace-nowrap"
                style={{ fontFamily: 'Times New Roman, serif' }}
              >
                ISLAMIC CULTURAL TOURISM
              </h1>
              <div className="flex-grow flex items-center justify-end">
                {isLoggedIn ? (
                  <div ref={profileMenuContainerRef} className="relative">
                    <button
                      className="relative flex items-center gap-2"
                      onClick={toggleProfileMenu}
                      aria-label={
                        unreadNotificationsCount > 0
                          ? `Profile menu with ${unreadNotificationsCount} unread notifications`
                          : 'Profile menu'
                      }
                    >
                      <FaUserCircle className={`w-8 h-8 ${profileIconColor}`} />
                      {unreadNotificationsCount > 0 && (
                        <span className="absolute -right-2 -top-2 flex min-h-[1.15rem] min-w-[1.15rem] items-center justify-center rounded-full border border-white bg-red-600 px-1 text-[10px] font-semibold leading-none text-white shadow-sm">
                          {unreadNotificationsLabel}
                        </span>
                      )}
                    </button>
                    {isProfileMenuVisible && (
                      <div
                        className={cn(
                          'absolute right-0 mt-2 w-[24rem] origin-top-right overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-xl transition-all duration-200 ease-out',
                          isProfileMenuOpen
                            ? 'translate-y-0 scale-100 opacity-100'
                            : 'pointer-events-none -translate-y-2 scale-95 opacity-0'
                        )}
                      >
                        <ul className="border-b border-zinc-100 py-1">
                          {(userRole === 'admin' ||
                            userRole === 'super_admin') && (
                            <li>
                              <Link
                                to="/admin"
                                className="block px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
                                onClick={closeProfileMenu}
                              >
                                Dashboard
                              </Link>
                            </li>
                          )}
                          <li>
                            <Link
                              to="/profile"
                              className="flex items-center justify-between px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
                              onClick={closeProfileMenu}
                            >
                              <span>My Profile</span>
                              {unreadNotificationsCount > 0 && (
                                <span className="rounded-full bg-yellow-100 px-2 py-0.5 text-[11px] font-semibold text-yellow-800">
                                  {unreadNotificationsLabel}
                                </span>
                              )}
                            </Link>
                          </li>
                        </ul>

                        <div className="px-4 py-3">
                          <div className="mb-3 flex items-center justify-between gap-3">
                            <div>
                              <p className="text-sm font-semibold text-zinc-900">
                                Recent Notifications
                              </p>
                              <p className="text-xs text-zinc-500">
                                Open a reservation directly from here.
                              </p>
                            </div>
                            <span className="rounded-full bg-yellow-100 px-2 py-0.5 text-[11px] font-semibold text-yellow-800">
                              {unreadNotificationsCount} unread
                            </span>
                          </div>

                          {recentNotifications.length > 0 ? (
                            <div className="space-y-2">
                              {recentNotifications.map((notification) => (
                                <button
                                  key={notification.id}
                                  type="button"
                                  onClick={() => handleNotificationNavigation(notification)}
                                  className={`w-full rounded-xl border px-3 py-3 text-left transition-colors ${
                                    notification.is_read
                                      ? 'border-zinc-200 bg-zinc-50 hover:bg-zinc-100'
                                      : 'border-yellow-200 bg-yellow-50 hover:bg-yellow-100/70'
                                  }`}
                                >
                                  <div className="flex items-start justify-between gap-3">
                                    <div className="min-w-0">
                                      <p className="truncate text-sm font-semibold text-zinc-900">
                                        {notification.title}
                                      </p>
                                      <p className="mt-1 line-clamp-2 text-xs leading-5 text-zinc-600">
                                        {notification.message}
                                      </p>
                                      <p className="mt-2 text-[11px] text-zinc-400">
                                        {notification.created_at
                                          ? new Date(notification.created_at).toLocaleString()
                                          : 'Just now'}
                                      </p>
                                    </div>
                                    {!notification.is_read && (
                                      <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full bg-yellow-500" />
                                    )}
                                  </div>
                                </button>
                              ))}
                            </div>
                          ) : (
                            <div className="rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-4 text-sm text-zinc-500">
                              No notifications yet.
                            </div>
                          )}
                        </div>

                        <ul className="border-t border-zinc-100 py-1">
                          <li>
                            <button
                              onClick={handleLogout}
                              className="block w-full text-left px-4 py-2 text-sm text-red-600 hover:bg-gray-100"
                            >
                              Logout
                            </button>
                          </li>
                        </ul>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="hidden lg:flex gap-4">
                    <Link to="/auth/login">
                      <Button className="w-24 border border-black text-primary bg-primary-foreground hover:bg-black hover:text-white transition-colors duration-300">
                        Log In
                      </Button>
                    </Link>
                  </div>
                )}
                <BurgerMenu
                  isMenuOpen={isMenuOpen}
                  toggleMenu={toggleMenu}
                  menuItems={navigationItems}
                />
              </div>
            </div>
            <div className="relative flex items-center mt-2">
              <div className="flex-grow h-px bg-current opacity-50" />
            </div>
            <nav className="flex justify-center items-center lg:flex mr-20 lg:justify-center lg:gap-8 pt-4">
              <ul className="flex justify-center lg:justify-start gap-8">
                {navigationItems.map((item) => (
                  <li key={item.label}>
                    <Link
                      to={item.to}
                      className={cn(
                        'text-base tracking-wider transition-colors duration-300',
                        'hover:text-yellow-500 hover:underline',
                      )}
                      style={{ display: 'inline-block' }}
                      onClick={() => {
                        window.scrollTo({
                          top: 0,
                          behavior: 'smooth',
                        })
                      }}
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          </div>
        </div>
      </header>
      <MobNavBar
        isMenuOpen={isMenuOpen}
        toggleMenu={toggleMenu}
        menuItems={navigationItems}
      />
    </>
  )
}
