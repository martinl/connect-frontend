<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Flame, ShieldAlert, Trash2, UserPlus, Users } from 'lucide-vue-next'
import { ConfirmDialog } from '@/components/ui/alert-dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useDevicesQuery } from '@/api/queries/account'
import {
  useAddDeviceUserMutation,
  useDeleteDeviceDataMutation,
  useDeviceUsersQuery,
  useRemoveDeviceUserMutation,
  useToggleFirehoseMutation,
  useUnpairDeviceMutation,
} from '@/api/queries/ops'
import { isValidEmail } from '@/lib/validation'

const route = useRoute()
const router = useRouter()
const { data: devices } = useDevicesQuery()

const dongleId = computed(() => {
  const p = route.params.dongleId
  return typeof p === 'string' && p ? p : (devices.value?.[0]?.dongle_id ?? '')
})
const activeDevice = computed(() => devices.value?.find((d) => d.dongle_id === dongleId.value) ?? null)
const isOwner = computed(() => Boolean(activeDevice.value?.is_owner))

const { data: users } = useDeviceUsersQuery(dongleId)
const addUserMutation = useAddDeviceUserMutation()
const removeUserMutation = useRemoveDeviceUserMutation()
const firehoseMutation = useToggleFirehoseMutation()
const unpairMutation = useUnpairDeviceMutation()
const deleteDataMutation = useDeleteDeviceDataMutation()

const newEmail = ref('')
const userError = ref('')
const removeTarget = ref<string | null>(null)
const removeOpen = ref(false)
const firehoseEnabled = ref(false)
const firehoseMsg = ref('')
const unpairOpen = ref(false)
const deleteConfirmInput = ref('')
const dangerError = ref('')

async function handleAddUser() {
  userError.value = ''
  const email = newEmail.value.trim()
  if (!isValidEmail(email)) {
    userError.value = 'Please enter a valid email address.'
    return
  }
  try {
    await addUserMutation.mutateAsync({ dongleId: dongleId.value, email })
    newEmail.value = ''
  } catch (err) {
    userError.value = err instanceof Error ? err.message : 'Unable to add user.'
  }
}

function promptRemoveUser(email: string) {
  removeTarget.value = email
  removeOpen.value = true
}

async function confirmRemoveUser() {
  if (!removeTarget.value) return
  try {
    await removeUserMutation.mutateAsync({ dongleId: dongleId.value, email: removeTarget.value })
  } catch (err) {
    userError.value = err instanceof Error ? err.message : 'Unable to remove user.'
  } finally {
    removeTarget.value = null
  }
}

async function handleFirehose(next: boolean) {
  firehoseMsg.value = ''
  try {
    await firehoseMutation.mutateAsync({ dongleId: dongleId.value, firehose: next })
    firehoseEnabled.value = next
    firehoseMsg.value = `Firehose ${next ? 'enabled' : 'disabled'}.`
  } catch (err) {
    firehoseMsg.value = err instanceof Error ? err.message : 'Could not update firehose.'
  }
}

async function confirmUnpair() {
  dangerError.value = ''
  try {
    await unpairMutation.mutateAsync(dongleId.value)
    router.replace('/')
  } catch (err) {
    dangerError.value = err instanceof Error ? err.message : 'Could not unpair device.'
  }
}

async function handleDeleteAllData() {
  dangerError.value = ''
  if (deleteConfirmInput.value.trim() !== dongleId.value) return
  try {
    await deleteDataMutation.mutateAsync(dongleId.value)
    deleteConfirmInput.value = ''
    router.replace({ name: 'device-routes', params: { dongleId: dongleId.value } })
  } catch (err) {
    dangerError.value = err instanceof Error ? err.message : 'Could not delete device data.'
  }
}
</script>

