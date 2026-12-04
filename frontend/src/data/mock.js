// Sample data used until the backend API is connected.
import { iso } from '../lib/format'

const owners = [
  { id: 'o1', name: 'Hamza Sheikh', phone: '0300-1234567', email: 'hamza.sheikh@example.com', address: 'House 12, Block B' },
  { id: 'o2', name: 'Maria Fatima', phone: '0321-7654321', email: 'maria.fatima@example.com', address: 'Flat 4, Park View Apartments' },
  { id: 'o3', name: 'Usman Tariq', phone: '0333-1122334', email: 'usman.tariq@example.com', address: 'House 87, Street 5' },
  { id: 'o4', name: 'Zainab Ali', phone: '0345-5566778', email: 'zainab.ali@example.com', address: 'House 3, Garden Road' },
  { id: 'o5', name: 'Daniyal Qureshi', phone: '0301-9988776', email: 'daniyal.q@example.com', address: 'House 45, Phase 2' },
  { id: 'o6', name: 'Rabia Noor', phone: '0312-4455667', email: 'rabia.noor@example.com', address: 'Flat 9, Lake Heights' },
]

const pets = [
  { id: 'p1', ownerId: 'o1', name: 'Bruno', species: 'Dog', breed: 'Labrador', gender: 'Male', dob: iso(-365 * 4), weight: 28 },
  { id: 'p2', ownerId: 'o1', name: 'Luna', species: 'Cat', breed: 'Persian', gender: 'Female', dob: iso(-365 * 2), weight: 3.8 },
  { id: 'p3', ownerId: 'o2', name: 'Max', species: 'Dog', breed: 'German Shepherd', gender: 'Male', dob: iso(-365 * 6), weight: 34 },
  { id: 'p4', ownerId: 'o3', name: 'Milo', species: 'Cat', breed: 'Siamese', gender: 'Male', dob: iso(-365), weight: 4.1 },
  { id: 'p5', ownerId: 'o4', name: 'Coco', species: 'Rabbit', breed: 'Holland Lop', gender: 'Female', dob: iso(-365 * 2), weight: 1.6 },
  { id: 'p6', ownerId: 'o5', name: 'Rocky', species: 'Dog', breed: 'Beagle', gender: 'Male', dob: iso(-365 * 3), weight: 12 },
  { id: 'p7', ownerId: 'o6', name: 'Bella', species: 'Cat', breed: 'Domestic Shorthair', gender: 'Female', dob: iso(-365 * 5), weight: 4.4 },
  { id: 'p8', ownerId: 'o2', name: 'Daisy', species: 'Dog', breed: 'Golden Retriever', gender: 'Female', dob: iso(-365 * 8), weight: 30 },
]

const doctors = [
  { id: 'd1', name: 'Dr. Ayesha Khan', specialization: 'General Practice', hours: 'Mon-Sat, 09:00-17:00' },
  { id: 'd2', name: 'Dr. Omar Siddiqui', specialization: 'Surgery', hours: 'Mon-Fri, 09:00-17:00' },
  { id: 'd3', name: 'Dr. Sara Malik', specialization: 'Dermatology', hours: 'Tue-Sat, 10:00-16:00' },
]

const appointments = [
  { id: 'a1', petId: 'p1', doctorId: 'd1', date: iso(0), time: '09:00', status: 'Confirmed', reason: 'Annual check-up' },
  { id: 'a2', petId: 'p3', doctorId: 'd2', date: iso(0), time: '10:30', status: 'Confirmed', reason: 'Limping on rear leg' },
  { id: 'a3', petId: 'p4', doctorId: 'd1', date: iso(0), time: '11:00', status: 'Pending', reason: 'Vomiting since yesterday' },
  { id: 'a4', petId: 'p7', doctorId: 'd3', date: iso(0), time: '14:00', status: 'Confirmed', reason: 'Skin itching and hair loss' },
  { id: 'a5', petId: 'p2', doctorId: 'd1', date: iso(1), time: '09:30', status: 'Pending', reason: 'Vaccination' },
  { id: 'a6', petId: 'p5', doctorId: 'd1', date: iso(2), time: '12:00', status: 'Confirmed', reason: 'Dental check' },
  { id: 'a7', petId: 'p6', doctorId: 'd1', date: iso(-1), time: '10:00', status: 'Completed', reason: 'Ear scratching' },
  { id: 'a8', petId: 'p8', doctorId: 'd2', date: iso(-3), time: '15:00', status: 'Completed', reason: 'Stiffness after rest' },
  { id: 'a9', petId: 'p3', doctorId: 'd1', date: iso(-5), time: '16:00', status: 'Cancelled', reason: 'Grooming advice' },
  { id: 'a10', petId: 'p1', doctorId: 'd1', date: iso(-6), time: '11:30', status: 'Completed', reason: 'Vaccination' },
  { id: 'a11', petId: 'p2', doctorId: 'd1', date: iso(-9), time: '09:00', status: 'Completed', reason: 'Routine check' },
]

