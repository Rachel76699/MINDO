import { BrowserRouter, Route, Routes } from 'react-router'
import { AuthProvider } from './components/AuthProvider'
import { Layout } from './components/Layout'
import { supabase } from './lib/supabase'
import { Admin } from './pages/Admin'
import { EditProject } from './pages/EditProject'
import { Home } from './pages/Home'
import { Landing } from './pages/Landing'
import { Login } from './pages/Login'
import { NewProject } from './pages/NewProject'
import { NotFound } from './pages/NotFound'
import { Project } from './pages/Project'
import { Projects } from './pages/Projects'
import { Settings } from './pages/Settings'

export function App() {
  if (!supabase) {
    return (
      <p role="alert" className="p-8 text-center">
        חסרות הגדרות Supabase. יש ליצור קובץ <span dir="ltr">.env</span> לפי{' '}
        <span dir="ltr">.env.example</span> ולהפעיל מחדש.
      </p>
    )
  }

  return (
    <AuthProvider client={supabase}>
      <BrowserRouter>
        <Routes>
          <Route path="/welcome" element={<Landing />} />
          <Route path="/login" element={<Login />} />
          <Route element={<Layout />}>
            <Route index element={<Home />} />
            <Route path="projects" element={<Projects />} />
            <Route path="projects/:id" element={<Project />} />
            <Route path="projects/:id/edit" element={<EditProject />} />
            <Route path="new" element={<NewProject />} />
            <Route path="admin" element={<Admin />} />
            <Route path="settings" element={<Settings />} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}
