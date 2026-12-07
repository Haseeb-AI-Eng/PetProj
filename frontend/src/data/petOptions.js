export const PET_SPECIES = [
  'Dog',
  'Cat',
  'Rabbit',
  'Bird',
  'Cow',
  'Goat',
  'Hen',
  'Chicken',
  'Duck',
  'Goose',
  'Turkey',
  'Quail',
  'Pigeon',
  'Sheep',
  'Pig',
  'Buffalo',
  'Horse',
  'Donkey',
  'Camel',
  'Fish',
  'Turtle',
  'Tortoise',
  'Lizard',
  'Snake',
  'Frog',
  'Hamster',
  'Guinea pig',
  'Ferret',
  'Other',
]

export const PET_BREEDS = {
  Dog: ['Beagle', 'German Shepherd', 'Golden Retriever', 'Labrador Retriever', 'Poodle'],
  Cat: ['Bengal', 'British Shorthair', 'Domestic Shorthair', 'Maine Coon', 'Persian', 'Siamese'],
  Rabbit: ['Holland Lop', 'Lionhead', 'Netherland Dwarf'],
  Bird: ['African Grey', 'Cockatiel', 'Lovebird', 'Parakeet'],
  Cow: ['Holstein Friesian', 'Jersey', 'Sahiwal'],
  Goat: ['Barbari', 'Beetal', 'Kamori', 'Teddy'],
  Hen: ['Leghorn', 'Plymouth Rock', 'Rhode Island Red'],
}

export const animalSpeciesLabel = (animal) =>
  animal.species === 'Other' && animal.speciesDetails
    ? animal.speciesDetails
    : animal.species

export const countAnimals = (animals) =>
  animals.reduce((total, animal) => total + (Number(animal.animalCount) || 1), 0)
