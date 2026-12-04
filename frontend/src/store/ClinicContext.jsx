import { createContext, useCallback, useContext, useState } from 'react'
import { seed } from '../data/mock'
import { today } from '../lib/format'

const Ctx = createContext(null)
let counter = 100
const nextId = (p) => `${p}${++counter}`

export function ClinicProvider({ children }) {
  const [owners, setOwners] = useState(seed.owners)
  const [pets, setPets] = useState(seed.pets)
  const [doctors] = useState(seed.doctors)
  const [appointments, setAppointments] = useState(seed.appointments)
  const [records, setRecords] = useState(seed.records)
  const [invoices, setInvoices] = useState(seed.invoices)
  const [vaccinations, setVaccinations] = useState(seed.vaccinations)
  const [aiLog, setAiLog] = useState([])

  const addOwner = useCallback((o) => {
    const owner = { id: nextId('o'), ...o }
    setOwners((l) => [owner, ...l])
    return owner
  }, [])

  const addPet = useCallback((p) => {
    const pet = { id: nextId('p'), ...p }
    setPets((l) => [pet, ...l])
    return pet
  }, [])

  const isSlotTaken = useCallback(
    (doctorId, date, time) =>
      appointments.some((a) => a.doctorId === doctorId && a.date === date && a.time === time && a.status !== 'Cancelled'),
    [appointments],
  )

  const bookAppointment = useCallback(
    (a) => {
      if (a.date < today()) return { ok: false, error: 'Past dates cannot be booked.' }
      if (isSlotTaken(a.doctorId, a.date, a.time)) return { ok: false, error: 'That slot is already booked for this doctor.' }
      setAppointments((l) => [{ id: nextId('a'), status: 'Pending', ...a }, ...l])
      return { ok: true }
    },
    [isSlotTaken],
  )

  const setAppointmentStatus = useCallback((id, status) => {
    setAppointments((l) => l.map((a) => (a.id === id ? { ...a, status } : a)))
  }, [])

  const saveConsultation = useCallback(
    ({ appointment, form, prescriptions, ai }) => {
      setRecords((l) => [
        {
          id: nextId('r'), appointmentId: appointment.id, petId: appointment.petId, doctorId: appointment.doctorId,
          date: appointment.date, ...form, prescriptions,
        },
        ...l,
      ])
      setAppointmentStatus(appointment.id, 'Completed')
      setInvoices((l) =>
        l.some((i) => i.appointmentId === appointment.id)
          ? l
          : [
              {
                id: nextId('i'), appointmentId: appointment.id, petId: appointment.petId, date: appointment.date, paid: 0,
                items: [{ description: 'Consultation fee', qty: 1, price: 2500 }],
              },
              ...l,
            ],
      )
      if (ai) setAiLog((l) => [{ id: nextId('l'), petId: appointment.petId, date: appointment.date, ...ai }, ...l])
    },
    [setAppointmentStatus],
  )

  const recordPayment = useCallback((invoiceId, amount) => {
    setInvoices((l) => l.map((i) => (i.id === invoiceId ? { ...i, paid: i.paid + amount } : i)))
  }, [])

  const addVaccination = useCallback((v) => {
    setVaccinations((l) => [{ id: nextId('v'), reminded: false, ...v }, ...l])
  }, [])

  const markReminded = useCallback((id) => {
    setVaccinations((l) => l.map((v) => (v.id === id ? { ...v, reminded: true } : v)))
  }, [])

  const value = {
    owners, pets, doctors, appointments, records, invoices, vaccinations, aiLog,
    addOwner, addPet, isSlotTaken, bookAppointment, setAppointmentStatus, saveConsultation,
    recordPayment, addVaccination, markReminded,
    ownerOf: (id) => owners.find((o) => o.id === id),
    petOf: (id) => pets.find((p) => p.id === id),
    doctorOf: (id) => doctors.find((d) => d.id === id),
  }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export const useClinic = () => useContext(Ctx)

export const invoiceTotal = (inv) => inv.items.reduce((s, i) => s + i.qty * i.price, 0)
export const invoiceStatus = (inv) => {
  const total = invoiceTotal(inv)
  if (inv.paid >= total) return 'Paid'
  if (inv.paid > 0) return 'Partial'
  return 'Unpaid'
}
