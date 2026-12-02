import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { App } from '../App';

describe('App starter', () => {
  it('renders Accountable', () => {
    render(<App />);
    expect(screen.getByText('Accountable')).toBeInTheDocument();
  });
});