const records = [
  {
    id: 'r1', appointmentId: 'a7', petId: 'p6', doctorId: 'd1', date: iso(-1),
    symptoms: 'Ear scratching, head shaking', diagnosis: 'Mild ear infection',
    treatment: 'Ear cleaning and topical treatment', notes: 'Recheck in one week if no improvement.',
    prescriptions: [{ medicine: 'Ear drops (per formulary)', dose: 'As directed', frequency: 'Twice daily', duration: '7 days' }],
  },
  {
    id: 'r2', appointmentId: 'a8', petId: 'p8', doctorId: 'd2', date: iso(-3),
    symptoms: 'Stiffness after rest, slower on walks', diagnosis: 'Early joint wear',
    treatment: 'Weight management and joint supplement', notes: 'Gentle exercise only. Review in one month.',
    prescriptions: [{ medicine: 'Joint supplement', dose: 'As directed', frequency: 'Once daily', duration: '30 days' }],
  },
  {
    id: 'r3', appointmentId: 'a10', petId: 'p1', doctorId: 'd1', date: iso(-6),
    symptoms: 'None. Vaccination visit', diagnosis: 'Healthy',
    treatment: 'Vaccination given', notes: '', prescriptions: [],
  },
  {
    id: 'r4', appointmentId: 'a11', petId: 'p2', doctorId: 'd1', date: iso(-9),
    symptoms: 'None. Routine check', diagnosis: 'Healthy',
    treatment: 'No treatment needed', notes: 'Weight stable.', prescriptions: [],
  },
]

const invoices = [
  { id: 'i1', appointmentId: 'a7', petId: 'p6', date: iso(-1), paid: 4500, items: [
    { description: 'Consultation fee', qty: 1, price: 2500 },
    { description: 'Ear cleaning', qty: 1, price: 800 },
    { description: 'Medication', qty: 1, price: 1200 },
  ] },
  { id: 'i2', appointmentId: 'a8', petId: 'p8', date: iso(-3), paid: 3000, items: [
    { description: 'Consultation fee', qty: 1, price: 2500 },
    { description: 'X-ray', qty: 1, price: 3500 },
  ] },
  { id: 'i3', appointmentId: 'a10', petId: 'p1', date: iso(-6), paid: 0, items: [
    { description: 'Consultation fee', qty: 1, price: 2500 },
    { description: 'Vaccine', qty: 1, price: 1800 },
  ] },
  { id: 'i4', appointmentId: 'a11', petId: 'p2', date: iso(-9), paid: 2500, items: [
    { description: 'Consultation fee', qty: 1, price: 2500 },
  ] },
]

const vaccinations = [
  { id: 'v1', petId: 'p1', vaccine: 'Rabies', givenOn: iso(-300), nextDue: iso(65), doctorId: 'd1', reminded: false },
  { id: 'v2', petId: 'p1', vaccine: 'DHPP', givenOn: iso(-6), nextDue: iso(359), doctorId: 'd1', reminded: false },
  { id: 'v3', petId: 'p3', vaccine: 'Rabies', givenOn: iso(-400), nextDue: iso(-35), doctorId: 'd2', reminded: false },
  { id: 'v4', petId: 'p2', vaccine: 'FVRCP', givenOn: iso(-350), nextDue: iso(10), doctorId: 'd1', reminded: false },
  { id: 'v5', petId: 'p4', vaccine: 'FVRCP', givenOn: iso(-60), nextDue: iso(305), doctorId: 'd1', reminded: false },
  { id: 'v6', petId: 'p6', vaccine: 'DHPP', givenOn: iso(-200), nextDue: iso(165), doctorId: 'd1', reminded: false },
  { id: 'v7', petId: 'p8', vaccine: 'Rabies', givenOn: iso(-380), nextDue: iso(-15), doctorId: 'd2', reminded: false },
  { id: 'v8', petId: 'p5', vaccine: 'Myxomatosis', givenOn: iso(-340), nextDue: iso(25), doctorId: 'd1', reminded: false },
]

export const monthlyRevenue = [
  { month: 'Jul', amount: 182000 },
  { month: 'Aug', amount: 196500 },
  { month: 'Sep', amount: 171000 },
  { month: 'Oct', amount: 214000 },
  { month: 'Nov', amount: 228500 },
  { month: 'Dec', amount: 96000 },
]

export const seed = { owners, pets, doctors, appointments, records, invoices, vaccinations }

export const DEMO_USERS = {
  admin: { name: 'Clinic Admin', role: 'admin' },
  doctor: { name: 'Dr. Ayesha Khan', role: 'doctor', doctorId: 'd1' },
  receptionist: { name: 'Bilal Ahmed', role: 'receptionist' },
  owner: { name: 'Hamza Sheikh', role: 'owner', ownerId: 'o1' },
}
