import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { KindBadge, LanguageBadge } from './Badge';
import { Button } from './Button';

describe('Button', () => {
  it('fires onClick and is disabled while loading', () => {
    const onClick = vi.fn();
    const { rerender } = render(<Button onClick={onClick}>Save</Button>);
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(onClick).toHaveBeenCalledOnce();

    rerender(
      <Button onClick={onClick} loading>
        Save
      </Button>,
    );
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
  });
});

describe('Badges', () => {
  it('renders language label and kind', () => {
    render(
      <>
        <LanguageBadge language="cpp" />
        <KindBadge kind="COMPONENT" />
      </>,
    );
    expect(screen.getByText('C++')).toBeInTheDocument();
    expect(screen.getByText('Component')).toBeInTheDocument();
  });
});
