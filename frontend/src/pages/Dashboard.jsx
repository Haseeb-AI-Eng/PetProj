import { Badge, Card, CardHeader, PageHeader, PetAvatar, StatCard, Table, Td, statusTone } from '../components/ui'
import { monthlyRevenue } from '../data/mock'
import { daysUntil, fmtDate, money, today } from '../lib/format'
import { Link } from '../router'
import { useAuth } from '../store/AuthContext'
import { invoiceTotal } from '../store/ClinicContext'
import { useScoped } from '../store/useScoped'

export default function Dashboard() {
  const { user } = useAuth()
  const c = useScoped()
  const t = today()
  const todays = c.appointments.filter((a) => a.date === t).sort((a, b) => a.time.localeCompare(b.time))
  const dueSoon = c.vaccinations.filter((v) => daysUntil(v.nextDue) <= 30).sort((a, b) => a.nextDue.localeCompare(b.nextDue))
  const revenue = c.invoices.reduce((s, i) => s + i.paid, 0)
  const outstanding = c.invoices.reduce((s, i) => s + (invoiceTotal(i) - i.paid), 0)
  const isOwner = user.role === 'owner'
  const max = Math.max(...monthlyRevenue.map((m) => m.amount))

  return (
    <>
      <PageHeader title={`Welcome, ${user.name}`} subtitle={isOwner ? 'Your pets, appointments and vaccinations at a glance.' : "Here is what is happening at the clinic today."} />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {isOwner ? (
          <>
            <StatCard label="My pets" value={c.pets.length} />
            <StatCard label="Upcoming visits" value={c.appointments.filter((a) => a.date >= t && a.status !== 'Cancelled').length} />
            <StatCard label="Vaccinations due" value={dueSoon.length} hint="Within 30 days or overdue" />
            <StatCard label="Outstanding" value={money(outstanding)} />
          </>
        ) : (
          <>
            <StatCard label="Today's appointments" value={todays.length} hint={`${todays.filter((a) => a.status === 'Pending').length} pending`} />
            <StatCard label="Registered pets" value={c.pets.length} hint={`${c.owners.length} owners`} />
            <StatCard label="Veterinarians" value={c.doctors.length} />
            <StatCard label="Revenue collected" value={money(revenue)} hint={`${money(outstanding)} outstanding`} />
          </>
        )}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title={isOwner ? 'Upcoming appointments' : "Today's appointments"} action={<Link to="/appointments" className="text-sm font-medium text-brand-700 hover:underline">View all</Link>} />
          <Table head={['Time', 'Pet', 'Doctor', 'Reason', 'Status']} empty={(isOwner ? c.appointments.filter((a) => a.date >= t) : todays).length ? '' : 'No appointments.'}>
            {(isOwner ? c.appointments.filter((a) => a.date >= t && a.status !== 'Cancelled').sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)) : todays).map((a) => {
              const pet = c.petOf(a.petId)
              return (
                <tr key={a.id}>
                  <Td className="whitespace-nowrap font-medium tabular-nums">{isOwner ? `${fmtDate(a.date)}, ${a.time}` : a.time}</Td>
                  <Td>
                    <div className="flex items-center gap-2.5"><PetAvatar pet={pet} /><span className="font-medium">{pet.name}</span></div>
                  </Td>
                  <Td className="text-muted">{c.doctorOf(a.doctorId).name}</Td>
                  <Td className="text-muted">{a.reason}</Td>
                  <Td><Badge tone={statusTone[a.status]}>{a.status}</Badge></Td>
                </tr>
              )
            })}
          </Table>
        </Card>

        <Card>
          <CardHeader title="Vaccinations due" action={<Link to="/vaccinations" className="text-sm font-medium text-brand-700 hover:underline">View all</Link>} />
          <ul className="divide-y divide-line">
            {dueSoon.slice(0, 5).map((v) => {
              const d = daysUntil(v.nextDue)
              return (
                <li key={v.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                  <div>
                    <p className="font-medium">{c.petOf(v.petId).name} <span className="font-normal text-muted">· {v.vaccine}</span></p>
                    <p className="text-xs text-muted">{fmtDate(v.nextDue)}</p>
                  </div>
                  <Badge tone={d < 0 ? 'red' : 'amber'}>{d < 0 ? `${-d} days overdue` : `in ${d} days`}</Badge>
                </li>
              )
            })}
            {!dueSoon.length && <li className="px-5 py-8 text-center text-sm text-muted">Nothing due soon.</li>}
          </ul>
        </Card>
      </div>

      {!isOwner && (user.role === 'admin' || user.role === 'receptionist') && (
        <Card className="mt-6">
          <CardHeader title="Monthly revenue" />
          <div className="flex h-48 items-end gap-3 px-5 pb-5 pt-6 sm:gap-6">
            {monthlyRevenue.map((m) => (
              <div key={m.month} className="flex flex-1 flex-col items-center gap-2">
                <span className="text-xs tabular-nums text-muted">{Math.round(m.amount / 1000)}k</span>
                <div className="w-full max-w-14 rounded-t-md bg-brand-500" style={{ height: `${(m.amount / max) * 100}px` }} />
                <span className="text-xs text-muted">{m.month}</span>
              </div>
            ))}
          </div>
        </Card>
      )}
    </>
  )
}
