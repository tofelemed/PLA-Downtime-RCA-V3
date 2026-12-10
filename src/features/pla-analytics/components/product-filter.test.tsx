import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/api/v2/queries/profiles', () => ({
  useProducts: () => ({
    data: {
      pages: [
        {
          items: [
            { id: 'p2', code: 'TRAIN-B', name: 'Train grade' },
            { id: 'p1', code: 'HD5502', name: 'Film grade' },
          ],
        },
      ],
    },
  }),
}));

const { ProductFilter } = await import('./product-filter');

describe('ProductFilter (5.8, F11)', () => {
  it('reads "All products" until one is chosen, then names it', () => {
    const field = () => screen.getByRole('combobox', { name: 'Products' });
    const { rerender } = render(<ProductFilter shown selected={[]} onChange={() => undefined} />);
    expect(field()).toHaveAttribute('placeholder', 'All products');
    rerender(<ProductFilter shown selected={['p1']} onChange={() => undefined} />);
    expect(field()).toHaveAttribute('placeholder', 'Film grade · HD5502');
    rerender(<ProductFilter shown selected={['p1', 'p2']} onChange={() => undefined} />);
    expect(field()).toHaveAttribute('placeholder', '2 products');
  });

  it('lists the plant’s enabled products by name', () => {
    render(<ProductFilter shown selected={[]} onChange={() => undefined} />);
    fireEvent.click(screen.getByRole('button', { name: 'Show all products' }));
    expect(screen.getByText('Film grade · HD5502')).toBeInTheDocument();
    expect(screen.getByText('Train grade · TRAIN-B')).toBeInTheDocument();
  });

  it('draws nothing unless shown', () => {
    const { container } = render(<ProductFilter selected={['p1']} onChange={() => undefined} />);
    expect(container).toBeEmptyDOMElement();
  });
});
