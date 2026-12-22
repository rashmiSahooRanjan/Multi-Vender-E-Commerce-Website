import { describe, expect, it } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { formatINR, calculateDiscountPercent, slugify } from '@mosaicmarket/shared';
import { Badge, Button } from '../components/ui/Primitives';
import { VirtualTryOnModal } from '../components/VirtualTryOnModal';

describe('MosaicMarket Shared & UI Primitives', () => {
  it('formats INR currency properly', () => {
    expect(formatINR(2999)).toContain('2,999');
  });

  it('calculates discount percentage accurately', () => {
    expect(calculateDiscountPercent(5000, 3000)).toBe(40);
    expect(calculateDiscountPercent(1000, 1200)).toBe(0);
  });

  it('slugifies product titles cleanly', () => {
    expect(slugify('SonicCore ANC Headphones Pro!')).toBe('soniccore-anc-headphones-pro');
  });

  it('renders Badge and Button components cleanly', () => {
    render(
      <div>
        <Badge variant="ai">AI Trust Lens</Badge>
        <Button>Plan Mission</Button>
      </div>
    );
    expect(screen.getByText('AI Trust Lens')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /plan mission/i })).toBeInTheDocument();
  });

  it('renders 3D Virtual Try-On Studio and switches between all 6 person models', () => {
    render(
      <VirtualTryOnModal
        open={true}
        onClose={() => {}}
        onAddToCart={() => {}}
        product={{
          _id: 'p1',
          title: 'StrideLab CloudKnit Sneakers',
          brand: 'StrideLab',
          price: 1899,
          categorySlug: 'footwear',
          images: ['https://example.com/shoe.jpg'],
        }}
      />
    );
    expect(screen.getByText(/3D Virtual Try-On Studio/i)).toBeInTheDocument();
    for (const label of ['Male', 'Female', 'Child', 'Adult', 'Young Person', 'Old Person']) {
      fireEvent.click(screen.getByRole('button', { name: new RegExp(`^${label}`) }));
      expect(screen.getByText(new RegExp(`3D View • ${label}`))).toBeInTheDocument();
    }
  });
});
