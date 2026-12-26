<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import { Power, RefreshCw, Terminal } from 'lucide-vue-next'
import { ConfirmDialog } from '@/components/ui/alert-dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useDevicesQuery } from '@/api/queries/account'
import { useAthenaOfflineQueueQuery, useAthenaRpcMutation } from '@/api/queries/ops'
import { formatRelativeTime, isDeviceOnline } from '@/lib/format'

const route = useRoute()
const { data: devices } = useDevicesQuery()

const dongleId = computed(() => {
  const p = route.params.dongleId
  return typeof p === 'string' && p ? p : (devices.value?.[0]?.dongle_id ?? '')
})
const activeDevice = computed(() => devices.value?.find((d) => d.dongle_id === dongleId.value) ?? null)
const isOwner = computed(() => Boolean(activeDevice.value?.is_owner))
const online = computed(() => isDeviceOnline(activeDevice.value?.last_athena_ping))

const { data: offlineQueue, refetch: refetchQueue } = useAthenaOfflineQueueQuery(dongleId)
const rpcMutation = useAthenaRpcMutation()

const lastOutput = ref<string>('')
const lastMethod = ref<string>('')
const wasQueued = ref(false)
const rpcError = ref('')
const rebootOpen = ref(false)

const RPC_METHODS = [
  { method: 'getVersion', label: 'Get Version' },
  { method: 'getNetworks', label: 'Get Networks' },
  { method: 'getSimInfo', label: 'Get SIM Info' },
  { method: 'getNetworkType', label: 'Network Type' },
  { method: 'getNetworkMetered', label: 'Network Metered' },
  { method: 'getPublicKey', label: 'Public Key' },
  { method: 'getSshAuthorizedKeys', label: 'SSH Keys' },
  { method: 'listUploadQueue', label: 'Upload Queue' },
  { method: 'takeSnapshot', label: 'Take Snapshot' },
]

async function invoke(method: string) {
  if (!isOwner.value || !dongleId.value) return
  rpcError.value = ''
  wasQueued.value = false
  lastMethod.value = method
  try {
    const res = await rpcMutation.mutateAsync({ dongleId: dongleId.value, method })
    wasQueued.value = res.queued
    lastOutput.value = JSON.stringify(res.raw, null, 2)
  } catch (err) {
    rpcError.value = err instanceof Error ? err.message : 'Athena RPC failed.'
  }
}
</script>

<template>
  <div class="space-y-6">
    <div class="flex flex-wrap items-start justify-between gap-4">
      <div>
        <h1 class="text-2xl font-semibold tracking-tight">Athena</h1>
        <p class="font-mono text-xs text-muted-foreground">
          {{ dongleId || 'Select a device' }}
          <span v-if="activeDevice" class="mx-1.5">·</span>
          <span v-if="activeDevice" class="font-sans">
            Last ping: {{ formatRelativeTime(activeDevice.last_athena_ping) }}
          </span>
        </p>
      </div>
      <Badge :variant="online ? 'success' : 'secondary'">
        {{ online ? 'Online' : 'Offline — commands may queue' }}
      </Badge>
    </div>

    <div
      v-if="!isOwner"
      class="rounded-md border bg-muted/50 px-4 py-3 text-sm text-muted-foreground"
    >
      Read-only shared access: only the device owner can invoke Athena RPC commands.
    </div>

    <Card>
      <CardHeader>
        <div class="flex items-center gap-2">
          <Terminal class="h-4 w-4 text-muted-foreground" />
          <CardTitle class="text-base">Remote RPC Commands</CardTitle>
        </div>
        <CardDescription>
          Send JSON-RPC commands directly to the device via Athena.
        </CardDescription>
      </CardHeader>
      <CardContent class="space-y-4">
        <div class="flex flex-wrap gap-2">
          <Button
            v-for="item in RPC_METHODS"
            :key="item.method"
            size="sm"
            variant="outline"
            :disabled="!isOwner || rpcMutation.isPending.value"
            @click="invoke(item.method)"
          >
            {{ item.label }}
          </Button>
          <Button
            size="sm"
            variant="destructive"
            :disabled="!isOwner || rpcMutation.isPending.value"
            @click="rebootOpen = true"
          >
            <Power class="h-3.5 w-3.5" />
            <span>Reboot</span>
          </Button>
        </div>

        <p v-if="rpcError" class="text-sm text-destructive">{{ rpcError }}</p>
        <p v-if="wasQueued" class="text-sm text-amber-500">
          Device is offline — message was queued for delivery when it reconnects.
        </p>

        <div v-if="lastOutput" class="space-y-1.5">
          <p class="font-mono text-xs text-muted-foreground">Response ({{ lastMethod }})</p>
          <pre class="max-h-80 overflow-auto rounded-md border bg-muted/40 p-3 font-mono text-xs whitespace-pre-wrap break-all">{{ lastOutput }}</pre>
        </div>
      </CardContent>
    </Card>

    <Card>
      <CardHeader class="flex flex-row items-center justify-between space-y-0">
        <div>
          <CardTitle class="text-base">Offline Queue</CardTitle>
          <CardDescription>
            Pending commands waiting for the device to reconnect.
          </CardDescription>
        </div>
        <Button size="icon" variant="ghost" aria-label="Refresh offline queue" @click="refetchQueue()">
          <RefreshCw class="h-4 w-4" />
        </Button>
      </CardHeader>
      <CardContent>
        <pre
          v-if="offlineQueue?.length"
          class="max-h-60 overflow-auto rounded-md border bg-muted/40 p-3 font-mono text-xs whitespace-pre-wrap break-all"
        >{{ JSON.stringify(offlineQueue, null, 2) }}</pre>
        <p v-else class="text-sm text-muted-foreground">No queued commands.</p>
      </CardContent>
    </Card>

    <ConfirmDialog
      v-model:open="rebootOpen"
      title="Reboot device?"
      description="This sends an Athena reboot command to the device. If offline, it will be queued."
      confirm-label="Reboot"
      destructive
      @confirm="invoke('reboot')"
    />
  </div>
</template>
