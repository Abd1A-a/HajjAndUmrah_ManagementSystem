import { Menu } from 'lucide-react'
import { FaUserCircle } from 'react-icons/fa'
import { Link, useNavigate } from 'react-router-dom'
import axios from 'axios'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet'
import { Sidebar } from './Sidebar'
import { useQuery } from '@tanstack/react-query'

interface NotificationsBadgePayload {
  items: unknown[]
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

export function Header() {
  const navigate = useNavigate()
  const token = localStorage.getItem('token')
  const { data: notificationsData } = useQuery<NotificationsBadgePayload, Error>({
    queryKey: NOTIFICATIONS_QUERY_KEY,
    queryFn: () => fetchNotificationsBadge(token as string),
    enabled: !!token,
    staleTime: 20_000,
    refetchOnWindowFocus: true,
  })
  const unreadNotificationsCount = notificationsData?.unread_count ?? 0
  const unreadNotificationsLabel =
    unreadNotificationsCount > 99 ? '99+' : unreadNotificationsCount.toString()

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
      navigate('/auth/login')
    } catch (error) {
      console.error('Logout failed:', error)
    }
  }

  return (
    <header className="sticky top-0 z-15 border-b bg-background">
      <div className="flex h-16 items-center gap-4 px-4 md:px-6">
        <Sheet>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon" className="md:hidden">
              <Menu className="h-5 w-5" />
              <span className="sr-only">Toggle navigation menu</span>
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="w-64 p-0">
            <Sidebar />
          </SheetContent>
        </Sheet>
        <div className="flex flex-1 items-center justify-end gap-4">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                className="relative h-9 w-9 rounded-full"
                aria-label={
                  unreadNotificationsCount > 0
                    ? `Profile menu with ${unreadNotificationsCount} unread notifications`
                    : 'Profile menu'
                }
              >
                <FaUserCircle className="h-8 w-8 text-black" />
                {unreadNotificationsCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex min-h-[1.1rem] min-w-[1.1rem] items-center justify-center rounded-full border border-white bg-red-600 px-1 text-[10px] font-semibold leading-none text-white shadow-sm">
                    {unreadNotificationsLabel}
                  </span>
                )}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-40">
              <DropdownMenuItem className="p-0">
                <Link 
                  to="/admin" 
                  className="w-full px-2 py-1.5 cursor-pointer hover:text-yellow-600 transition-colors"
                >
                  Dashboard
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem className="p-0">
                <Link 
                  to="/profile" 
                  className="flex w-full items-center justify-between px-2 py-1.5 cursor-pointer hover:text-yellow-600 transition-colors"
                >
                  <span>Show Profile</span>
                  {unreadNotificationsCount > 0 && (
                    <span className="rounded-full bg-yellow-100 px-2 py-0.5 text-[11px] font-semibold text-yellow-800">
                      {unreadNotificationsLabel}
                    </span>
                  )}
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem 
                onClick={handleLogout}
                className="cursor-pointer text-red-600 hover:text-red-600 hover:bg-red-50 transition-colors"
              >
                Logout
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </header>
  )
}
