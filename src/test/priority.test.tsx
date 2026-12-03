import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import App from '../App';

describe('Task Priority Level', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('defaults new tasks to Medium priority and allows choosing High', async () => {
    render(<App />);

    // Create task with default priority (Medium)
    fireEvent.click(screen.getByRole('button', { name: /Add Task/i }));
    fireEvent.change(screen.getByPlaceholderText(/Update client presentation slides/i), {
      target: { value: 'Default priority task' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Create Task' }));

    await waitFor(() => {
      expect(screen.getByText('Default priority task')).toBeInTheDocument();
    });

    const defaultCard = screen.getByText('Default priority task').closest('div.group') as HTMLElement;
    expect(within(defaultCard).getByText('Medium')).toBeInTheDocument();

    // Create task with High priority
    fireEvent.click(screen.getByRole('button', { name: /Add Task/i }));
    fireEvent.change(screen.getByPlaceholderText(/Update client presentation slides/i), {
      target: { value: 'High priority task' },
    });
    const prioritySelect = screen.getAllByRole('combobox').find((el) =>
      Array.from((el as HTMLSelectElement).options).some((o) => o.text === 'High Priority' && o.value === 'high')
    ) as HTMLSelectElement;
    fireEvent.change(prioritySelect, { target: { value: 'high' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create Task' }));

    await waitFor(() => {
      expect(screen.getByText('High priority task')).toBeInTheDocument();
    });

    const highCard = screen.getByText('High priority task').closest('div.group') as HTMLElement;
    expect(within(highCard).getByText('High')).toBeInTheDocument();
  });

  it('edits an existing task priority', async () => {
    render(<App />);

    const targetCard = screen.getByText('Finalize Q3 roadmap review').closest('div.group') as HTMLElement;
    fireEvent.click(within(targetCard).getByLabelText('Edit task'));

    const prioritySelect = screen.getAllByRole('combobox').find((el) =>
      Array.from((el as HTMLSelectElement).options).some((o) => o.text === 'Low Priority' && o.value === 'low')
    ) as HTMLSelectElement;
    fireEvent.change(prioritySelect, { target: { value: 'low' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));

    await waitFor(() => {
      const updatedCard = screen.getByText('Finalize Q3 roadmap review').closest('div.group') as HTMLElement;
      expect(within(updatedCard).getByText('Low')).toBeInTheDocument();
    });
  });

  it('normalizes missing or invalid priority from localStorage to Medium', () => {
    localStorage.setItem(
      'task_tracker_tasks_v1',
      JSON.stringify([
        {
          id: 'legacy-1',
          title: 'Legacy task without priority',
          status: 'todo',
          category: 'Work',
          createdAt: new Date().toISOString(),
        },
        {
          id: 'legacy-2',
          title: 'Corrupt priority task',
          status: 'todo',
          priority: 'urgent',
          category: 'Work',
          createdAt: new Date().toISOString(),
        },
      ])
    );

    render(<App />);

    const card1 = screen.getByText('Legacy task without priority').closest('div.group') as HTMLElement;
    expect(within(card1).getByText('Medium')).toBeInTheDocument();

    const card2 = screen.getByText('Corrupt priority task').closest('div.group') as HTMLElement;
    expect(within(card2).getByText('Medium')).toBeInTheDocument();
  });

  it('filters by priority and resets back to All Priorities', async () => {
    render(<App />);

    const filterSelect = screen.getByLabelText('Filter by priority') as HTMLSelectElement;
    fireEvent.change(filterSelect, { target: { value: 'high' } });

    await waitFor(() => {
      expect(screen.getByText('Finalize Q3 roadmap review')).toBeInTheDocument();
      expect(screen.queryByText('Prepare design assets for landing page')).not.toBeInTheDocument();
      expect(screen.queryByText('Weekly grocery run and meal prep')).not.toBeInTheDocument();
    });

    fireEvent.click(screen.getByText('Reset'));

    await waitFor(() => {
      expect(filterSelect.value).toBe('all');
      expect(screen.getByText('Prepare design assets for landing page')).toBeInTheDocument();
      expect(screen.getByText('Weekly grocery run and meal prep')).toBeInTheDocument();
    });
  });

  it('sorts tasks by Priority (High to Low) and Priority (Low to High)', async () => {
    render(<App />);

    const sortSelect = screen.getByLabelText('Sort tasks') as HTMLSelectElement;

    fireEvent.change(sortSelect, { target: { value: 'priorityDesc' } });
    await waitFor(() => {
      const titles = screen.getAllByLabelText('Edit task').map((btn) =>
        btn.closest('div.group')?.textContent || ''
      );
      const highIdx = titles.findIndex((t) => t.includes('Finalize Q3 roadmap review'));
      const medIdx = titles.findIndex((t) => t.includes('Prepare design assets for landing page'));
      const lowIdx = titles.findIndex((t) => t.includes('Weekly grocery run and meal prep'));
      expect(highIdx).toBeLessThan(medIdx);
      expect(medIdx).toBeLessThan(lowIdx);
    });

    fireEvent.change(sortSelect, { target: { value: 'priorityAsc' } });
    await waitFor(() => {
      const titles = screen.getAllByLabelText('Edit task').map((btn) =>
        btn.closest('div.group')?.textContent || ''
      );
      const highIdx = titles.findIndex((t) => t.includes('Finalize Q3 roadmap review'));
      const medIdx = titles.findIndex((t) => t.includes('Prepare design assets for landing page'));
      const lowIdx = titles.findIndex((t) => t.includes('Weekly grocery run and meal prep'));
      expect(lowIdx).toBeLessThan(medIdx);
      expect(medIdx).toBeLessThan(highIdx);
    });
  });
});
