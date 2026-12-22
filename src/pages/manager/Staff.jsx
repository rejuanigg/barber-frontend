import { useNavigate } from 'react-router-dom'
import StaffPage from '../../components/StaffPage'
import { useSession } from '../../store/session'

export default function ManagerStaff() {
  const shopId = useSession((s) => s.user.shop_id)
  const navigate = useNavigate()
  return <StaffPage shopId={shopId} canAssignManager={false} turnosPath="/gerente" navigate={navigate} />
}
