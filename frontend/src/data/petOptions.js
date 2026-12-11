
export const PET_SPECIES_GROUPS = {
  Companion: [
    'Dog',
    'Cat',
    'Rabbit',
    'Hamster',
    'Guinea pig',
    'Ferret',
  ],

  Livestock: [
    'Cow',
    'Buffalo',
    'Goat',
    'Sheep',
    'Pig',
    'Horse',
    'Donkey',
    'Camel',
  ],

  Poultry: [
    'Hen',
    'Chicken',
    'Duck',
    'Goose',
    'Turkey',
    'Quail',
  ],

  Birds: [
    'Bird',
    'Pigeon',
    'Parrot',
    'Canary',
    'Finch',
  ],

  Aquatic: [
    'Fish',
    'Shrimp',
  ],

  Reptiles: [
    'Turtle',
    'Tortoise',
    'Lizard',
    'Snake',
  ],

  Amphibians: [
    'Frog',
    'Salamander',
  ],
}

export const PET_SPECIES = [
  ...new Set([
    ...Object.values(PET_SPECIES_GROUPS).flat(),
    'Other',
  ]),
]

export const PET_BREEDS = {
  Dog: [
    'Beagle',
    'German Shepherd',
    'Golden Retriever',
    'Labrador Retriever',
    'Poodle',
    'Bulldog',
    'Rottweiler',
    'Siberian Husky',
    'Pomeranian',
    'Mixed Breed',
  ],

  Cat: [
    'Bengal',
    'British Shorthair',
    'Domestic Shorthair',
    'Maine Coon',
    'Persian',
    'Siamese',
    'Ragdoll',
    'Scottish Fold',
    'Mixed Breed',
  ],

  Rabbit: [
    'Holland Lop',
    'Lionhead',
    'Netherland Dwarf',
    'Dutch Rabbit',
    'Flemish Giant',
  ],

  Hamster: [
    'Syrian',
    'Dwarf Campbell',
    'Winter White',
    'Roborovski',
  ],

  'Guinea pig': [
    'American',
    'Abyssinian',
    'Peruvian',
    'Silkie',
  ],

  Ferret: [
    'Standard',
    'Angora',
  ],

  Cow: [
    'Holstein Friesian',
    'Jersey',
    'Sahiwal',
    'Cholistani',
    'Red Sindhi',
    'Tharparkar',
    'Dhani',
  ],

  Buffalo: [
    'Nili-Ravi',
    'Kundi',
    'Murrah',
    'Jafarabadi',
  ],

  Goat: [
    'Beetal',
    'Barbari',
    'Kamori',
    'Teddy',
    'Dera Din Panah',
    'Nachi',
    'Angora',
  ],

  Sheep: [
    'Kajli',
    'Lohi',
    'Thalli',
    'Balochi',
    'Rambouillet',
    'Merino',
  ],

  Pig: [
    'Yorkshire',
    'Landrace',
    'Duroc',
    'Hampshire',
  ],

  Horse: [
    'Arabian',
    'Thoroughbred',
    'Thoroughbred Cross',
    'Quarter Horse',
    'Friesian',
    'Marwari',
  ],

  Donkey: [
    'Standard Donkey',
    'Miniature Donkey',
    'Mammoth Donkey',
  ],

  Camel: [
    'Dromedary',
    'Bactrian',
  ],

  Hen: [
    'Leghorn',
    'Plymouth Rock',
    'Rhode Island Red',
    'Australorp',
    'Fayoumi',
  ],

  Chicken: [
    'Broiler',
    'Layer',
    'Desi',
    'Fayoumi',
    'Rhode Island Red',
  ],

  Duck: [
    'Pekin',
    'Khaki Campbell',
    'Muscovy',
    'Indian Runner',
  ],

  Goose: [
    'Embden',
    'Toulouse',
    'Chinese Goose',
  ],

  Turkey: [
    'Broad Breasted White',
    'Bronze',
    'Bourbon Red',
  ],

  Quail: [
    'Japanese Quail',
    'Bobwhite Quail',
  ],

  Bird: [
    'African Grey',
    'Cockatiel',
    'Lovebird',
    'Parakeet',
    'Budgerigar',
    'Macaw',
  ],

  Pigeon: [
    'Homing Pigeon',
    'Fantail',
    'King Pigeon',
    'Lahore Pigeon',
    'Tippler',
  ],

  Parrot: [
    'African Grey',
    'Macaw',
    'Cockatiel',
    'Amazon Parrot',
    'Lovebird',
  ],

  Canary: [
    'Gloster',
    'Roller',
    'Yorkshire Canary',
  ],

  Finch: [
    'Zebra Finch',
    'Gouldian Finch',
    'Society Finch',
  ],

  Fish: [
    'Goldfish',
    'Koi',
    'Betta',
    'Guppy',
    'Tilapia',
    'Catfish',
    'Carp',
    'Trout',
  ],

  Shrimp: [
    'Cherry Shrimp',
    'Amano Shrimp',
    'Ghost Shrimp',
  ],

  Turtle: [
    'Red-eared Slider',
    'Painted Turtle',
    'Musk Turtle',
  ],

  Tortoise: [
    'Indian Star Tortoise',
    'Sulcata',
    'Leopard Tortoise',
  ],

  Lizard: [
    'Bearded Dragon',
    'Leopard Gecko',
    'Iguana',
    'Crested Gecko',
  ],

  Snake: [
    'Ball Python',
    'Corn Snake',
    'King Snake',
    'Boa Constrictor',
  ],

  Frog: [
    'Tree Frog',
    'Bullfrog',
    'Dart Frog',
  ],

  Salamander: [
    'Axolotl',
    'Fire Salamander',
    'Tiger Salamander',
  ],
}

export const animalSpeciesLabel = (animal) =>
  animal.species === 'Other' && animal.speciesDetails
    ? animal.speciesDetails
    : animal.species

export const countAnimals = (animals = []) =>
  animals.reduce(
    (total, animal) => total + (Number(animal.animalCount) || 1),
    0,
  )

export const getSpeciesCategory = (species) => {
  return (
    Object.entries(PET_SPECIES_GROUPS).find(([, speciesList]) =>
      speciesList.includes(species),
    )?.[0] || 'Other'
  )
}
