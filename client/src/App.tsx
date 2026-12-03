import { LiveAnnouncerProvider } from './features/announcer/LiveAnnouncer'
import { ChatPage } from './features/chat/components/ChatPage'

function App() {
  return (
    <LiveAnnouncerProvider>
      <ChatPage />
    </LiveAnnouncerProvider>
  )
}

export default App
