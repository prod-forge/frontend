import type { ComponentProps } from 'react';

import { DESCRIPTION_MAX_LENGTH, descriptionSchema } from '@prod-forge-todolist-frontend/core';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

import { EditableDescription } from './editable-description';

const renderDescription = (
  overrides: Partial<ComponentProps<typeof EditableDescription>> = {},
): ReturnType<typeof render> =>
  render(<EditableDescription onSubmit={vi.fn()} schema={descriptionSchema} value="Pick up milk" {...overrides} />);

describe('EditableDescription', () => {
  describe('negative cases', () => {
    it('associates the validation error with the description field', async () => {
      const user = userEvent.setup();
      renderDescription({ schema: z.string().max(5, 'Max 5 characters'), value: 'Short' });

      await user.click(screen.getByRole('button', { name: /edit description/i }));
      const field = screen.getByRole('textbox', { name: /description/i });
      await user.clear(field);
      await user.type(field, 'Too long{Enter}');

      expect(field).toHaveAccessibleDescription('Max 5 characters');
    });

    it('renders an empty-state placeholder when value is empty', () => {
      renderDescription({ value: '' });

      expect(screen.getByText(/no description/i)).toBeInTheDocument();
    });

    it('inserts a newline on Shift+Enter without submitting', async () => {
      const onSubmit = vi.fn();
      const user = userEvent.setup();
      renderDescription({ onSubmit, value: 'Line one' });

      await user.click(screen.getByRole('button', { name: /edit description/i }));
      const textarea = screen.getByRole('textbox', { name: /description/i });
      await user.click(textarea);
      await user.keyboard('{End}{Shift>}{Enter}{/Shift}Line two');

      expect(onSubmit).not.toHaveBeenCalled();
      expect(textarea).toHaveValue('Line one\nLine two');
    });

    it('shows an error and stays in edit mode when the description exceeds the max length', async () => {
      const onSubmit = vi.fn();
      const user = userEvent.setup();
      renderDescription({ onSubmit, value: 'Short' });

      await user.click(screen.getByRole('button', { name: /edit description/i }));
      const textarea = screen.getByRole('textbox', { name: /description/i });
      await user.clear(textarea);
      await user.paste('a'.repeat(DESCRIPTION_MAX_LENGTH + 1));
      await user.keyboard('{Enter}');

      expect(onSubmit).not.toHaveBeenCalled();
      expect(screen.getByRole('textbox', { name: /description/i })).toBeInTheDocument();
      expect(screen.getByRole('alert')).toHaveTextContent(
        new RegExp(`${DESCRIPTION_MAX_LENGTH} characters or fewer`, 'i'),
      );
    });

    it('cancels editing on Escape and reverts to the original value', async () => {
      const onSubmit = vi.fn();
      const user = userEvent.setup();
      renderDescription({ onSubmit });

      await user.click(screen.getByRole('button', { name: /edit description/i }));
      const textarea = screen.getByRole('textbox', { name: /description/i });
      await user.clear(textarea);
      await user.type(textarea, 'Pick up bread{Escape}');

      expect(onSubmit).not.toHaveBeenCalled();
      expect(screen.queryByRole('textbox', { name: /description/i })).not.toBeInTheDocument();
      expect(screen.getByText('Pick up milk')).toBeInTheDocument();
    });

    it('does not call onSubmit when the description is left unchanged on blur', async () => {
      const onSubmit = vi.fn();
      const user = userEvent.setup();
      render(
        <div>
          <EditableDescription onSubmit={onSubmit} schema={descriptionSchema} value="Pick up milk" />
          <button type="button">Outside</button>
        </div>,
      );

      await user.click(screen.getByRole('button', { name: /edit description/i }));
      expect(screen.getByRole('textbox', { name: /description/i })).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: 'Outside' }));

      expect(onSubmit).not.toHaveBeenCalled();
      expect(screen.queryByRole('textbox', { name: /description/i })).not.toBeInTheDocument();
      expect(screen.getByText('Pick up milk')).toBeInTheDocument();
    });
  });

  describe('positive cases', () => {
    it('clears the error description when the description is corrected', async () => {
      const user = userEvent.setup();
      renderDescription({ schema: z.string().max(5, 'Max 5 characters'), value: 'Short' });

      await user.click(screen.getByRole('button', { name: /edit description/i }));
      const field = screen.getByRole('textbox', { name: /description/i });
      expect(field).not.toHaveAttribute('aria-describedby');
      await user.clear(field);
      await user.type(field, 'Too long{Enter}');
      expect(field).toHaveAccessibleDescription('Max 5 characters');

      await user.clear(field);
      await user.type(field, 'Fixed');

      await waitFor(() => {
        expect(field).not.toHaveAttribute('aria-describedby');
      });
      expect(field).not.toHaveAccessibleDescription();
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });

    it('renders the value as paragraph text by default', () => {
      renderDescription();

      expect(screen.getByText('Pick up milk')).toBeInTheDocument();
      expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    });

    it('exposes an "Edit description" button', () => {
      renderDescription();

      expect(screen.getByRole('button', { name: /edit description/i })).toBeInTheDocument();
    });

    it('keeps the edit button visible on devices without hover while preserving hover and focus visibility', () => {
      renderDescription();

      const button = screen.getByRole('button', { name: /edit description/i });
      expect(button).toHaveClass('opacity-0');
      expect(button).toHaveClass('group-hover/description:opacity-100');
      expect(button).toHaveClass('focus-visible:opacity-100');
      expect(button).toHaveClass('[@media(hover:none)]:opacity-100');
    });

    it('switches to a textarea when the edit button is clicked', async () => {
      const user = userEvent.setup();
      renderDescription();

      await user.click(screen.getByRole('button', { name: /edit description/i }));

      const textarea = screen.getByRole('textbox', { name: /description/i });
      expect(textarea.tagName).toBe('TEXTAREA');
      expect(textarea).toHaveValue('Pick up milk');
    });

    it('submits on Enter (without Shift) and exits edit mode', async () => {
      const onSubmit = vi.fn();
      const user = userEvent.setup();
      renderDescription({ onSubmit });

      await user.click(screen.getByRole('button', { name: /edit description/i }));
      const textarea = screen.getByRole('textbox', { name: /description/i });
      await user.clear(textarea);
      await user.type(textarea, 'Pick up bread{Enter}');

      expect(onSubmit).toHaveBeenCalledTimes(1);
      expect(onSubmit).toHaveBeenCalledWith('Pick up bread');
      expect(screen.queryByRole('textbox', { name: /description/i })).not.toBeInTheDocument();
    });

    it('submits on blur (unfocus)', async () => {
      const onSubmit = vi.fn();
      const user = userEvent.setup();
      render(
        <div>
          <EditableDescription onSubmit={onSubmit} schema={descriptionSchema} value="Pick up milk" />
          <button type="button">Outside</button>
        </div>,
      );

      await user.click(screen.getByRole('button', { name: /edit description/i }));
      const textarea = screen.getByRole('textbox', { name: /description/i });
      await user.clear(textarea);
      await user.type(textarea, 'Pick up bread');
      await user.click(screen.getByRole('button', { name: 'Outside' }));

      expect(onSubmit).toHaveBeenCalledWith('Pick up bread');
    });

    it('allows submitting an empty description', async () => {
      const onSubmit = vi.fn();
      const user = userEvent.setup();
      renderDescription({ onSubmit });

      await user.click(screen.getByRole('button', { name: /edit description/i }));
      const textarea = screen.getByRole('textbox', { name: /description/i });
      await user.clear(textarea);
      await user.keyboard('{Enter}');

      expect(onSubmit).toHaveBeenCalledWith('');
    });

    it('honors a custom schema passed via props', async () => {
      const onSubmit = vi.fn();
      const user = userEvent.setup();
      const customSchema = z.string().trim().min(1, 'Required').max(40, 'Max 40 characters');
      renderDescription({ onSubmit, schema: customSchema, value: 'Some' });

      await user.click(screen.getByRole('button', { name: /edit description/i }));
      const textarea = screen.getByRole('textbox', { name: /description/i });
      await user.clear(textarea);
      await user.keyboard('{Enter}');

      expect(onSubmit).not.toHaveBeenCalled();
      expect(screen.getByRole('alert')).toHaveTextContent(/required/i);
    });

    it('applies the maxLength attribute to the textarea when provided', async () => {
      const user = userEvent.setup();
      renderDescription({ maxLength: 250 });

      await user.click(screen.getByRole('button', { name: /edit description/i }));

      expect(screen.getByRole('textbox', { name: /description/i })).toHaveAttribute('maxLength', '250');
    });
  });
});
