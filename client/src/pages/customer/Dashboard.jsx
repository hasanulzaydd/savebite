import { useAuth } from '../../context/AuthContext'
import { Card } from '../../components/ui'

export default function CustomerDashboard() {
  const { user } = useAuth()
  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="text-2xl font-bold">Hi, {user.name.split(' ')[0]}</h1>
      <p className="mt-1 text-stone-600">Find surplus meals near you and pick them up at a discount.</p>

      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        <Card>
          <p className="text-sm text-stone-500">Plan</p>
          <p className="mt-1 text-lg font-semibold capitalize">{user.plan}</p>
        </Card>
        <Card>
          <p className="text-sm text-stone-500">Email</p>
          <p className="mt-1 break-all font-medium">{user.email}</p>
        </Card>
        <Card>
          <p className="text-sm text-stone-500">Phone</p>
          <p className="mt-1 font-medium">{user.phone}</p>
        </Card>
      </div>

      <Card className="mt-6 border-dashed text-center text-stone-500">
        Search, reservations and your impact will appear here.
      </Card>
    </div>
  )
}
