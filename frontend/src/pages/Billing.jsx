import { useState } from 'react'
import { Badge, Button, Card, CardHeader, Input, PageHeader, StatCard, Table, Td, statusTone } from '../components/ui'
import { fmtDate, money } from '../lib/format'
import { useAuth } from '../store/AuthContext'
import { invoiceStatus, invoiceTotal } from '../store/ClinicContext'
import { useScoped } from '../store/useScoped'

export default function Billing() {
  const c = useScoped()
  const { user } = useAuth()
  const canPay = user.role === 'admin' || user.role === 'receptionist'
  const list = [...c.invoices].sort((a, b) => b.date.localeCompare(a.date))
  const [selectedId, setSelectedId] = useState(null)
  const [amount, setAmount] = useState('')
  const selected = list.find((i) => i.id === (selectedId || list[0]?.id))

  const collected = list.reduce((s, i) => s + i.paid, 0)
  const outstanding = list.reduce((s, i) => s + invoiceTotal(i) - i.paid, 0)

  const pay = (e) => {
    e.preventDefault()
    const n = Number(amount)
    if (!n || n <= 0) return
    c.recordPayment(selected.id, Math.min(n, invoiceTotal(selected) - selected.paid))
    setAmount('')
  }

  return (
    <>
      <PageHeader title="Billing" subtitle="Invoices, payments and receipts" />
      <div className="mb-6 grid grid-cols-2 gap-4 sm:grid-cols-3">
        <StatCard label="Invoices" value={list.length} />
        <StatCard label="Collected" value={money(collected)} />
        <StatCard label="Outstanding" value={money(outstanding)} />
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <Table head={['Invoice', 'Pet', 'Date', 'Total', 'Status']} empty={list.length ? '' : 'No invoices.'}>
            {list.map((i) => {
              const status = invoiceStatus(i)
              return (
                <tr key={i.id} onClick={() => setSelectedId(i.id)} className={`cursor-pointer hover:bg-surface/60 ${selected?.id === i.id ? 'bg-brand-50/50' : ''}`}>
                  <Td className="font-medium uppercase">{i.id}</Td>
                  <Td>{c.petOf(i.petId).name}</Td>
                  <Td className="whitespace-nowrap text-muted">{fmtDate(i.date)}</Td>
                  <Td className="whitespace-nowrap tabular-nums">{money(invoiceTotal(i))}</Td>
                  <Td><Badge tone={statusTone[status]}>{status}</Badge></Td>
                </tr>
              )
            })}
          </Table>
        </Card>

        {selected && (
          <Card className="lg:col-span-2">
            <CardHeader title={`Invoice ${selected.id.toUpperCase()}`} action={<Button size="sm" variant="secondary" icon="printer" className="no-print" onClick={() => window.print()}>Print receipt</Button>} />
            <div className="space-y-4 p-5 text-sm">
              <div>
                <p className="font-medium">{c.petOf(selected.petId).name}</p>
                <p className="text-muted">Owner: {c.ownerOf(c.petOf(selected.petId).ownerId)?.name} · {fmtDate(selected.date)}</p>
              </div>
              <table className="w-full">
                <tbody className="divide-y divide-line">
                  {selected.items.map((it, idx) => (
                    <tr key={idx}>
                      <td className="py-2">{it.description}</td>
                      <td className="py-2 text-right tabular-nums">{money(it.qty * it.price)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t border-line font-semibold"><td className="pt-3">Total</td><td className="pt-3 text-right tabular-nums">{money(invoiceTotal(selected))}</td></tr>
                  <tr className="text-muted"><td className="pt-1">Paid</td><td className="pt-1 text-right tabular-nums">{money(selected.paid)}</td></tr>
                  <tr><td className="pt-1 font-medium">Balance</td><td className="pt-1 text-right font-medium tabular-nums">{money(invoiceTotal(selected) - selected.paid)}</td></tr>
                </tfoot>
              </table>

              {canPay && invoiceStatus(selected) !== 'Paid' && (
                <form onSubmit={pay} className="no-print flex gap-2 border-t border-line pt-4">
                  <Input type="number" min="1" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Payment amount" />
                  <Button type="submit">Record payment</Button>
                </form>
              )}
            </div>
          </Card>
        )}
      </div>
    </>
  )
}
