import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';

describe('smoke', () => {
  it('renders', () => {
    render(<p>SplitStream Mail</p>);
    expect(screen.getByText('SplitStream Mail')).toBeInTheDocument();
  });
});

