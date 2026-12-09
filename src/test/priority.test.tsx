import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import App from '../App';
import type { Task, Priority, Status } from '../types/task';

const KEY = 'task_tracker_tasks_v1';
const today = new Date().toISOString().split('T')[0];
const past = new Date(Date.now() - 86400000 * 3).toISOString().split('T')[0];

const mk = (
  id: string,
  title: string,
  priority: Priority | string,
  extra: Partial<Task> = {}
): Task => ({
  id,
  title,
  status: 'todo' as Status,
  priority: priority as Priority,
  category: 'Work',
  createdAt: '2024-01-01T00:00:00.000Z',
  ...extra
});

const seed = (tasks: Task[]) => localStorage.setItem(KEY, JSON.stringify(tasks));

const card = (title: string) => screen.getByText(title).closest('.group') as HTMLElement;
const titles = () =>
  screen
    .getAllByText(/^T-/)
    .map(e => e.textContent);

describe('Task priority', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('new-task form has three options with Medium selected', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /Add Task/i }));
    const select = screen.getByDisplayValue('Medium Priority') as HTMLSelectElement;
    expect(Array.from(select.options).map(o => [o.value, o.textContent])).toEqual([
      ['low', 'Low Priority'],
      ['medium', 'Medium Priority'],
      ['high', 'High Priority']
    ]);
  });

  it.each([
    ['low', 'Low', 'bg-sky-50 text-sky-700 border-sky-200'],
    ['medium', 'Medium', 'bg-amber-50 text-amber-700 border-amber-200'],
    ['high', 'High', 'bg-rose-50 text-rose-700 border-rose-200']
  ])('creates a %s task with its badge', (value, label, classes) => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /Add Task/i }));
    fireEvent.change(screen.getByPlaceholderText(/Update client presentation slides/i), {
      target: { value: 'New ' + value }
    });
    fireEvent.change(screen.getByDisplayValue('Medium Priority'), { target: { value } });
    fireEvent.click(screen.getByRole('button', { name: 'Create Task' }));
    const badge = within(card('New ' + value)).getByText(label);
    classes.split(' ').forEach(c => expect(badge).toHaveClass(c));
    expect(JSON.parse(localStorage.getItem(KEY)!)[0].priority).toBe(value);
  });

  it('edits priority and it persists after remount', () => {
    seed([mk('a', 'T-A', 'low', { description: 'keep me', dueDate: today })]);
    const { unmount } = render(<App />);
    fireEvent.click(screen.getByLabelText('Edit task'));
    fireEvent.change(screen.getByDisplayValue('Low Priority'), { target: { value: 'high' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));
    unmount();
    render(<App />);
    expect(within(card('T-A')).getByText('High')).toBeInTheDocument();
    const saved = JSON.parse(localStorage.getItem(KEY)!)[0];
    expect(saved).toMatchObject({
      id: 'a',
      createdAt: '2024-01-01T00:00:00.000Z',
      description: 'keep me',
      dueDate: today,
      priority: 'high'
    });
  });

  it('normalises an unknown stored priority to Medium', () => {
    seed([mk('a', 'T-A', 'urgent')]);
    render(<App />);
    expect(within(card('T-A')).getByText('Medium')).toBeInTheDocument();
  });

  it('shows the badge on completed tasks', () => {
    seed([mk('a', 'T-A', 'high', { status: 'completed' })]);
    render(<App />);
    expect(within(card('T-A')).getByText('High')).toBeInTheDocument();
  });

  it('sorts High, Medium, Low and newest first on ties', () => {
    seed([
      mk('1', 'T-low', 'low'),
      mk('2', 'T-high-old', 'high', { createdAt: '2024-01-01T00:00:00.000Z' }),
      mk('3', 'T-med', 'medium'),
      mk('4', 'T-high-new', 'high', { createdAt: '2024-02-01T00:00:00.000Z' })
    ]);
    render(<App />);
    fireEvent.change(screen.getByLabelText('Sort tasks'), { target: { value: 'priorityDesc' } });
    expect(titles()).toEqual(['T-high-new', 'T-high-old', 'T-med', 'T-low']);
  });

  it('filters by priority, with status, and shows the empty state', () => {
    seed([
      mk('1', 'T-low', 'low'),
      mk('2', 'T-high-todo', 'high'),
      mk('3', 'T-high-done', 'high', { status: 'completed' }),
      mk('4', 'T-med', 'medium')
    ]);
    render(<App />);
    const filter = screen.getByLabelText('Filter by priority');
    fireEvent.change(filter, { target: { value: 'high' } });
    expect(titles().sort()).toEqual(['T-high-done', 'T-high-todo']);
    fireEvent.change(filter, { target: { value: 'low' } });
    expect(titles()).toEqual(['T-low']);
    fireEvent.change(filter, { target: { value: 'medium' } });
    expect(titles()).toEqual(['T-med']);
    fireEvent.change(filter, { target: { value: 'all' } });
    expect(titles()).toHaveLength(4);
    fireEvent.change(filter, { target: { value: 'high' } });
    fireEvent.click(screen.getByRole('button', { name: 'Completed' }));
    expect(titles()).toEqual(['T-high-done']);
    fireEvent.change(filter, { target: { value: 'low' } });
    expect(screen.getByText('No tasks found')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Clear all filters' })).toBeInTheDocument();
  });

  it('marks only open High tasks as critical', () => {
    seed([
      mk('1', 'T-high', 'high'),
      mk('2', 'T-done', 'high', { status: 'completed' }),
      mk('3', 'T-med', 'medium'),
      mk('4', 'T-low', 'low'),
      mk('5', 'T-late', 'high', { dueDate: past })
    ]);
    render(<App />);
    expect(card('T-high')).toHaveClass('border-l-4', 'border-l-rose-500');
    expect(card('T-done')).not.toHaveClass('border-l-4');
    expect(card('T-med')).not.toHaveClass('border-l-4');
    expect(card('T-low')).not.toHaveClass('border-l-4');
    expect(card('T-late')).toHaveClass('border-l-rose-500', 'border-rose-200');
    expect(within(card('T-late')).getByText('(Overdue)')).toBeInTheDocument();
  });
});
