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
};

export default function CategoryIcon({ name, className = 'w-4 h-4' }) {
  const Icon = ICONS[name] || ShoppingBasket;
  return <Icon className={className} />;
}
