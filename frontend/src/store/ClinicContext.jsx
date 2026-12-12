
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react'

import { seed } from '../data/mock'
import { today } from '../lib/format'
import { apiRequest } from '../services/api'
import { useAuth } from './AuthContext'

const Ctx = createContext(null)

// DATABASE DATA NORMALIZERS

const normalizeOwner = (o) => ({
  id: String(o.id),
  userId: String(o.user_id ?? ''),
  name: o.full_name ?? o.name ?? '',
  phone: o.phone ?? '',
  email: o.email ?? '',
  address: o.address ?? '',
  city: o.city ?? '',
  emergencyContact: o.emergency_contact ?? '',
})

const normalizePet = (p) => ({
  id: String(p.id),
  ownerId: String(p.owner_id),
  name: p.name ?? '',
  species: p.species ?? '',
  speciesDetails: p.species_details ?? '',
  animalCount: Number(p.animal_count ?? 1),
  breed: p.breed ?? '',
  gender: p.gender ?? '',
  dob: p.date_of_birth
    ? String(p.date_of_birth).slice(0, 10)
    : '',
  weight: Number(p.weight ?? 0),
  color: p.color ?? '',
  microchipNumber: p.microchip_number ?? '',
  notes: p.notes ?? '',
  registrationNotes: p.notes ?? '',
  healthHistory: p.health_history ?? '',
  registrationSymptoms: p.registration_symptoms ?? '',
  registrationDiagnosis: p.registration_diagnosis ?? '',
  registrationTreatment: p.registration_treatment ?? '',
  ownerName: p.owner_name ?? '',
  ownerPhone: p.owner_phone ?? '',
})

// DOCTOR NORMALIZER

const normalizeDoctor = (doctor) => ({
  id: String(doctor.id),
  name: doctor.full_name ?? '',
  specialization: doctor.specialization ?? 'General Practice',
  email: doctor.email ?? '',
  phone: doctor.phone ?? '',
})

// APPOINTMENT NORMALIZER

const normalizeAppointment = (a) => {
  const pets = Array.isArray(a.pets)
    ? a.pets.map((pet) => ({
        id: String(pet.id),
        name: pet.name ?? '',
        species: pet.species ?? '',
        animalCount: Number(pet.animal_count ?? 1),
      }))
    : []

  const petId = String(a.pet_id ?? pets[0]?.id ?? '')

  return {
    id: String(a.id),
    petId,
    petIds: pets.length
      ? pets.map((pet) => pet.id)
      : [petId],
    pets,
    doctorId: String(a.veterinarian_id),
    receptionistId: a.receptionist_id
      ? String(a.receptionist_id)
      : '',
    date: String(a.appointment_date).slice(0, 10),
    time: String(a.appointment_time).slice(0, 5),
    reason: a.reason ?? '',
    status: ({
      scheduled: 'Pending',
      confirmed: 'Confirmed',
      completed: 'Completed',
      cancelled: 'Cancelled',
      no_show: 'No Show',
    })[String(a.status).toLowerCase()] ?? a.status,
    petName: a.pet_name ?? pets[0]?.name ?? '',
    doctorName: a.veterinarian_name ?? '',
    receptionistName: a.receptionist_name ?? '',
    visitType: a.visit_type ?? 'clinic',
    visitAddress: a.visit_address ?? '',
    visitCity: a.visit_city ?? '',
    contactPerson: a.contact_person ?? '',
    contactPhone: a.contact_phone ?? '',
    estimatedDurationMinutes: Number(
      a.estimated_duration_minutes ?? 30
    ),
  }
}

// MEDICAL RECORD NORMALIZER

