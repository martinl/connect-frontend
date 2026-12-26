<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import { MapPin, Navigation, Send, Star, Trash2 } from 'lucide-vue-next'
import { ConfirmDialog } from '@/components/ui/alert-dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import MapView from '@/components/MapView.vue'
import { useDevicesQuery } from '@/api/queries/account'
import {
  useClearDestinationMutation,
  useDeleteNavLocationMutation,
  useNavLocationsQuery,
  useNextDestinationQuery,
  useSaveNavLocationMutation,
  useSetDestinationMutation,
  useSetFavoriteLocationMutation,
  type NavigationDestination,
} from '@/api/queries/navigation'
import { isValidLatLng } from '@/lib/validation'

const route = useRoute()
const { data: devices } = useDevicesQuery()

const dongleId = computed(() => {
  const p = route.params.dongleId
  return typeof p === 'string' && p ? p : (devices.value?.[0]?.dongle_id ?? '')
})
const activeDevice = computed(() => devices.value?.find((d) => d.dongle_id === dongleId.value) ?? null)
const isOwner = computed(() => Boolean(activeDevice.value?.is_owner))

const { data: locations } = useNavLocationsQuery(dongleId)
const { data: nextDest } = useNextDestinationQuery(dongleId)

const saveMutation = useSaveNavLocationMutation()
const deleteMutation = useDeleteNavLocationMutation()
const favoriteMutation = useSetFavoriteLocationMutation()
const setDestMutation = useSetDestinationMutation()
const clearDestMutation = useClearDestinationMutation()

const placeName = ref('')
const placeDetails = ref('')
const latInput = ref('')
const lngInput = ref('')
const formError = ref('')
const statusMsg = ref('')
const deleteId = ref<string | null>(null)
const deleteOpen = ref(false)

const previewCenter = computed(() => {
  const lat = Number(latInput.value)
  const lng = Number(lngInput.value)
  if (isValidLatLng(lat, lng)) return { lat, lng }
  if (nextDest.value && isValidLatLng(nextDest.value.latitude, nextDest.value.longitude)) {
    return { lat: nextDest.value.latitude, lng: nextDest.value.longitude }
  }
  return null
})

function validateForm(): NavigationDestination | null {
  formError.value = ''
  const lat = Number(latInput.value)
  const lng = Number(lngInput.value)
  if (!placeName.value.trim()) {
    formError.value = 'Place name is required.'
    return null
  }
  if (!isValidLatLng(lat, lng)) {
    formError.value = 'Latitude must be -90..90 and longitude -180..180.'
    return null
  }
  return {
    place_name: placeName.value.trim(),
    place_details: placeDetails.value.trim(),
    latitude: lat,
    longitude: lng,
  }
}

async function handleSaveLocation() {
  const dest = validateForm()
  if (!dest) return
  statusMsg.value = ''
  try {
    await saveMutation.mutateAsync({
      dongleId: dongleId.value,
      location: { ...dest, save_type: 'favorite', label: dest.place_name },
    })
    statusMsg.value = 'Saved location.'
  } catch (err) {
    formError.value = err instanceof Error ? err.message : 'Unable to save location.'
  }
}

async function handleSendDestination(dest?: NavigationDestination) {
  const target = dest ?? validateForm()
  if (!target) return
  statusMsg.value = ''
  formError.value = ''
  try {
    const res = await setDestMutation.mutateAsync({ dongleId: dongleId.value, destination: target })
    statusMsg.value = res.saved_next
      ? 'Device offline — destination queued for when it reconnects.'
      : 'Destination sent to device.'
  } catch (err) {
    formError.value = err instanceof Error ? err.message : 'Unable to send destination.'
  }
}

async function handleClearDestination() {
  statusMsg.value = ''
  try {
    await clearDestMutation.mutateAsync(dongleId.value)
    statusMsg.value = 'Destination cleared.'
  } catch (err) {
    formError.value = err instanceof Error ? err.message : 'Unable to clear destination.'
  }
}

async function handleFavorite(id: string, label: string) {
  try {
    await favoriteMutation.mutateAsync({ dongleId: dongleId.value, id, label })
  } catch (err) {
    formError.value = err instanceof Error ? err.message : 'Unable to mark favorite.'
  }
}

function promptDelete(id: string) {
  deleteId.value = id
  deleteOpen.value = true
}

async function confirmDelete() {
  if (!deleteId.value) return
  try {
    await deleteMutation.mutateAsync({ dongleId: dongleId.value, id: deleteId.value })
  } finally {
    deleteId.value = null
  }
}
</script>

