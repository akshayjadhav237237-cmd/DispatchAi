import { useEffect, useState } from 'react'
import { io, Socket } from 'socket.io-client'

const SOCKET_URL = process.env.NEXT_PUBLIC_SOCKET_URL || 'http://localhost:4000'
let socket: Socket | null = null

function getSocket(): Socket {
  if (!socket) {
    socket = io(SOCKET_URL, {
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 2000,
      timeout: 10000,
    })
  }
  return socket
}

export function useSocket() {
  const [isConnected, setIsConnected] = useState(false)
  useEffect(() => {
    const s = getSocket()
    const onConnect = () => setIsConnected(true)
    const onDisconnect = () => setIsConnected(false)
    s.on('connect', onConnect)
    s.on('disconnect', onDisconnect)
    if (s.connected) setIsConnected(true)
    return () => {
      s.off('connect', onConnect)
      s.off('disconnect', onDisconnect)
    }
  }, [])
  return { socket: getSocket(), isConnected }
}
