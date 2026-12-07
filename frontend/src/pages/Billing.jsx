
import { useState } from 'react'
import {
  Badge,
  Button,
  Card,
  CardHeader,
  Input,
  PageHeader,
  StatCard,
  Table,
  Td,
  statusTone
} from '../components/ui'
import { fmtDate, money } from '../lib/format'
import { useAuth } from '../store/AuthContext'
import { invoiceStatus, invoiceTotal } from '../store/ClinicContext'
import { useScoped } from '../store/useScoped'

export default function Billing() {
  const c = useScoped()
  const { user } = useAuth()

  const canPay =
    user?.role === 'admin' || user?.role === 'receptionist'

  const list = [...(c.invoices || [])].sort((a, b) =>
    String(b.date || '').localeCompare(String(a.date || ''))
  )

  const [selectedId, setSelectedId] = useState(null)
  const [amount, setAmount] = useState('')

  const selected =
    list.find((i) => String(i.id) === String(selectedId)) ||
    list[0] ||
    null

  const collected = list.reduce(
    (sum, invoice) => sum + Number(invoice.paid || 0),
    0
  )

  const outstanding = list.reduce(
    (sum, invoice) =>
      sum + Math.max(
        0,
        Number(invoiceTotal(invoice) || 0) -
        Number(invoice.paid || 0)
      ),
    0
  )

  const pay = (e) => {
    e.preventDefault()

    if (!selected) return

    const paymentAmount = Number(amount)
    const balance =
      Number(invoiceTotal(selected) || 0) -
      Number(selected.paid || 0)

    if (!Number.isFinite(paymentAmount) || paymentAmount <= 0 || balance <= 0) {
      return
    }

    c.recordPayment(selected.id, Math.min(paymentAmount, balance))
    setAmount('')
  }

  const selectedPet = selected ? c.petOf(selected.petId) : null

  const selectedOwner = selectedPet
    ? c.ownerOf(selectedPet.ownerId)
    : null

  return (
    <>
      <PageHeader
        title="Billing"
        subtitle="Invoices, payments and receipts"
      />

      <div className="mb-6 grid grid-cols-2 gap-4 sm:grid-cols-3">
        <StatCard label="Invoices" value={list.length} />
        <StatCard label="Collected" value={money(collected)} />
        <StatCard label="Outstanding" value={money(outstanding)} />
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <Table
            head={['Invoice', 'Animal', 'Date', 'Total', 'Status']}
            empty={list.length ? '' : 'No invoices.'}
          >
            {list.map((invoice) => {
              const status = invoiceStatus(invoice)
              const pet = c.petOf(invoice.petId)

              return (
                <tr
                  key={invoice.id}
                  onClick={() => setSelectedId(invoice.id)}
                  className={`cursor-pointer hover:bg-surface/60 ${
                    selected?.id === invoice.id
                      ? 'bg-brand-50/50'
                      : ''
                  }`}
                >
                  <Td className="font-medium uppercase">
                    {invoice.id}
                  </Td>

                  <Td>
                    {pet?.name || 'Unknown animal'}
                  </Td>

                  <Td className="whitespace-nowrap text-muted">
                    {invoice.date ? fmtDate(invoice.date) : '—'}
                  </Td>

                  <Td className="whitespace-nowrap tabular-nums">
                    {money(invoiceTotal(invoice))}
                  </Td>

                  <Td>
                    <Badge tone={statusTone[status] || 'neutral'}>
                      {status}
                    </Badge>
                  </Td>
                </tr>
              )
            })}
          </Table>
        </Card>

        {selected && (
          <Card className="lg:col-span-2">
            <CardHeader
              title={`Invoice ${String(selected.id).toUpperCase()}`}
              action={
                <Button
                  size="sm"
                  variant="secondary"
                  icon="printer"
                  className="no-print"
                  onClick={() => window.print()}
                >
                  Print receipt
                </Button>
              }
            />

            <div className="space-y-4 p-5 text-sm">
              <div>
                <p className="font-medium">
                  {selectedPet?.name || 'Unknown animal'}
                </p>

                <p className="text-muted">
                  Owner: {selectedOwner?.name || 'Unknown owner'}
                  {' · '}
                  {selected.date ? fmtDate(selected.date) : '—'}
                </p>
              </div>

              <table className="w-full">
                <tbody className="divide-y divide-line">
                  {(selected.items || []).map((item, index) => (
                    <tr key={index}>
                      <td className="py-2">
                        {item.description || 'Item'}
                      </td>

                      <td className="py-2 text-right tabular-nums">
                        {money(
                          Number(item.qty || 0) *
                          Number(item.price || 0)
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>

                <tfoot>
                  <tr className="border-t border-line font-semibold">
                    <td className="pt-3">Total</td>
                    <td className="pt-3 text-right tabular-nums">
                      {money(invoiceTotal(selected))}
                    </td>
                  </tr>

                  <tr className="text-muted">
                    <td className="pt-1">Paid</td>
                    <td className="pt-1 text-right tabular-nums">
                      {money(selected.paid || 0)}
                    </td>
                  </tr>

                  <tr>
                    <td className="pt-1 font-medium">Balance</td>
                    <td className="pt-1 text-right font-medium tabular-nums">
                      {money(
                        Math.max(
                          0,
                          invoiceTotal(selected) -
                          Number(selected.paid || 0)
                        )
                      )}
                    </td>
                  </tr>
                </tfoot>
              </table>

              {canPay && invoiceStatus(selected) !== 'Paid' && (
                <form
                  onSubmit={pay}
                  className="no-print flex gap-2 border-t border-line pt-4"
                >
                  <Input
                    type="number"
                    min="1"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="Payment amount"
                  />

                  <Button type="submit">
                    Record payment
                  </Button>
                </form>
              )}
            </div>
          </Card>
        )}
      </div>
    </>
  )
}
