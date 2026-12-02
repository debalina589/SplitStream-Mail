import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import CheckTextPage from './CheckTextPage';

describe('CheckTextPage', () => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  const renderComponent = () =>
    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <CheckTextPage />
        </MemoryRouter>
      </QueryClientProvider>,
    );

  it('renders check text form with disabled submit when empty', () => {
    renderComponent();

    const submitBtn = screen.getByRole('button', { name: /check email/i });
    expect(submitBtn).toBeDisabled();

    expect(screen.getByText('0 / 50,000')).toBeInTheDocument();
  });

  it('fills sample text when sample link is clicked', () => {
    renderComponent();

    const sampleBtn = screen.getByRole('button', { name: /english/i });
    fireEvent.click(sampleBtn);

    const bodyTextarea = screen.getByLabelText(/email body/i);
    expect(bodyTextarea.value).toContain('Congratulations!');

    const submitBtn = screen.getByRole('button', { name: /check email/i });
    expect(submitBtn).not.toBeDisabled();
  });
});

