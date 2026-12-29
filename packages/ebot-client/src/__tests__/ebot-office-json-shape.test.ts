/**
 * The model does not always answer with the JSON type it was asked for. The
 * methods that promise a list must still return one.
 */
import { describe, it, expect, vi } from 'vitest';
import { EBotOffice } from '../ebot-office';
import type { EBotClient } from '../ebot-client';

function officeAnswering(text: string): EBotOffice {
  const answer = vi.fn().mockResolvedValue({ success: true, text });
  return new EBotOffice({ complete: answer, taskExtract: answer, search: answer } as unknown as EBotClient);
}

describe('EBotOffice: an answer of the wrong JSON type', () => {
  it('linkRelatedNotes returns no notes instead of throwing', async () => {
    const office = officeAnswering('{"related": ["Budget"]}');
    await expect(office.linkRelatedNotes('text', ['Budget'])).resolves.toEqual([]);
  });

  it('the other list methods return their fallback list', async () => {
    const office = officeAnswering('{"items": ["one"]}');
    await expect(office.autoTagNote('text')).resolves.toEqual([]);
    await expect(office.extractTasks('text')).resolves.toEqual([]);
    await expect(office.semanticSearch('text')).resolves.toEqual([]);
    expect(Array.isArray(await office.generateSlideContent('Topic'))).toBe(true);
  });

  it('grammarCheck returns the original text for a list', async () => {
    await expect(officeAnswering('["typo"]').grammarCheck('text'))
      .resolves.toEqual({ suggestions: [], corrected: 'text' });
  });

  it('still returns an answer of the right type', async () => {
    await expect(officeAnswering('["Budget", "Other"]').linkRelatedNotes('text', ['Budget']))
      .resolves.toEqual(['Budget']);
  });
});