<template>
  <div class="space-y-6">
    <div>
      <h1 class="text-2xl font-semibold tracking-tight">Navigation</h1>
      <p class="font-mono text-xs text-muted-foreground">{{ dongleId || 'Select a device' }}</p>
    </div>

    <div
      v-if="!isOwner"
      class="rounded-md border bg-muted/50 px-4 py-3 text-sm text-muted-foreground"
    >
      Read-only shared access: only the device owner can manage or send destinations.
    </div>

    <!-- Active / pending next destination -->
    <Card>
      <CardHeader class="flex flex-row items-start justify-between gap-4 space-y-0">
        <div>
          <div class="flex items-center gap-2">
            <Navigation class="h-4 w-4 text-muted-foreground" />
            <CardTitle class="text-base">Active / Queued Destination</CardTitle>
          </div>
          <CardDescription v-if="nextDest">
            {{ nextDest.place_name }} — {{ nextDest.place_details }}
          </CardDescription>
          <CardDescription v-else>No pending navigation destination.</CardDescription>
        </div>
        <Button
          v-if="isOwner && nextDest"
          variant="outline"
          size="sm"
          :disabled="clearDestMutation.isPending.value"
          @click="handleClearDestination"
        >
          Clear
        </Button>
      </CardHeader>
    </Card>

    <div class="grid gap-4 lg:grid-cols-2">
      <!-- Form -->
      <Card v-if="isOwner">
        <CardHeader>
          <CardTitle class="text-base">Send or Save Destination</CardTitle>
        </CardHeader>
        <CardContent class="space-y-3">
          <div class="space-y-1.5">
            <Label for="nav-name">Place name</Label>
            <Input id="nav-name" v-model="placeName" placeholder="Home" />
          </div>
          <div class="space-y-1.5">
            <Label for="nav-details">Address details</Label>
            <Input id="nav-details" v-model="placeDetails" placeholder="Tallinn, Estonia" />
          </div>
          <div class="grid grid-cols-2 gap-3">
            <div class="space-y-1.5">
              <Label for="nav-lat">Latitude</Label>
              <Input id="nav-lat" v-model="latInput" placeholder="59.4370" class="font-mono text-xs" />
            </div>
            <div class="space-y-1.5">
              <Label for="nav-lng">Longitude</Label>
              <Input id="nav-lng" v-model="lngInput" placeholder="24.7536" class="font-mono text-xs" />
            </div>
          </div>

          <p v-if="formError" class="text-xs text-destructive">{{ formError }}</p>
          <p v-if="statusMsg" class="text-xs text-emerald-500">{{ statusMsg }}</p>

          <div class="flex flex-wrap gap-2 pt-1">
            <Button size="sm" :disabled="setDestMutation.isPending.value" @click="handleSendDestination()">
              <Send class="h-4 w-4" />
              <span>Send to device</span>
            </Button>
            <Button
              size="sm"
              variant="outline"
              :disabled="saveMutation.isPending.value"
              @click="handleSaveLocation"
            >
              <Star class="h-4 w-4" />
              <span>Save location</span>
            </Button>
          </div>
        </CardContent>
      </Card>

      <!-- Map preview -->
      <Card>
        <CardHeader class="pb-2">
          <CardTitle class="text-base">Preview</CardTitle>
        </CardHeader>
        <CardContent>
          <div v-if="previewCenter" class="h-[260px]">
            <MapView :center="previewCenter" />
          </div>
          <p v-else class="flex h-[260px] items-center justify-center rounded-lg border bg-muted/40 text-sm text-muted-foreground">
            Enter coordinates to preview on the map.
          </p>
        </CardContent>
      </Card>
    </div>

    <!-- Saved locations -->
    <Card>
      <CardHeader>
        <div class="flex items-center gap-2">
          <MapPin class="h-4 w-4 text-muted-foreground" />
          <CardTitle class="text-base">Saved Locations</CardTitle>
        </div>
      </CardHeader>
      <CardContent class="divide-y p-0">
        <div
          v-for="loc in locations || []"
          :key="loc.id"
          class="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm"
        >
          <div class="min-w-0">
            <div class="flex items-center gap-2">
              <span class="font-medium">{{ loc.label || loc.place_name }}</span>
              <Badge variant="outline" class="text-[10px] capitalize">{{ loc.save_type }}</Badge>
            </div>
            <p class="truncate text-xs text-muted-foreground">{{ loc.place_details }}</p>
          </div>
          <div v-if="isOwner" class="flex items-center gap-1">
            <Button
              variant="ghost"
              size="sm"
              @click="handleSendDestination({
                place_name: loc.place_name,
                place_details: loc.place_details,
                latitude: loc.latitude,
                longitude: loc.longitude,
              })"
            >
              <Send class="h-4 w-4" />
              <span>Send</span>
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Mark as favorite"
              @click="handleFavorite(loc.id, loc.label || loc.place_name)"
            >
              <Star class="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Delete saved location"
              @click="promptDelete(loc.id)"
            >
              <Trash2 class="h-4 w-4 text-muted-foreground hover:text-destructive" />
            </Button>
          </div>
        </div>
        <p v-if="!locations?.length" class="p-4 text-sm text-muted-foreground">No saved locations yet.</p>
      </CardContent>
    </Card>

    <ConfirmDialog
      v-model:open="deleteOpen"
      title="Delete saved location?"
      description="Remove this location from the device's saved navigation list."
      confirm-label="Delete"
      destructive
      @confirm="confirmDelete"
    />
  </div>
</template>
