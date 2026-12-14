import { Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import NamePrompt from './components/NamePrompt'
import Dashboard from './pages/Dashboard'
import Workout from './pages/Workout'
import Shop from './pages/Shop'
import ProgramPage from './pages/Program'
import Admin from './pages/Admin'
import { useProgress } from './lib/progress'

export default function App() {
  const { progress, setPersonName } = useProgress()

  // First run (or after switching person): ask who this device tracks before
  // showing anything, so every page below can rely on the name being set.
  if (!progress.name) {
    return <NamePrompt onSubmit={setPersonName} />
  }

  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/workout" element={<Workout />} />
        <Route path="/shop" element={<Shop />} />
        <Route path="/program" element={<ProgramPage />} />
        <Route path="/admin" element={<Admin />} />
      </Routes>
    </Layout>
  )
}
