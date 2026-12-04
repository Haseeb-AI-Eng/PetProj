import { useClinic } from './ClinicContext'
import { useAuth } from './AuthContext'

// Returns clinic data limited to what the signed-in role may see.
// Pet owners only get their own pets and the records linked to them.
export function useScoped() {
  const clinic = useClinic()
  const { user } = useAuth()
  if (user.role !== 'owner') return clinic

  const pets = clinic.pets.filter((p) => p.ownerId === user.ownerId)
  const ids = new Set(pets.map((p) => p.id))
  return {
    ...clinic,
    pets,
    owners: clinic.owners.filter((o) => o.id === user.ownerId),
    appointments: clinic.appointments.filter((a) => ids.has(a.petId)),
    invoices: clinic.invoices.filter((i) => ids.has(i.petId)),
    vaccinations: clinic.vaccinations.filter((v) => ids.has(v.petId)),
    records: clinic.records.filter((r) => ids.has(r.petId)),
  }
}
