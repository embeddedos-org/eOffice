/**
 * The sample documents are for the first start. Deleted samples must not come
 * back when the app is opened again.
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { useDocumentStore } from '../store/documentStore';

const store = () => useDocumentStore.getState();

/** Close the app and open it again: only the saved state is left. */
async function reopen() {
  const saved = localStorage.getItem('eoffice-documents')!;
  useDocumentStore.setState(useDocumentStore.getInitialState(), true);
  localStorage.setItem('eoffice-documents', saved);
  await useDocumentStore.persist.rehydrate();
  store().initializeStore();
}

describe('sample documents', () => {
  beforeEach(() => useDocumentStore.setState(useDocumentStore.getInitialState(), true));

  it('are added on the first start', () => {
    store().initializeStore();
    expect(store().documents).toHaveLength(3);
  });

  it('stay deleted after the app is opened again', async () => {
    store().initializeStore();
    store().documents.map((d) => d.id).forEach((id) => store().deleteDocument(id));
    await reopen();
    expect(store().documents).toHaveLength(0);
  });

  it('are not added for a user who already has documents and then deletes them', async () => {
    const doc = store().createDocument('writer', 'Mine');
    store().initializeStore();
    store().deleteDocument(doc.id);
    await reopen();
    expect(store().documents).toHaveLength(0);
  });

  it('keeps the documents of the user', async () => {
    store().initializeStore();
    store().createDocument('writer', 'Mine');
    await reopen();
    expect(store().documents.map((d) => d.title)).toContain('Mine');
    expect(store().documents).toHaveLength(4);
  });
});
