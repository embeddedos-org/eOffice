import { StrictMode } from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ImpressPage from '@pages/ImpressPage';
import { useDocumentStore } from '@store/documentStore';

const store = () => useDocumentStore.getState();

// Stands in for the side bar and the home page.
const SideBar = () => {
  const navigate = useNavigate();
  return (
    <>
      <button onClick={() => navigate('/impress')}>Impress</button>
      <button onClick={() => navigate('/')}>Home</button>
      {store().documents.map(d => <button key={d.id} onClick={() => navigate(`/impress/${d.id}`)}>{`open ${d.id}`}</button>)}
    </>
  );
};

const open = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <SideBar />
      <Routes>
        <Route path="/" element={null} />
        <Route path="/impress" element={<ImpressPage />} />
        <Route path="/impress/:id" element={<ImpressPage />} />
      </Routes>
    </MemoryRouter>
  );

const press = (text: string) => fireEvent.click(screen.getByText(text));
const addSlide = () => fireEvent.click(screen.getAllByTitle('Add Slide')[0]);
const shownNotes = () => (screen.getByPlaceholderText(NOTES) as HTMLTextAreaElement).value;
const NOTES = 'Add speaker notes for this slide...';
const slides = () => document.querySelectorAll('[draggable="true"]');
const stored = (id = store().documents[0].id) => JSON.parse(store().documents.find(d => d.id === id)!.content).slides;
const wait = (ms: number) => act(() => { vi.advanceTimersByTime(ms); });

const typeNotes = (...texts: string[]) => {
  if (!screen.queryByPlaceholderText(NOTES)) fireEvent.click(screen.getByTitle('Speaker Notes'));
  for (const value of texts) fireEvent.change(screen.getByPlaceholderText(NOTES), { target: { value } });
};

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  useDocumentStore.setState({ documents: [], recentDocuments: [], currentDocument: null });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('Impress: opening a presentation', () => {
  it('opens a new presentation', () => {
    open('/impress');
    expect(slides()).toHaveLength(1);
    expect(screen.getByText('Slide Properties')).toBeTruthy();
  });

  it('opens a presentation created on the home page', () => {
    const { id } = store().createDocument('impress');
    open(`/impress/${id}`);
    expect(slides()).toHaveLength(1);
  });

  it('shows the first slide of a new presentation opened from another one', () => {
    open('/impress');
    addSlide();
    press('Impress');
    expect(slides()).toHaveLength(1);
    expect(screen.queryByText('No slide selected')).toBeNull();
  });

  it('keeps the fields of a stored slide', () => {
    const { id } = store().createDocument('impress');
    const slide = {
      id: 's1', title: 'Costs', background: '#0f172a', backgroundType: 'color', elements: [], notes: 'ask Ana',
      transition: { type: 'zoom', duration: 900, easing: 'linear' }, duration: 12, hidden: false, layout: 'content'
    };
    store().saveDocument(id, JSON.stringify({ slides: [slide] }));
    open(`/impress/${id}`);
    typeNotes('ask Ben');
    wait(3000);
    expect(stored()).toEqual([{ ...slide, notes: 'ask Ben' }]);
  });
});

describe('Impress: auto-save', () => {
  it('stores the last edit of the notes', () => {
    open('/impress');
    typeNotes('T', 'Th', 'Thanks');
    wait(3000);
    expect(stored()[0].notes).toBe('Thanks');
  });

  it('stores the text typed on a slide', () => {
    open('/impress');
    addSlide();
    fireEvent.doubleClick(screen.getAllByText('Slide Title').at(-1)!);
    fireEvent.change(screen.getByDisplayValue('Slide Title'), { target: { value: 'Results' } });
    wait(3000);
    expect(stored()[1].elements[0].content).toBe('Results');
  });

  it('does not replace a later Save with the older auto-save', () => {
    open('/impress');
    typeNotes('Thanks');
    addSlide();
    fireEvent.click(screen.getByTitle('Save (Ctrl+S)'));
    wait(3000);
    expect(stored()).toHaveLength(2);
  });

  // Three slides with the notes 1, 2 and 3; the third one is shown.
  const openThree = () => {
    open('/impress');
    typeNotes('1');
    for (const n of ['2', '3']) { addSlide(); typeNotes(n); }
    wait(3000);
  };
  const storedNotes = () => stored().map((s: { notes: string }) => s.notes);

  it('stores an added slide', () => {
    open('/impress');
    addSlide();
    wait(3000);
    expect(stored()).toHaveLength(2);
  });

  it('stores that a slide was deleted and stays on the slide shown', () => {
    openThree();
    fireEvent.click(screen.getAllByTitle('Delete')[0]);
    expect(shownNotes()).toBe('3');
    wait(3000);
    expect(storedNotes()).toEqual(['2', '3']);
  });

  it('stores a duplicated slide and shows it', () => {
    openThree();
    fireEvent.click(screen.getAllByTitle('Duplicate')[0]);
    expect(shownNotes()).toBe('1');
    wait(3000);
    expect(storedNotes()).toEqual(['1', '1', '2', '3']);
  });

  it('stores a moved slide and shows it', () => {
    openThree();
    fireEvent.dragStart(slides()[0]);
    fireEvent.drop(slides()[2]);
    expect(shownNotes()).toBe('1');
    wait(3000);
    expect(storedNotes()).toEqual(['2', '3', '1']);
  });
});

describe('Impress: leaving a presentation before the auto-save', () => {
  // Opens a presentation, types notes and opens a new one at once.
  const switchAfterTyping = () => {
    open('/impress');
    const first = store().documents[0].id;
    typeNotes('first');
    press('Impress');
    const second = store().documents[0].id;
    expect(second).not.toBe(first);
    return { first, second };
  };

  it('stores both edits when the next presentation is edited too', () => {
    const { first, second } = switchAfterTyping();
    typeNotes('second');
    wait(3000);
    expect([stored(first)[0].notes, stored(second)[0].notes]).toEqual(['first', 'second']);
  });

  it('stores the edit when the next presentation is saved', () => {
    const { first, second } = switchAfterTyping();
    fireEvent.click(screen.getByTitle('Save (Ctrl+S)'));
    wait(3000);
    expect([stored(first)[0].notes, stored(second)[0].notes]).toEqual(['first', '']);
  });

  it('shows the edit when the presentation is opened again at once', () => {
    open('/impress');
    const { id } = store().documents[0];
    typeNotes('first');
    press('Home');
    press(`open ${id}`);
    typeNotes();
    expect(shownNotes()).toBe('first');
    wait(3000);
    expect(stored(id)[0].notes).toBe('first');
  });

  it('does not bring back a presentation deleted after leaving it', () => {
    open('/impress');
    const { id } = store().documents[0];
    typeNotes('first');
    press('Home');
    act(() => store().deleteDocument(id));
    wait(3000);
    expect(store().documents).toEqual([]);
  });

  it('stores the edit once, also in strict mode', () => {
    const { id } = store().createDocument('impress');
    render(
      <StrictMode>
        <MemoryRouter initialEntries={[`/impress/${id}`]}>
          <SideBar />
          <Routes>
            <Route path="/" element={null} />
            <Route path="/impress/:id" element={<ImpressPage />} />
          </Routes>
        </MemoryRouter>
      </StrictMode>
    );
    const { version } = store().documents[0];
    typeNotes('first');
    press('Home');
    wait(3000);
    expect(stored(id)[0].notes).toBe('first');
    expect(store().documents[0].version).toBe(version + 1);
  });
});
