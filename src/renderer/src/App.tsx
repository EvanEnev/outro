import { HashRouter, Route, Routes, useLocation, useNavigationType } from 'react-router-dom'
import Home from '@renderer/pages/Home'
import { useLayoutEffect } from 'react'
import Layout from '@renderer/components/global/layout'
import { Toaster } from '@renderer/components/ui/toast'
import Details from '@renderer/pages/Details'
import Catalog from '@renderer/pages/Catalog'
import Collections from '@renderer/pages/Collections'
import Franchise from '@renderer/pages/Franchise'
import Favorites from '@renderer/pages/Favorites'
import Watched from '@renderer/pages/Watched'
import Settings from '@renderer/pages/Settings'
import SearchPage from '@renderer/pages/SearchPage'
import Person from '@renderer/pages/Person'
import NotFound from '@renderer/pages/NotFound'
import Pick from '@renderer/pages/Pick'
import Questions from '@renderer/pages/Questions'
import Cards from '@renderer/pages/Cards'

const positions = new Map<string, number>()

function ScrollPosition(): null {
  const { key, state } = useLocation()
  const type = useNavigationType()
  useLayoutEffect(() => {
    const save = (): void => void positions.set(key, window.scrollY)
    if (type === 'REPLACE' && state?.keepScroll) save()
    else window.scrollTo(0, type === 'POP' ? (positions.get(key) ?? 0) : 0)
    window.addEventListener('scroll', save, { passive: true })
    return () => window.removeEventListener('scroll', save)
  }, [key, type, state])
  return null
}

function App(): React.JSX.Element {
  return (
    <HashRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<Home />} />
          <Route path="/movies" element={<Catalog key="movie" type="movie" />} />
          <Route path="/tv" element={<Catalog key="tv" type="tv" />} />
          <Route path="/anime" element={<Catalog key="anime" type="tv" anime />} />
          <Route path="/favorites" element={<Favorites />} />
          <Route path="/watched" element={<Watched />} />
          <Route path="/search" element={<SearchPage />} />
          <Route path="/pick" element={<Pick />} />
          <Route path="/pick/questions" element={<Questions />} />
          <Route path="/pick/cards" element={<Cards />} />
          <Route path="/movie/:id" element={<Details type="movie" />} />
          <Route path="/tv/:id" element={<Details type="tv" />} />
          <Route path="/person/:id" element={<Person />} />
          <Route path="/studio/:id" element={<Catalog type="movie" />} />
          <Route path="/collections" element={<Collections />} />
          <Route path="/theme/:theme" element={<Catalog type="movie" />} />
          <Route path="/service/:service" element={<Catalog type="tv" />} />
          <Route path="/franchise/:id" element={<Franchise />} />
          <Route path="/settings/:section?" element={<Settings />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
      <ScrollPosition />
      <Toaster />
    </HashRouter>
  )
}

export default App
