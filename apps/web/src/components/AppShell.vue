<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  Car,
  FileText,
  Film,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Navigation,
  Settings,
  Shield,
  SlidersHorizontal,
  Sun,
  Terminal,
  X,
} from 'lucide-vue-next'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useDevicesQuery, useMeQuery } from '@/api/queries/account'
import { useAuthStore } from '@/stores/auth'
import { usePreferencesStore } from '@/stores/preferences'
import { formatRelativeTime, isDeviceOnline } from '@/lib/format'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const prefs = usePreferencesStore()
const mobileMenuOpen = ref(false)

const { data: me } = useMeQuery()
const { data: devices, isLoading: devicesLoading } = useDevicesQuery()

const activeDongleId = computed(() => {
  const param = route.params.dongleId
  if (typeof param === 'string' && param) return param
  return devices.value?.[0]?.dongle_id ?? ''
})

function selectDevice(dongleId: string) {
  mobileMenuOpen.value = false
  router.push({ name: 'device-dashboard', params: { dongleId } })
}

async function handleSignOut() {
  mobileMenuOpen.value = false
  await auth.logout()
  router.replace({ name: 'login' })
}
</script>

<template>
  <div class="flex min-h-screen bg-background text-foreground">
    <!-- Mobile overlay -->
    <div
      v-if="mobileMenuOpen"
      class="fixed inset-0 z-30 bg-black/60 lg:hidden"
      @click="mobileMenuOpen = false"
    />

    <!-- Sidebar -->
    <aside
      :class="[
        'fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r bg-card transition-transform lg:static lg:translate-x-0',
        mobileMenuOpen ? 'translate-x-0' : '-translate-x-full',
      ]"
    >
      <div class="flex h-14 items-center justify-between border-b px-4">
        <RouterLink to="/" class="flex items-center gap-2 font-semibold tracking-tight">
          <span class="flex h-7 w-7 items-center justify-center rounded-md bg-primary text-primary-foreground text-xs font-bold">
            c
          </span>
          <span>connect</span>
        </RouterLink>
        <Button
          variant="ghost"
          size="icon"
          class="lg:hidden"
          aria-label="Close navigation"
          @click="mobileMenuOpen = false"
        >
          <X class="h-4 w-4" />
        </Button>
      </div>

      <!-- Device switcher -->
      <div class="border-b p-3">
        <p class="mb-2 px-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
          Devices
        </p>
        <div v-if="devicesLoading" class="space-y-2 px-2">
          <Skeleton class="h-9 w-full" />
          <Skeleton class="h-9 w-full" />
        </div>
        <div v-else-if="!devices?.length" class="px-2 py-2 text-xs text-muted-foreground">
          No devices paired yet.
        </div>
        <nav v-else class="space-y-1" aria-label="Devices">
          <button
            v-for="device in devices"
            :key="device.dongle_id"
            type="button"
            :class="[
              'flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-sm transition-colors cursor-pointer',
              activeDongleId === device.dongle_id
                ? 'bg-accent text-accent-foreground font-medium'
                : 'text-muted-foreground hover:bg-accent/60 hover:text-foreground',
            ]"
            @click="selectDevice(device.dongle_id)"
          >
            <span
              :class="[
                'h-2 w-2 shrink-0 rounded-full',
                isDeviceOnline(device.last_athena_ping) ? 'bg-emerald-500' : 'bg-zinc-500',
              ]"
              :title="isDeviceOnline(device.last_athena_ping)
                ? 'Online'
                : `Last ping: ${formatRelativeTime(device.last_athena_ping)}`"
            />
            <div class="min-w-0 flex-1">
              <div class="truncate">
                {{ device.alias || device.dongle_id }}
              </div>
              <div class="truncate font-mono text-[11px] text-muted-foreground">
                {{ device.dongle_id }}
              </div>
            </div>
            <Car class="h-3.5 w-3.5 shrink-0 opacity-60" />
          </button>
        </nav>
      </div>

      <!-- Primary nav -->
      <nav class="flex-1 space-y-1 p-3" aria-label="Main navigation">
        <RouterLink
          :to="activeDongleId ? `/devices/${activeDongleId}` : '/'"
          class="flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-muted-foreground transition-colors hover:bg-accent/60 hover:text-foreground"
          active-class="bg-accent text-accent-foreground font-medium"
          @click="mobileMenuOpen = false"
        >
          <LayoutDashboard class="h-4 w-4" />
          <span>Overview</span>
        </RouterLink>
        <RouterLink
          v-if="activeDongleId"
          :to="`/devices/${activeDongleId}/routes`"
          class="flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-muted-foreground transition-colors hover:bg-accent/60 hover:text-foreground"
          active-class="bg-accent text-accent-foreground font-medium"
          @click="mobileMenuOpen = false"
        >
          <Film class="h-4 w-4" />
          <span>Drives</span>
        </RouterLink>
        <RouterLink
          v-if="activeDongleId"
          :to="`/devices/${activeDongleId}/logs`"
          class="flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-muted-foreground transition-colors hover:bg-accent/60 hover:text-foreground"
          active-class="bg-accent text-accent-foreground font-medium"
          @click="mobileMenuOpen = false"
        >
          <FileText class="h-4 w-4" />
          <span>Logs</span>
        </RouterLink>
        <RouterLink
          v-if="activeDongleId"
          :to="`/devices/${activeDongleId}/athena`"
          class="flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-muted-foreground transition-colors hover:bg-accent/60 hover:text-foreground"
          active-class="bg-accent text-accent-foreground font-medium"
          @click="mobileMenuOpen = false"
        >
          <Terminal class="h-4 w-4" />
          <span>Athena</span>
        </RouterLink>
        <RouterLink
          v-if="activeDongleId"
          :to="`/devices/${activeDongleId}/manage`"
          class="flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-muted-foreground transition-colors hover:bg-accent/60 hover:text-foreground"
          active-class="bg-accent text-accent-foreground font-medium"
          @click="mobileMenuOpen = false"
        >
          <SlidersHorizontal class="h-4 w-4" />
          <span>Device</span>
        </RouterLink>
        <RouterLink
          v-if="activeDongleId"
          :to="`/devices/${activeDongleId}/navigation`"
          class="flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-muted-foreground transition-colors hover:bg-accent/60 hover:text-foreground"
          active-class="bg-accent text-accent-foreground font-medium"
          @click="mobileMenuOpen = false"
        >
          <Navigation class="h-4 w-4" />
          <span>Navigation</span>
        </RouterLink>
        <RouterLink
          v-if="me?.superuser"
          to="/admin"
          class="flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-muted-foreground transition-colors hover:bg-accent/60 hover:text-foreground"
          active-class="bg-accent text-accent-foreground font-medium"
          @click="mobileMenuOpen = false"
        >
          <Shield class="h-4 w-4" />
          <span>Admin</span>
        </RouterLink>
        <RouterLink
          to="/jwt"
          class="flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-muted-foreground transition-colors hover:bg-accent/60 hover:text-foreground"
          active-class="bg-accent text-accent-foreground font-medium"
          @click="mobileMenuOpen = false"
        >
          <KeyRound class="h-4 w-4" />
          <span>API JWT</span>
        </RouterLink>
        <RouterLink
          to="/settings"
          class="flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-muted-foreground transition-colors hover:bg-accent/60 hover:text-foreground"
          active-class="bg-accent text-accent-foreground font-medium"
          @click="mobileMenuOpen = false"
        >
          <Settings class="h-4 w-4" />
          <span>Settings</span>
        </RouterLink>
      </nav>

      <!-- Account footer -->
      <div class="border-t p-3">
        <div class="mb-2 flex items-center justify-between gap-2 px-2">
          <div class="min-w-0">
            <p class="truncate text-xs font-medium text-foreground">
              {{ me?.email || 'Signed in' }}
            </p>
            <p v-if="me?.superuser" class="text-[11px] text-amber-500">
              Superuser
            </p>
          </div>
          <Button
            variant="ghost"
            size="icon"
            class="h-8 w-8 shrink-0"
            :aria-label="prefs.isDark ? 'Switch to light theme' : 'Switch to dark theme'"
            @click="prefs.toggleTheme()"
          >
            <Sun v-if="prefs.isDark" class="h-4 w-4" />
            <Moon v-else class="h-4 w-4" />
          </Button>
        </div>
        <Button
          variant="ghost"
          size="sm"
          class="w-full justify-start text-muted-foreground hover:text-foreground"
          @click="handleSignOut"
        >
          <LogOut class="h-4 w-4" />
          <span>Sign out</span>
        </Button>
      </div>
    </aside>

    <!-- Main content -->
    <div class="flex min-w-0 flex-1 flex-col">
      <header class="flex h-14 items-center gap-3 border-b bg-background/80 px-4 backdrop-blur lg:hidden">
        <Button
          variant="ghost"
          size="icon"
          aria-label="Open navigation"
          @click="mobileMenuOpen = true"
        >
          <Menu class="h-5 w-5" />
        </Button>
        <span class="font-semibold tracking-tight">connect</span>
      </header>
      <main class="flex-1 p-4 sm:p-6">
        <div class="mx-auto max-w-6xl">
          <RouterView />
        </div>
      </main>
    </div>
  </div>
</template>
