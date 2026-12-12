import {
  Bath,
  BedDouble,
  Coffee,
  CookingPot,
  AirVent,
  Car,
  Dumbbell,
  Flower2,
  LampDesk,
  Mountain,
  Sofa,
  Sparkles,
  Sun,
  Tv,
  Waves,
  Wifi,
  Wine,
} from 'lucide-react';

const ICONS = {
  'wi-fi': Wifi,
  wifi: Wifi,
  ac: AirVent,
  'air conditioning': AirVent,
  tv: Tv,
  desk: LampDesk,
  balcony: Sun,
  'mini bar': Wine,
  minibar: Wine,
  'sofa bed': Sofa,
  bathtub: Bath,
  'city view': Mountain,
  'garden view': Flower2,
  'sea view': Waves,
  breakfast: Coffee,
  parking: Car,
  gym: Dumbbell,
  kitchenette: CookingPot,
  'king bed': BedDouble,
};

export default function AmenityIcon({ amenity, className = 'h-4 w-4' }) {
  const Icon = ICONS[String(amenity).toLowerCase()] || Sparkles;
  return <Icon className={className} aria-hidden="true" />;
}
