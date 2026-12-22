import { Routes, Route, Navigate } from 'react-router-dom'
import Layout from './components/Layout'
import { RequireAuth, RequireRole, PublicOnly, HomeRedirect } from './components/Guards'
import Login from './pages/Login'
import Register from './pages/Register'
import MyAppointment from './pages/client/MyAppointment'
import Book from './pages/client/Book'
import ChooseShop from './pages/client/ChooseShop'
import History from './pages/shared/History'
import Notifications from './pages/shared/Notifications'
import Preferences from './pages/shared/Preferences'
import Queue from './pages/barber/Queue'
import Schedule from './pages/barber/Schedule'
import ManagedAppointments from './pages/shared/ManagedAppointments'
import Branches from './pages/owner/Branches'
import CreateBusiness from './pages/owner/CreateBusiness'
import Brand from './pages/owner/Brand'
import OwnerStaff from './pages/owner/Staff'
import ManagerStaff from './pages/manager/Staff'
import ShopDetails from './pages/manager/ShopDetails'

export default function App() {
  return (
    <Routes>
      <Route element={<PublicOnly />}>
        <Route path="/login" element={<Login />} />
        <Route path="/registro" element={<Register />} />
      </Route>

      <Route element={<RequireAuth />}>
        <Route element={<Layout />}>
          <Route path="/" element={<HomeRedirect />} />
          <Route path="/avisos" element={<Notifications />} />
          <Route path="/avisos/preferencias" element={<Preferences />} />

          <Route element={<RequireRole roles={['client']} />}>
            <Route path="/cliente" element={<MyAppointment />} />
            <Route path="/cliente/comercio" element={<ChooseShop />} />
            <Route path="/cliente/reservar" element={<Book />} />
            <Route path="/cliente/historial" element={<History role="client" />} />
          </Route>

          <Route element={<RequireRole roles={['employed']} />}>
            <Route path="/barbero" element={<Queue />} />
            <Route path="/barbero/horario" element={<Schedule />} />
            <Route path="/barbero/historial" element={<History role="employed" />} />
          </Route>

          <Route element={<RequireRole roles={['owner']} />}>
            <Route path="/owner" element={<ManagedAppointments role="owner" />} />
            <Route path="/owner/sucursales" element={<Branches />} />
            <Route path="/owner/sucursales/:shopId" element={<OwnerStaff />} />
            <Route path="/owner/marca" element={<Brand />} />
            <Route path="/owner/barberia/nueva" element={<CreateBusiness />} />
          </Route>

          <Route element={<RequireRole roles={['manager']} />}>
            <Route path="/gerente" element={<ManagedAppointments role="manager" />} />
            <Route path="/gerente/personal" element={<ManagerStaff />} />
            <Route path="/gerente/sucursal" element={<ShopDetails />} />
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
