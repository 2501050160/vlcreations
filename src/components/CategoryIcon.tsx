'use client';

import {
  Crown,
  Feather,
  Flower2,
  Gem,
  Inbox,
  LayoutGrid,
  Link2,
  Moon,
  Paperclip,
  Sparkles,
  Star,
} from 'lucide-react';

interface CategoryIconProps {
  icon: string;
  className?: string;
}

export function CategoryIcon({ icon, className = 'w-4 h-4' }: CategoryIconProps) {
  switch (icon) {
    case 'all':
      return <LayoutGrid className={className} />;
    case 'gem':
      return <Gem className={className} />;
    case 'sparkles':
      return <Sparkles className={className} />;
    case 'flower':
      return <Flower2 className={className} />;
    case 'feather':
      return <Feather className={className} />;
    case 'moon':
      return <Moon className={className} />;
    case 'crown':
      return <Crown className={className} />;
    case 'star':
      return <Star className={className} />;
    case 'link':
      return <Link2 className={className} />;
    case 'pin':
      return <Paperclip className={className} />;
    case 'inbox':
    default:
      return <Inbox className={className} />;
  }
}
