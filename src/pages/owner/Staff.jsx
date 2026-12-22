import { useNavigate, useParams } from 'react-router-dom'
import StaffPage from '../../components/StaffPage'

export default function OwnerStaff() {
  const { shopId } = useParams()
  const navigate = useNavigate()
  return <StaffPage shopId={Number(shopId)} canAssignManager turnosPath="/owner" navigate={navigate} />
}