const normalizeMedicalRecord = (record) => ({
  id: String(record.id),
  appointmentId: record.appointment_id
    ? String(record.appointment_id)
    : '',
  petId: String(record.pet_id),
  doctorId: record.veterinarian_id
    ? String(record.veterinarian_id)
    : '',
  date: record.record_date
    ? String(record.record_date).slice(0, 10)
    : record.created_at
      ? String(record.created_at).slice(0, 10)
      : '',
  symptoms: record.symptoms ?? '',
  diagnosis: record.diagnosis ?? '',
  treatment: record.treatment ?? '',
  weight: Number(record.weight ?? 0),
  notes: record.notes ?? '',
  petName: record.pet_name ?? '',
  veterinarianName: record.veterinarian_name ?? '',
  prescriptions: Array.isArray(record.prescriptions)
    ? record.prescriptions
    : [],
})

// VACCINATION NORMALIZER

const normalizeVaccination = (v) => ({
  id: String(v.id),
  petId: String(v.pet_id),
  vaccine: v.vaccine_name ?? '',
  date: v.vaccination_date
    ? String(v.vaccination_date).slice(0, 10)
    : '',
  nextDue: v.next_due_date
    ? String(v.next_due_date).slice(0, 10)
    : '',
  veterinarianId: v.veterinarian_id
    ? String(v.veterinarian_id)
    : '',
  petName: v.pet_name ?? '',
  veterinarianName: v.veterinarian_name ?? '',
  notes: v.notes ?? '',
  reminded: false,
})

// INVOICE NORMALIZER

const normalizeInvoice = (invoice, payments = []) => {
  const invoicePayments = payments.filter(
    (payment) =>
      String(payment.invoice_id) === String(invoice.id)
  )

  const paid = invoicePayments.reduce(
    (total, payment) =>
      total + Number(payment.amount || 0),
    0
  )

  return {
    id: String(invoice.id),
    invoiceNumber:
      invoice.invoice_number ?? String(invoice.id),
    ownerId: String(invoice.owner_id ?? ''),
    ownerName: invoice.owner_name ?? '',
    petId: invoice.pet_id
      ? String(invoice.pet_id)
      : '',
    petName: invoice.pet_name ?? '',
    appointmentId: invoice.appointment_id
      ? String(invoice.appointment_id)
      : '',
    date: invoice.invoice_date
      ? String(invoice.invoice_date).slice(0, 10)
      : '',
    dueDate: invoice.due_date
      ? String(invoice.due_date).slice(0, 10)
      : '',
    totalAmount: Number(invoice.total_amount ?? 0),
    paid,
    items: (invoice.items || []).map((item) => ({
      id: String(item.id ?? ''),
      description: item.description ?? '',
      qty: Number(item.quantity ?? 0),
      price: Number(item.unit_price ?? 0),
    })),
  }
}

// PAYMENT NORMALIZER

const normalizePayment = (payment) => ({
  id: String(payment.id),
  invoiceId: String(payment.invoice_id),
  receivedBy: payment.received_by
    ? String(payment.received_by)
    : '',
  amount: Number(payment.amount ?? 0),
  paymentMethod: payment.payment_method ?? '',
  transactionReference:
    payment.transaction_reference ?? '',
  date: payment.payment_date ?? '',
  notes: payment.notes ?? '',
})

// APPOINTMENT STATUS MAPPING

const appointmentStatusToDatabase = {
  Pending: 'scheduled',
  Confirmed: 'confirmed',
  Completed: 'completed',
  Cancelled: 'cancelled',
  'No Show': 'no_show',
}

