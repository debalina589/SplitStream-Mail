import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import LinkIndicatorsCard from './LinkIndicatorsCard';

describe('LinkIndicatorsCard', () => {
  const sampleLinks = [
    {
      url: 'http://192.168.0.5/login',
      indicators: ['ip_host'],
      severity: 'high',
    },
  ];

  it('renders URLs without <a> tag', () => {
    const { container } = render(
      <LinkIndicatorsCard links={sampleLinks} linkSummary="warning" />,
    );

    expect(screen.getByText('http://192.168.0.5/login')).toBeInTheDocument();

    // Verify there is NO <a> element anywhere in the card
    const anchorElements = container.querySelectorAll('a');
    expect(anchorElements.length).toBe(0);

    // Verify Copy button is present
    expect(screen.getByText('Copy URL')).toBeInTheDocument();

    // Verify Disclaimer D3 is present
    expect(
      screen.getByText('Link checks are indicators only. Links were not opened.'),
    ).toBeInTheDocument();
  });

  it('renders empty state when no links found', () => {
    render(<LinkIndicatorsCard links={[]} linkSummary="no_links" />);
    expect(screen.getByText('No links were found in this email body.')).toBeInTheDocument();
  });
});

