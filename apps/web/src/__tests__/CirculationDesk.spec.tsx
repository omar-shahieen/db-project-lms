import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MantineProvider } from '@mantine/core';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router';
import { CirculationDeskPage } from '../pages/CirculationDeskPage';
import { libraryTheme } from '../styles/theme';

function renderDesk() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <MantineProvider theme={libraryTheme}>
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <CirculationDeskPage />
        </MemoryRouter>
      </QueryClientProvider>
    </MantineProvider>,
  );
}

describe('CirculationDeskPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('displays confirmation on issue and maps 409 error to 5-loan limit message', async () => {
    let issueCallCount = 0;
    vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      const url = typeof input === 'string' ? input : input.url;
      if (url.includes('/api/members')) {
        return Promise.resolve(
          new Response(
            JSON.stringify([
              {
                memberId: 1,
                name: 'Omar Farouk',
                email: 'omar.farouk@example.com',
                phone: null,
                joinDate: '2025-09-01',
                membershipExpiry: '2027-09-01',
                activeLoanCount: 5,
                unpaidFineTotal: 0,
              },
            ]),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          ),
        );
      }
      if (url.includes('/api/copies')) {
        return Promise.resolve(
          new Response(
            JSON.stringify([
              {
                copyId: 18,
                bookId: 12,
                title: 'How to Solve It',
                isbn: '978-0691125886',
                shelfLocation: 'MAT-601-A1',
                status: 'available',
                activeLoanId: null,
                borrowerName: null,
                dueDate: null,
                daysLate: 0,
              },
            ]),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          ),
        );
      }
      if (url.includes('/api/loans/issue')) {
        issueCallCount += 1;
        if (issueCallCount === 1) {
          return Promise.resolve(
            new Response(
              JSON.stringify({
                loanId: 25,
                copyId: 18,
                memberId: 1,
                memberName: 'Omar Farouk',
                dueDate: '2026-12-01',
              }),
              { status: 201, headers: { 'Content-Type': 'application/json' } },
            ),
          );
        }
        return Promise.resolve(
          new Response(
            JSON.stringify({
              message:
                'This member already has 5 active loans. Return a copy first.',
            }),
            { status: 409, headers: { 'Content-Type': 'application/json' } },
          ),
        );
      }
      return Promise.resolve(new Response('[]', { status: 200 }));
    });

    renderDesk();

    await waitFor(() => {
      expect(screen.getByPlaceholderText(/select member/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByPlaceholderText(/select member/i));
    await waitFor(() => {
      expect(screen.getByText(/Omar Farouk/i)).toBeInTheDocument();
    });
    fireEvent.click(screen.getByText(/Omar Farouk/i));

    fireEvent.click(screen.getByPlaceholderText(/select a physical copy/i));
    await waitFor(() => {
      expect(screen.getByText(/How to Solve It/i)).toBeInTheDocument();
    });
    fireEvent.click(screen.getByText(/How to Solve It/i));

    fireEvent.click(screen.getByRole('button', { name: /issue copy/i }));
    await waitFor(() => {
      expect(screen.getByText(/Due 2026-12-01/i)).toBeInTheDocument();
    });

    // Select copy again and trigger 409 error
    fireEvent.click(screen.getByPlaceholderText(/select a physical copy/i));
    await waitFor(() => {
      expect(screen.getByText(/How to Solve It/i)).toBeInTheDocument();
    });
    fireEvent.click(screen.getByText(/How to Solve It/i));
    fireEvent.click(screen.getByRole('button', { name: /issue copy/i }));

    await waitFor(() => {
      expect(
        screen.getByText(/already has 5 active loans/i),
      ).toBeInTheDocument();
    });
  });
});
