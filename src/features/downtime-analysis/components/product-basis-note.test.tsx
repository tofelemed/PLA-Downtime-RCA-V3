import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PRODUCT_BASIS_TEXT, ProductBasisNote } from './product-basis-note';

describe('ProductBasisNote (5.8, F11)', () => {
  it('says durations count whole periods when the server filtered by product', () => {
    render(<ProductBasisNote basis="period" />);
    expect(screen.getByTestId('product-basis-note')).toHaveTextContent(PRODUCT_BASIS_TEXT);
    expect(PRODUCT_BASIS_TEXT).toBe('Durations count whole periods that ran the selected product.');
  });

  it('shows nothing without a product filter or from an older server', () => {
    const { container, rerender } = render(<ProductBasisNote basis={null} />);
    expect(container).toBeEmptyDOMElement();
    rerender(<ProductBasisNote basis={undefined} />);
    expect(container).toBeEmptyDOMElement();
  });
});
