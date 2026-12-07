
import { useClinic } from './ClinicContext'
import { useAuth } from './AuthContext'

// Return clinic data according to the signed-in user's role.
export function useScoped() {
  const clinic = useClinic()
  const { user } = useAuth()

  // Handle logged-out or not-yet-loaded user
  if (!user) return clinic

  // Admin, doctor and receptionist can access clinic-level data
  if (user.role !== 'owner') return clinic

  // Pet owners can only see their own pets
  const ownerId = String(user.ownerId)

  const pets = clinic.pets.filter(
    (pet) => String(pet.ownerId) === ownerId
  )

  const petIds = new Set(
    pets.map((pet) => String(pet.id))
  )

  return {
    ...clinic,

    pets,

    owners: clinic.owners.filter(
      (owner) => String(owner.id) === ownerId
    ),

    appointments: clinic.appointments.filter(
      (item) => petIds.has(String(item.petId))
    ),

    invoices: clinic.invoices.filter(
      (item) => petIds.has(String(item.petId))
    ),

    vaccinations: clinic.vaccinations.filter(
      (item) => petIds.has(String(item.petId))
    ),

    records: clinic.records.filter(
      (item) => petIds.has(String(item.petId))
    ),
  }
}