<template>
  <div class="max-w-3xl space-y-6">
    <div>
      <h1 class="text-2xl font-semibold tracking-tight">Device Management</h1>
      <p class="font-mono text-xs text-muted-foreground">{{ dongleId || 'Select a device' }}</p>
    </div>

    <div
      v-if="!isOwner"
      class="rounded-md border bg-muted/50 px-4 py-3 text-sm text-muted-foreground"
    >
      Read-only shared access: only the device owner can modify users, firehose, or danger-zone actions.
    </div>

    <!-- Shared users -->
    <Card>
      <CardHeader>
        <div class="flex items-center gap-2">
          <Users class="h-4 w-4 text-muted-foreground" />
          <CardTitle class="text-base">Shared Users</CardTitle>
        </div>
        <CardDescription>Grant or revoke read access to this device by email.</CardDescription>
      </CardHeader>
      <CardContent class="space-y-4">
        <form v-if="isOwner" class="flex flex-wrap gap-2" @submit.prevent="handleAddUser">
          <Input
            v-model="newEmail"
            type="email"
            placeholder="user@example.com"
            class="max-w-xs"
            aria-label="User email"
          />
          <Button type="submit" size="sm" :disabled="addUserMutation.isPending.value">
            <UserPlus class="h-4 w-4" />
            <span>Add user</span>
          </Button>
        </form>
        <p v-if="userError" class="text-xs text-destructive">{{ userError }}</p>

        <div v-if="users?.length" class="divide-y rounded-md border">
          <div
            v-for="u in users"
            :key="u.email"
            class="flex items-center justify-between gap-3 px-3 py-2.5 text-sm"
          >
            <div class="min-w-0">
              <p class="truncate">{{ u.email }}</p>
              <Badge variant="outline" class="mt-0.5 text-[10px] capitalize">
                {{ u.permission }}
              </Badge>
            </div>
            <Button
              v-if="isOwner"
              variant="ghost"
              size="icon"
              aria-label="Revoke access"
              @click="promptRemoveUser(u.email)"
            >
              <Trash2 class="h-4 w-4 text-muted-foreground hover:text-destructive" />
            </Button>
          </div>
        </div>
        <p v-else class="text-sm text-muted-foreground">No shared users.</p>
      </CardContent>
    </Card>

    <!-- Firehose toggle -->
    <Card v-if="isOwner">
      <CardHeader>
        <div class="flex items-center gap-2">
          <Flame class="h-4 w-4 text-muted-foreground" />
          <CardTitle class="text-base">Firehose Mode</CardTitle>
        </div>
        <CardDescription>Toggle high-volume telemetry uploads for this device.</CardDescription>
      </CardHeader>
      <CardContent class="flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          :variant="firehoseEnabled ? 'default' : 'outline'"
          :disabled="firehoseMutation.isPending.value"
          @click="handleFirehose(true)"
        >
          Enable
        </Button>
        <Button
          size="sm"
          :variant="!firehoseEnabled ? 'secondary' : 'outline'"
          :disabled="firehoseMutation.isPending.value"
          @click="handleFirehose(false)"
        >
          Disable
        </Button>
        <span v-if="firehoseMsg" class="text-xs text-muted-foreground">{{ firehoseMsg }}</span>
      </CardContent>
    </Card>

    <!-- Danger Zone -->
    <Card v-if="isOwner" class="border-destructive/50">
      <CardHeader>
        <div class="flex items-center gap-2 text-destructive">
          <ShieldAlert class="h-4 w-4" />
          <CardTitle class="text-base">Danger Zone</CardTitle>
        </div>
        <CardDescription>Irreversible device actions. Proceed with caution.</CardDescription>
      </CardHeader>
      <CardContent class="space-y-6">
        <p v-if="dangerError" class="text-sm text-destructive">{{ dangerError }}</p>

        <div class="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p class="text-sm font-medium">Unpair device</p>
            <p class="text-xs text-muted-foreground">Remove ownership link between your account and this device.</p>
          </div>
          <Button variant="destructive" size="sm" @click="unpairOpen = true">Unpair</Button>
        </div>

        <div class="space-y-3 border-t pt-4">
          <div>
            <p class="text-sm font-medium">Delete all device data</p>
            <p class="text-xs text-muted-foreground">
              Permanently deletes all routes, videos, and logs for <code class="font-mono">{{ dongleId }}</code>.
            </p>
          </div>
          <div class="space-y-1.5">
            <Label for="confirm-dongle-id">Type <code class="font-mono">{{ dongleId }}</code> to confirm</Label>
            <div class="flex flex-wrap gap-2">
              <Input
                id="confirm-dongle-id"
                v-model="deleteConfirmInput"
                class="max-w-xs font-mono text-xs"
                autocomplete="off"
                :placeholder="dongleId"
              />
              <Button
                variant="destructive"
                size="sm"
                :disabled="deleteConfirmInput.trim() !== dongleId || deleteDataMutation.isPending.value"
                @click="handleDeleteAllData"
              >
                Delete all data
              </Button>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>

    <ConfirmDialog
      v-model:open="removeOpen"
      title="Revoke device access?"
      :description="`Remove shared access for ${removeTarget || ''}?`"
      confirm-label="Revoke"
      destructive
      @confirm="confirmRemoveUser"
    />

    <ConfirmDialog
      v-model:open="unpairOpen"
      title="Unpair device?"
      description="This will unpair the device from your account."
      confirm-label="Unpair"
      destructive
      @confirm="confirmUnpair"
    />
  </div>
</template>
