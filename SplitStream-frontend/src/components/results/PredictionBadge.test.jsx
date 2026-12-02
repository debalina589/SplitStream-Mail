import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import PredictionBadge from './PredictionBadge';

describe('PredictionBadge', () => {
  it('renders Spam with ✖ and text', () => {
    render(<PredictionBadge label="spam" confidence={0.94} />);
    expect(screen.getByText('Spam')).toBeInTheDocument();
    expect(screen.getByText('✖')).toBeInTheDocument();
    expect(screen.getByText('(94% confidence)')).toBeInTheDocument();
  });

  it('renders Not Spam with ✔ and text', () => {
    render(<PredictionBadge label="not_spam" confidence={0.12} />);
    expect(screen.getByText('Not Spam')).toBeInTheDocument();
    expect(screen.getByText('✔')).toBeInTheDocument();
  });
});

