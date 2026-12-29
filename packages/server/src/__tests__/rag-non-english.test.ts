// @ts-nocheck
/** Document search has to work for text in any script, and for two-letter terms. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';

let home;
let rag;

beforeEach(async () => {
  home = fs.mkdtempSync(path.join(os.tmpdir(), 'eoffice-rag-'));
  vi.spyOn(os, 'homedir').mockReturnValue(home);
  vi.resetModules();
  rag = (await import('../services/rag')).ragService;
});

afterEach(() => {
  vi.restoreAllMocks();
  fs.rmSync(home, { recursive: true, force: true });
});

const found = (query) => rag.search(query).map((r) => r.docId);

describe('document search', () => {
  it.each([
    ['Russian', 'Отчёт о продажах', 'продажах'],
    ['Hindi', 'वार्षिक रिपोर्ट', 'रिपोर्ट'],
    ['Japanese, without spaces', '四半期報告書を作成', '報告書'],
    ['German', 'Übersicht der Größen', 'größen'],
    ['a decomposed accent', 'Café Paris', 'cafe\u0301'],
    ['a two-letter term', 'Notes on AI', 'AI'],
  ])('finds %s text', (_name, title, query) => {
    rag.indexDocument('match', 'enotes', title, '');
    rag.indexDocument('other', 'enotes', 'Shopping list', 'milk and bread');
    expect(found(query)).toEqual(['match']);
  });

  it('does not match a short term inside other words', () => {
    rag.indexDocument('email', 'enotes', 'Maintain the mail server', '');
    expect(found('AI')).toEqual([]);
  });

  it('still finds a part of a longer word, and ignores common words', () => {
    rag.indexDocument('budget', 'enotes', 'The budgeting plan', '');
    expect(found('budget')).toEqual(['budget']);
    expect(found('the')).toEqual([]);
  });
});
