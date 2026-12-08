import { Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import Dashboard from './pages/Dashboard'
import Workout from './pages/Workout'
import Shop from './pages/Shop'
import ProgramPage from './pages/Program'
import Admin from './pages/Admin'

export default function App() {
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
