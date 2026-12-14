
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

    // Show appointments containing at least one pet
    // belonging to the signed-in owner.
    // Supports both new multi-pet and legacy appointments.
    appointments: clinic.appointments.filter((item) => {
      const appointmentPetIds =
        Array.isArray(item.petIds) && item.petIds.length > 0
          ? item.petIds.map(String)
          : [String(item.petId)]

      return appointmentPetIds.some((id) => petIds.has(id))
    }),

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
