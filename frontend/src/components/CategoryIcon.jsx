import React from 'react';
import {
  ShoppingBasket,
  CupSoda,
  Croissant,
  Tv,
  Coffee,
  Home,
  Sparkles,
  Shirt,
  Baby,
  SprayCan,
  BadgeCheck,
  UtensilsCrossed,
} from 'lucide-react';

const ICONS = {
  ShoppingBasket,
  CupSoda,
  Croissant,
  Tv,
  Coffee,
  Home,
  Sparkles,
  Shirt,
  Baby,
  SprayCan,
  BadgeCheck,
  UtensilsCrossed,
};

export default function CategoryIcon({ name, className = 'w-4 h-4' }) {
  const Icon = ICONS[name] || ShoppingBasket;
  return <Icon className={className} />;
}
