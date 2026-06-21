import { useMemo, useState } from 'react'
import {
  LiveKitRoom,
  RoomAudioRenderer,
  StartAudio,
  useConnectionState,
  useTracks,
  VideoTrack,
} from '@livekit/components-react'
import { ConnectionState, TokenSource, Track } from 'livekit-client'
import { Loader2 } from 'lucide-react'

import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Input } from '@/components/ui/input'

import '@livekit/components-styles'

type Credentials = {
  serverUrl: string
  token: string
}

const sandboxId = import.meta.env.VITE_LIVEKIT_SANDBOX_ID

function ConnectionStatus() {
  const state = useConnectionState()

  const label = {
    [ConnectionState.Connected]: 'Connected',
    [ConnectionState.Connecting]: 'Connecting…',
    [ConnectionState.Reconnecting]: 'Reconnecting…',
    [ConnectionState.Disconnected]: 'Disconnected',
    [ConnectionState.SignalReconnecting]: 'Reconnecting signal…',
  }[state]

  const color =
    state === ConnectionState.Connected
      ? 'text-emerald-600'
      : state === ConnectionState.Disconnected
        ? 'text-muted-foreground'
        : 'text-amber-600'

  return <p className={`text-sm font-medium ${color}`}>{label}</p>
}

function RemoteVideo() {
  const tracks = useTracks(
    [Track.Source.Camera, Track.Source.ScreenShare],
    { onlySubscribed: true },
  )

  if (tracks.length === 0) {
    return (
      <div className="flex aspect-video items-center justify-center rounded-lg border border-dashed bg-muted/40">
        <p className="text-sm text-muted-foreground">
          Waiting for publisher video…
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      {tracks.map((trackRef) => (
        <VideoTrack
          key={`${trackRef.participant.identity}-${trackRef.publication.trackSid}`}
          trackRef={trackRef}
          className="aspect-video w-full rounded-lg bg-black object-contain"
        />
      ))}
    </div>
  )
}

function RoomViewer({
  roomName,
  credentials,
  onDisconnect,
}: {
  roomName: string
  credentials: Credentials
  onDisconnect: () => void
}) {
  return (
    <LiveKitRoom
      serverUrl={credentials.serverUrl}
      token={credentials.token}
      connect
      audio={false}
      video={false}
      className="space-y-4"
      onDisconnected={onDisconnect}
    >
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-sm font-medium">Room</p>
          <p className="font-mono text-sm text-muted-foreground">{roomName}</p>
        </div>
        <ConnectionStatus />
      </div>

      <RemoteVideo />
      <RoomAudioRenderer />
      <StartAudio label="Click to enable audio" />

      <Button variant="outline" onClick={onDisconnect}>
        Disconnect
      </Button>
    </LiveKitRoom>
  )
}

function App() {
  const initialRoom = useMemo(() => {
    const params = new URLSearchParams(window.location.search)
    return params.get('room') ?? ''
  }, [])

  const [roomName, setRoomName] = useState(initialRoom)
  const [activeRoom, setActiveRoom] = useState<string | null>(null)
  const [credentials, setCredentials] = useState<Credentials | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [isConnecting, setIsConnecting] = useState(false)

  const handleConnect = async () => {
    const trimmedRoom = roomName.trim()
    if (!trimmedRoom) {
      setError('Enter a room name')
      return
    }

    if (!sandboxId) {
      setError('Set VITE_LIVEKIT_SANDBOX_ID in your .env file')
      return
    }

    setError(null)
    setIsConnecting(true)

    try {
      const tokenSource = TokenSource.sandboxTokenServer(sandboxId)
      const response = await tokenSource.fetch({
        roomName: trimmedRoom,
        participantName: `viewer-${crypto.randomUUID().slice(0, 8)}`,
      })

      setCredentials({
        serverUrl: response.serverUrl,
        token: response.participantToken,
      })
      setActiveRoom(trimmedRoom)
    } catch (connectError) {
      setError(
        connectError instanceof Error
          ? connectError.message
          : 'Failed to connect',
      )
    } finally {
      setIsConnecting(false)
    }
  }

  const handleDisconnect = () => {
    setCredentials(null)
    setActiveRoom(null)
  }

  return (
    <div className="mx-auto flex min-h-svh max-w-3xl items-center p-6">
      <Card className="w-full">
        <CardHeader>
          <CardTitle>LiveKit Viewer</CardTitle>
          <CardDescription>
            Enter the room ID from your publisher to watch the stream.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">
          {!credentials || !activeRoom ? (
            <>
              <div className="space-y-2">
                <label className="text-sm font-medium" htmlFor="room">
                  Room name
                </label>
                <Input
                  id="room"
                  placeholder="paste room id here"
                  value={roomName}
                  onChange={(event) => setRoomName(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      void handleConnect()
                    }
                  }}
                />
              </div>

              {error ? (
                <p className="text-sm text-red-600">{error}</p>
              ) : null}

              <Button
                className="w-full"
                disabled={isConnecting}
                onClick={() => void handleConnect()}
              >
                {isConnecting ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    Connecting
                  </>
                ) : (
                  'Connect'
                )}
              </Button>
            </>
          ) : (
            <RoomViewer
              roomName={activeRoom}
              credentials={credentials}
              onDisconnect={handleDisconnect}
            />
          )}
        </CardContent>
      </Card>
    </div>
  )
}

export default App