export function ClinicProvider({ children }) {
  const { user } = useAuth()

  const [owners, setOwners] = useState([])
  const [pets, setPets] = useState([])
  const [doctors, setDoctors] = useState([])

  const [appointments, setAppointments] = useState(
    seed.appointments
  )

  const [records, setRecords] = useState(seed.records)
  const [invoices, setInvoices] = useState([])
  const [payments, setPayments] = useState([])
  const [vaccinations, setVaccinations] = useState([])
  const [aiLog, setAiLog] = useState([])

  const [loading, setLoading] = useState(false)
  const [apiError, setApiError] = useState('')

  const requestId = useRef(0)
  const petMutationVersion = useRef(0)

  // LOAD DATABASE DATA INDEPENDENTLY

  const loadClinicData = useCallback(async () => {
    const currentRequest = ++requestId.current
    const currentPetMutation = petMutationVersion.current

    if (!user) {
      setOwners([])
      setPets([])
      setDoctors([])
      setAppointments([])
      setRecords([])
      setInvoices([])
      setPayments([])
      setVaccinations([])
      setApiError('')
      setLoading(false)
      return
    }

    setLoading(true)
    setApiError('')

    const endpoints = [
      ...(user.role === 'doctor'
        ? []
        : [{ key: 'owners', url: '/owners' }]),
      { key: 'pets', url: '/pets' },
      { key: 'appointments', url: '/appointments' },
      { key: 'medicalRecords', url: '/medical-records' },
      { key: 'vaccinations', url: '/vaccinations' },
      ...(['admin', 'receptionist'].includes(user.role)
        ? [
            { key: 'invoices', url: '/invoices' },
            { key: 'payments', url: '/payments' },
          ]
        : []),
      { key: 'doctors', url: '/veterinarians' },
    ]

    try {
      const results = await Promise.allSettled(
        endpoints.map((endpoint) =>
          apiRequest(endpoint.url)
        )
      )

      if (currentRequest !== requestId.current) return

      const data = {}

      results.forEach((result, index) => {
        const key = endpoints[index].key

        if (result.status === 'fulfilled') {
          data[key] = result.value
        } else {
          console.error(
            `Failed to load ${key}:`,
            result.reason
          )
        }
      })

      // OWNERS

      if (data.owners) {
        setOwners(
          (data.owners.owners || []).map(normalizeOwner)
        )
      }

      // PETS

      if (data.pets) {
        const loadedPets = (
          data.pets.pets || []
        ).map(normalizePet)

        setPets((currentPets) => {
          if (
            currentPetMutation === petMutationVersion.current
          ) {
            return loadedPets
          }

          const loadedIds = new Set(
            loadedPets.map((pet) => pet.id)
          )

          return [
            ...currentPets.filter(
              (pet) => !loadedIds.has(pet.id)
            ),
            ...loadedPets,
          ]
        })
      }

      // DOCTORS

      if (data.doctors) {
        const doctorList =
          data.doctors.veterinarians || []

        console.log('Loaded physicians:', doctorList)

        setDoctors(
          doctorList.map(normalizeDoctor)
        )
      }

      // APPOINTMENTS

      if (data.appointments) {
        setAppointments(
          (data.appointments.appointments || []).map(
            normalizeAppointment
          )
        )
      }

      // MEDICAL RECORDS

      if (data.medicalRecords) {
        setRecords(
          (data.medicalRecords.medical_records || []).map(
            normalizeMedicalRecord
          )
        )
      }

      // VACCINATIONS

      if (data.vaccinations) {
        setVaccinations(
          (data.vaccinations.vaccinations || []).map(
            normalizeVaccination
          )
        )
      }

      // PAYMENTS

      let rawPayments = []

      if (data.payments) {
        rawPayments = Array.isArray(data.payments)
          ? data.payments
          : data.payments.payments || []

        setPayments(
          rawPayments.map(normalizePayment)
        )
      }

      // INVOICES

      if (data.invoices) {
        setInvoices(
          (data.invoices.invoices || []).map((invoice) =>
            normalizeInvoice(invoice, rawPayments)
          )
        )
      }

      const failed = results.filter(
        (result) => result.status === 'rejected'
      )

      if (failed.length > 0) {
        setApiError(
          `${failed.length} section(s) could not be loaded. Check the browser console.`
        )
      }
    } catch (error) {
      console.error('Load clinic data error:', error)

      setApiError(
        error.message || 'Failed to load clinic data'
      )
    } finally {
      if (currentRequest === requestId.current) {
        setLoading(false)
      }
    }
  }, [user?.id, user?.role, user?.ownerId])

  useEffect(() => {
    loadClinicData()

    return () => {
      requestId.current += 1
    }
  }, [loadClinicData])

  // CREATE OWNER

  const addOwner = useCallback(async (o) => {
    const result = await apiRequest('/owners', {
      method: 'POST',
      body: JSON.stringify({
        full_name: o.name.trim(),
        email: o.email.trim(),
        password: o.password,
        phone: o.phone.trim(),
        address: o.address?.trim() || '',
      }),
    })

    const owner = normalizeOwner({
      ...result.owner,
      full_name: result.user?.full_name ?? o.name,
      email: result.user?.email ?? o.email,
      phone: result.user?.phone ?? o.phone,
    })

    setOwners((list) => [owner, ...list])

    return owner
  }, [])

  // CREATE PET

  const addPet = useCallback(async (p) => {
    const result = await apiRequest('/pets', {
      method: 'POST',
      body: JSON.stringify({
        owner_id: Number(p.ownerId),
        name: p.name.trim(),
        species: p.species,
        species_details:
          p.species === 'Other'
            ? p.speciesDetails || ''
            : '',
        animal_count: Number(p.animalCount || 1),
        breed: p.breed || '',
        gender: p.gender,
        date_of_birth: p.dob || null,
        weight: p.weight || null,
        color: p.color || '',
        microchip_number: p.microchipNumber || '',
        notes: p.registrationNotes || p.notes || '',
        health_history: p.healthHistory || '',
        registration_symptoms: p.registrationSymptoms || '',
        registration_diagnosis: p.registrationDiagnosis || '',
        registration_treatment: p.registrationTreatment || '',
      }),
    })

    const pet = normalizePet(result.pet)

    petMutationVersion.current += 1
    setPets((list) => [pet, ...list])

    return pet
  }, [])

  // APPOINTMENT SLOT CHECK

  const isSlotTaken = useCallback(
    (
      doctorId,
      date,
      time,
      duration = 30,
      excludeId = null
    ) => {
      const [hours, minutes] = String(time)
        .slice(0, 5)
        .split(':')
        .map(Number)

      const startMinutes = hours * 60 + minutes
      const endMinutes =
        startMinutes + Number(duration || 30)

      return appointments.some((a) => {
        if (
          String(a.doctorId) !== String(doctorId) ||
          a.date !== date ||
          !['Pending', 'Confirmed'].includes(a.status) ||
          (
            excludeId !== null &&
            String(a.id) === String(excludeId)
          )
        ) {
          return false
        }

        const [existingHours, existingMinutes] =
          String(a.time)
            .slice(0, 5)
            .split(':')
            .map(Number)

        const existingStart =
          existingHours * 60 + existingMinutes

        const existingEnd =
          existingStart +
          Number(a.estimatedDurationMinutes || 30)

        return (
          startMinutes < existingEnd &&
          endMinutes > existingStart
        )
      })
    },
    [appointments]
  )

  // BOOK APPOINTMENT IN DATABASE

  const bookAppointment = useCallback(
    async (a) => {
      console.log('Appointment form received:', a)

      const petIds = (
        Array.isArray(a?.petIds)
          ? a.petIds
          : Array.isArray(a?.pet_ids)
            ? a.pet_ids
            : a?.petId || a?.pet_id
              ? [a.petId ?? a.pet_id]
              : []
      ).map((id) => String(id).trim())

      const doctorId = String(
        a?.doctorId ??
        a?.veterinarianId ??
        a?.veterinarian_id ??
        ''
      ).trim()

      const appointmentDate = String(
        a?.date ?? a?.appointment_date ?? ''
      ).trim()

      const appointmentTime = String(
        a?.time ?? a?.appointment_time ?? ''
      ).trim()

      const reason = String(a?.reason ?? '').trim()

      const visitType =
        a?.visitType ?? a?.visit_type ?? 'clinic'

      const visitAddress = String(
        a?.visitAddress ?? a?.visit_address ?? ''
      ).trim()

      const visitCity = String(
        a?.visitCity ?? a?.visit_city ?? ''
      ).trim()

      const contactPerson = String(
        a?.contactPerson ?? a?.contact_person ?? ''
      ).trim()

      const contactPhone = String(
        a?.contactPhone ?? a?.contact_phone ?? ''
      ).trim()

      const duration = Number(
        a?.estimatedDurationMinutes ??
        a?.estimated_duration_minutes ??
        30
      )

      if (
        petIds.length === 0 ||
        !doctorId ||
        !appointmentDate ||
        !appointmentTime
      ) {
        return {
          ok: false,
          error:
            'Please select animal(s), veterinarian, date and time.',
        }
      }

      if (
        petIds.some(
          (id) => !/^\d+$/.test(id) || Number(id) <= 0
        ) ||
        new Set(petIds).size !== petIds.length
      ) {
        return {
          ok: false,
          error:
            'Please select valid animals without duplicates.',
        }
      }

      if (
        !/^\d+$/.test(doctorId) ||
        Number(doctorId) <= 0
      ) {
        return {
          ok: false,
          error: 'Please select a valid veterinarian.',
        }
      }

      if (
        !['clinic', 'farm', 'home'].includes(visitType)
      ) {
        return {
          ok: false,
          error: 'Please select a valid visit type.',
        }
      }

      if (
        !Number.isInteger(duration) ||
        duration < 15 ||
        duration > 1440
      ) {
        return {
          ok: false,
          error:
            'Duration must be between 15 and 1440 minutes.',
        }
      }

      if (
        visitType !== 'clinic' &&
        !visitAddress
      ) {
        return {
          ok: false,
          error:
            'Address is required for farm and home visits.',
        }
      }

      if (
        !/^\d{4}-\d{2}-\d{2}$/.test(appointmentDate)
      ) {
        return {
          ok: false,
          error: 'Please select a valid appointment date.',
        }
      }

      const normalizedTime =
        /^\d{2}:\d{2}$/.test(appointmentTime)
          ? `${appointmentTime}:00`
          : appointmentTime

      if (
        !/^\d{2}:\d{2}:\d{2}$/.test(normalizedTime)
      ) {
        return {
          ok: false,
          error: 'Please select a valid appointment time.',
        }
      }

      if (appointmentDate < today()) {
        return {
          ok: false,
          error: 'Past dates cannot be booked.',
        }
      }

      if (
        isSlotTaken(
          doctorId,
          appointmentDate,
          normalizedTime,
          duration
        )
      ) {
        return {
          ok: false,
          error:
            'This doctor already has an overlapping appointment.',
        }
      }

      const payload = {
        pet_ids: petIds.map(Number),
        veterinarian_id: Number(doctorId),
        receptionist_id:
          user?.role === 'receptionist' && user?.id
            ? Number(user.id)
            : null,
        appointment_date: appointmentDate,
        appointment_time: normalizedTime,
        reason: reason || '',
        visit_type: visitType,
        visit_address: visitAddress || null,
        visit_city: visitCity || null,
        contact_person: contactPerson || null,
        contact_phone: contactPhone || null,
        estimated_duration_minutes: duration,
      }

      console.log('Final appointment payload:', payload)

      try {
        const result = await apiRequest('/appointments', {
          method: 'POST',
          body: JSON.stringify(payload),
        })

        if (!result?.appointment) {
          return {
            ok: false,
            error:
              result?.message ||
              'The server did not return the booked appointment.',
          }
        }

        const appointment = normalizeAppointment(
          result.appointment
        )

        setAppointments((list) => [
          appointment,
          ...list,
        ])

        return {
          ok: true,
          appointment,
        }
      } catch (error) {
        console.error(
          'Book appointment API error:',
          error
        )

        return {
          ok: false,
          error:
            error.message ||
            'Failed to book appointment.',
        }
      }
    },
    [isSlotTaken, user?.id, user?.role]
  )

  // UPDATE APPOINTMENT STATUS IN DATABASE

  const setAppointmentStatus = useCallback(
    async (id, status) => {
      const databaseStatus =
        appointmentStatusToDatabase[status] || status

      try {
        const result = await apiRequest(
          `/appointments/${id}`,
          {
            method: 'PUT',
            body: JSON.stringify({
              status: databaseStatus,
            }),
          }
        )

        if (!result?.appointment) {
          throw new Error(
            'Server did not return the updated appointment.'
          )
        }

        const updatedAppointment = normalizeAppointment(
          result.appointment
        )

        setAppointments((list) =>
          list.map((a) =>
            String(a.id) === String(id)
              ? updatedAppointment
              : a
          )
        )

        return { ok: true }
      } catch (error) {
        return {
          ok: false,
          error:
            error.message ||
            'Failed to update appointment.',
        }
      }
    },
    []
  )

  // SAVE CONSULTATION TO DATABASE

  const saveConsultation = useCallback(
    async ({
      appointment,
      petId,
      form = {},
      prescriptions = [],
      ai,
      symptoms = '',
      diagnosis = '',
      treatment = '',
      notes = '',
    }) => {
      const selectedPetId = String(
        petId || appointment?.petId || ''
      )

      if (!appointment?.id || !selectedPetId) {
        return {
          ok: false,
          error: 'Appointment and animal are required.',
        }
      }

      const appointmentPetIds =
        Array.isArray(appointment.petIds) &&
        appointment.petIds.length > 0
          ? appointment.petIds.map(String)
          : [String(appointment.petId)]

      if (!appointmentPetIds.includes(selectedPetId)) {
        return {
          ok: false,
          error:
            'This animal is not part of the appointment.',
        }
      }

      const selectedPet = pets.find(
        (pet) => String(pet.id) === selectedPetId
      )

      if (!selectedPet) {
        return {
          ok: false,
          error: 'Animal record not found.',
        }
      }

      const finalSymptoms = String(
        form.symptoms ?? symptoms ?? ''
      ).trim()

      const finalDiagnosis = String(
        form.diagnosis ?? diagnosis ?? ''
      ).trim()

      const finalTreatment = String(
        form.treatment ?? treatment ?? ''
      ).trim()

      const finalNotes = String(
        form.notes ?? notes ?? ''
      ).trim()

      const finalWeight =
        form.weight !== undefined &&
        form.weight !== ''
          ? Number(form.weight)
          : selectedPet.weight || null

      if (!finalSymptoms) {
        return {
          ok: false,
          error: 'Symptoms are required.',
        }
      }

      if (!finalDiagnosis) {
        return {
          ok: false,
          error: 'Diagnosis is required.',
        }
      }

      if (
        finalWeight !== null &&
        (
          !Number.isFinite(finalWeight) ||
          finalWeight < 0
        )
      ) {
        return {
          ok: false,
          error: 'Please enter a valid animal weight.',
        }
      }

      const existingRecord = records.find(
        (record) =>
          String(record.appointmentId) ===
            String(appointment.id) &&
          String(record.petId) === selectedPetId
      )

      if (existingRecord) {
        return {
          ok: false,
          error:
            'A consultation record already exists for this animal and appointment. Refresh the page before trying again.',
        }
      }

      try {
        // STEP 1: SAVE MEDICAL RECORD

        const recordResult = await apiRequest(
          '/medical-records',
          {
            method: 'POST',
            body: JSON.stringify({
              pet_id: Number(selectedPetId),
              appointment_id: Number(appointment.id),
              veterinarian_id: Number(appointment.doctorId),
              symptoms: finalSymptoms,
              diagnosis: finalDiagnosis,
              treatment: finalTreatment,
              weight: finalWeight,
              notes: finalNotes,
            }),
          }
        )

        const savedRecord =
          recordResult?.medical_record

        if (!savedRecord?.id) {
          throw new Error(
            'Medical record was not returned by the server.'
          )
        }

        // STEP 2: SAVE VETERINARIAN-ENTERED PRESCRIPTIONS

        const validPrescriptions = (
          Array.isArray(prescriptions)
            ? prescriptions
            : []
        )
          .filter((item) =>
            String(item?.medicine ?? item?.medicine_name ?? '').trim()
          )
          .map((item) => ({
            medicine_name: String(
              item.medicine ?? item.medicine_name ?? ''
            ).trim(),
            dosage: String(
              item.dose ?? item.dosage ?? ''
            ).trim(),
            frequency: String(
              item.frequency ?? ''
            ).trim(),
            duration: String(
              item.duration ?? ''
            ).trim(),
            instructions: String(
              item.instructions ?? ''
            ).trim(),
          }))

        let prescriptionWarning = ''

        if (validPrescriptions.length > 0) {
          try {
            await apiRequest('/prescriptions', {
              method: 'POST',
              body: JSON.stringify({
                medical_record_id: Number(savedRecord.id),
                veterinarian_id: Number(appointment.doctorId),
                prescribed_date: today(),
                instructions: '',
                medicines: validPrescriptions,
              }),
            })
          } catch (prescriptionError) {
            prescriptionWarning =
              prescriptionError.message ||
              'Medical record saved, but prescription saving failed.'
          }
        }

        // STEP 3: UPDATE LOCAL MEDICAL RECORDS

        const normalizedRecord = normalizeMedicalRecord({
          ...savedRecord,
          pet_id: savedRecord.pet_id ?? selectedPetId,
          appointment_id:
            savedRecord.appointment_id ?? appointment.id,
          veterinarian_id:
            savedRecord.veterinarian_id ?? appointment.doctorId,
          prescriptions: validPrescriptions,
        })

        setRecords((list) => [
          normalizedRecord,
          ...list,
        ])

        // STEP 4: SAVE AI AUDIT INFORMATION LOCALLY ONLY

        if (ai) {
          setAiLog((list) => [
            {
              id: `l${Date.now()}-${selectedPetId}`,
              appointmentId: String(appointment.id),
              petId: selectedPetId,
              date: appointment.date,
              ...ai,
            },
            ...list,
          ])
        }

        // STEP 5: CHECK OTHER ANIMALS IN THIS APPOINTMENT

        const consultedIds = new Set(
          records
            .filter(
              (record) =>
                String(record.appointmentId) ===
                String(appointment.id)
            )
            .map((record) => String(record.petId))
        )

        consultedIds.add(selectedPetId)

        const allAnimalsConsulted =
          appointmentPetIds.every((id) =>
            consultedIds.has(id)
          )

        // STEP 6: COMPLETE APPOINTMENT ONLY WHEN ALL ANIMALS ARE DONE

        let statusWarning = ''

        if (allAnimalsConsulted) {
          const statusResult = await setAppointmentStatus(
            appointment.id,
            'Completed'
          )

          if (!statusResult.ok) {
            statusWarning =
              statusResult.error ||
              'Medical record saved, but appointment status update failed.'
          }
        }

        return {
          ok: true,
          record: normalizedRecord,
          allAnimalsConsulted,
          warning: [
            prescriptionWarning,
            statusWarning,
          ].filter(Boolean).join(' '),
        }
      } catch (error) {
        console.error(
          'Save consultation error:',
          error
        )

        return {
          ok: false,
          error:
            error.message ||
            'Failed to save consultation.',
        }
      }
    },
    [pets, records, setAppointmentStatus]
  )

  // RECORD PAYMENT IN DATABASE

  const recordPayment = useCallback(
    async (invoiceId, amount) => {
      const numericAmount = Number(amount)

      if (
        !invoiceId ||
        !Number.isFinite(numericAmount) ||
        numericAmount <= 0
      ) {
        return {
          ok: false,
          error: 'Please enter a valid payment amount.',
        }
      }

      try {
        const result = await apiRequest('/payments', {
          method: 'POST',
          body: JSON.stringify({
            invoice_id: Number(invoiceId),
            received_by: user?.id
              ? Number(user.id)
              : null,
            amount: numericAmount,
          }),
        })

        const savedPayment = normalizePayment(
          result.payment
        )

        setPayments((list) => [
          savedPayment,
          ...list,
        ])

        setInvoices((list) =>
          list.map((invoice) =>
            String(invoice.id) === String(invoiceId)
              ? {
                  ...invoice,
                  paid: invoice.paid + numericAmount,
                }
              : invoice
          )
        )

        return { ok: true }
      } catch (error) {
        console.error('Record payment error:', error)

        return {
          ok: false,
          error:
            error.message || 'Failed to record payment.',
        }
      }
    },
    [user?.id]
  )

  // ADD VACCINATION TO DATABASE

  const addVaccination = useCallback(async (v) => {
    const petId = Number(v.petId ?? v.pet_id)
    const vaccineName = String(
      v.vaccine ?? v.vaccine_name ?? ''
    ).trim()

    const vaccinationDate = String(
      v.date ?? v.vaccination_date ?? ''
    ).trim()

    if (
      !Number.isInteger(petId) ||
      petId <= 0 ||
      !vaccineName ||
      !vaccinationDate
    ) {
      return {
        ok: false,
        error:
          'Animal, vaccine name and vaccination date are required.',
      }
    }

    try {
      const result = await apiRequest('/vaccinations', {
        method: 'POST',
        body: JSON.stringify({
          pet_id: petId,
          veterinarian_id:
            v.veterinarianId || v.veterinarian_id
              ? Number(v.veterinarianId ?? v.veterinarian_id)
              : null,
          vaccine_name: vaccineName,
          vaccination_date: vaccinationDate,
          next_due_date:
            v.nextDue || v.next_due_date || null,
          notes: v.notes || '',
        }),
      })

      if (!result?.vaccination?.id) {
        throw new Error(
          'Vaccination was not returned by the server.'
        )
      }

      const vaccination = normalizeVaccination(
        result.vaccination
      )

      setVaccinations((list) => [
        vaccination,
        ...list,
      ])

      return {
        ok: true,
        vaccination,
      }
    } catch (error) {
      console.error('Add vaccination error:', error)

      return {
        ok: false,
        error:
          error.message ||
          'Failed to save vaccination.',
      }
    }
  }, [])

  // MARK VACCINATION REMINDER (LOCAL ONLY)

  const markReminded = useCallback((id) => {
    setVaccinations((list) =>
      list.map((v) =>
        String(v.id) === String(id)
          ? { ...v, reminded: true }
          : v
      )
    )
  }, [])

  // CONTEXT VALUES

  const value = {
    owners,
    pets,
    doctors,
    appointments,
    records,
    invoices,
    payments,
    vaccinations,
    aiLog,

    loading,
    apiError,
    refreshClinicData: loadClinicData,

    addOwner,
    addPet,
    isSlotTaken,
    bookAppointment,
    setAppointmentStatus,
    saveConsultation,
    recordPayment,
    addVaccination,
    markReminded,

    ownerOf: (id) =>
      owners.find(
        (o) => String(o.id) === String(id)
      ),

    petOf: (id) =>
      pets.find(
        (p) => String(p.id) === String(id)
      ),

    doctorOf: (id) =>
      doctors.find(
        (d) => String(d.id) === String(id)
      ),
  }

  return (
    <Ctx.Provider value={value}>
      {children}
    </Ctx.Provider>
  )
}

export const useClinic = () => useContext(Ctx)

export const invoiceTotal = (inv) => {
  if (!inv) return 0

  if (inv.totalAmount !== undefined) {
    return Number(inv.totalAmount) || 0
  }

  return (inv.items || []).reduce(
    (sum, item) =>
      sum +
      Number(item.qty || 0) * Number(item.price || 0),
    0
  )
}

export const invoiceStatus = (inv) => {
  const total = invoiceTotal(inv)
  const paid = Number(inv?.paid || 0)

  if (paid >= total) return 'Paid'
  if (paid > 0) return 'Partial'

  return 'Unpaid'
}
