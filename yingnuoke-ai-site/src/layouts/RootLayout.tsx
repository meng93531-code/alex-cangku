import { Outlet } from 'react-router-dom'
import BackToTop from '../components/BackToTop'
import Footer from '../components/Footer'
import Header from '../components/Header'
import InteractionLayer from '../components/InteractionLayer'
import RouteTransition from '../components/RouteTransition'
import ScrollToTop from '../components/ScrollToTop'

export default function RootLayout() {
  return (
    <div className="relative flex min-h-screen flex-col overflow-x-hidden bg-ink-950">
      <ScrollToTop />
      <InteractionLayer />
      <Header />
      <main className="flex-1">
        <RouteTransition>
          <Outlet />
        </RouteTransition>
      </main>
      <Footer />
      <BackToTop />
    </div>
  )
}
