import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import PresenterView from '../../../apps/eslides/src/components/PresenterView';
import SlideCanvas from '../../../apps/eslides/src/components/SlideCanvas';
import SlideList from '../../../apps/eslides/src/components/SlideList';
import { usePresentation } from '../../../apps/eslides/src/hooks/usePresentation';

/** The slide being edited, and the same slides as "Present" shows them. */
function Slides() {
  const pres = usePresentation();
  return (
    <>
      <button onClick={() => pres.addElement('text', 'Click to edit')}>Text</button>
      <SlideCanvas
        slide={pres.currentSlide}
        selectedElementId={pres.selectedElementId}
        onSelectElement={pres.setSelectedElementId}
        onUpdateElement={pres.updateElement}
        onAddElement={pres.addElement}
        onUpdateSlideProps={pres.updateSlideProps}
      />
      <PresenterView slides={pres.slides} onExit={() => {}} />
      <SlideList slides={pres.slides} currentIndex={0} onSelect={() => {}} onAdd={() => {}} onDuplicate={() => {}} onRemove={() => {}} />
    </>
  );
}

const box = () => document.querySelector('.slide-element-text') as HTMLElement;
const presented = () => document.querySelector('.presenter-slide')?.textContent;

/** Leave the text box with the content a browser builds while the user types. */
function type(html: string) {
  box().innerHTML = html;
  fireEvent.blur(box());
}

describe('eSlides text box', () => {
  beforeEach(() => {
    render(<Slides />);
    fireEvent.click(screen.getByText('Text'));
  });
  afterEach(cleanup);

  // The markup Chromium builds for these key presses.
  it.each([
    ['two lines', 'First<div>Second</div>', 'First\nSecond'],
    ['three lines', 'a<div>b</div><div>c</div>', 'a\nb\nc'],
    ['an empty line in between', 'First<div><br></div><div>Second</div>', 'First\n\nSecond'],
    ['two empty lines in between', 'First<div><br></div><div><br></div><div>Second</div>', 'First\n\n\nSecond'],
    ['an empty first line', '<div><br></div><div>Second</div>', '\nSecond'],
    ['Enter twice in an empty box', '\n<div><br></div><div>Second</div>', '\n\nSecond'],
    ['Enter at the end', 'First<div><br></div>', 'First\n'],
    ['Shift+Enter', 'First\nSecond', 'First\nSecond'],
    ['one line', 'Only one', 'Only one'],
    ['nothing', '<br>', ''],
  ])('keeps the lines: %s', (_name, html, text) => {
    type(html);
    expect(box().textContent).toBe(text);
    expect(presented()).toBe(text);
  });

  it.each([
    ['paragraphs', '<p>First</p><p>Second</p>', 'First\nSecond'],
    ['a list', '<ul><li>First</li><li>Second</li></ul>', 'First\nSecond'],
    ['<br> between lines', 'First<br>Second', 'First\nSecond'],
    ['<br> inside a formatted part', '<span>First<br></span>Second', 'First\nSecond'],
    ['text after a block', '<h1>First</h1>Second', 'First\nSecond'],
    ['nested blocks', '<div><div>First</div></div><div><p>Second</p></div>', 'First\nSecond'],
    ['formatted words in one line', '<b>First</b> and <i>second</i>', 'First and second'],
  ])('keeps the lines of pasted text: %s', (_name, html, text) => {
    type(html);
    expect(presented()).toBe(text);
  });

  it.each([
    'address', 'article', 'aside', 'center', 'details', 'dir', 'fieldset', 'figcaption', 'figure', 'footer',
    'form', 'header', 'hgroup', 'legend', 'main', 'menu', 'nav', 'search', 'section', 'summary',
  ])('keeps a pasted <%s> on a line of its own', (tag) => {
    type(`First<${tag}>Second</${tag}>Third`);
    expect(presented()).toBe('First\nSecond\nThird');
  });

  // Chromium shows no extra line for these, so the saved text has none either.
  it.each([
    ['an empty paragraph', '<p>First</p><p></p><p>Second</p>', 'First\nSecond'],
    ['one <br> at the end', 'First<br>', 'First'],
  ])('adds no line for %s', (_name, html, text) => {
    type(html);
    expect(presented()).toBe(text);
  });

  it('does not change the text when the box is left again without typing', () => {
    type('First<div><br></div><div>Second</div>');
    fireEvent.blur(box());
    fireEvent.blur(box());
    expect(presented()).toBe('First\n\nSecond');
  });

  it('shows the lines in the slide list', () => {
    type('First<div>Second</div>');
    const thumb = [...document.querySelectorAll<HTMLElement>('.slide-thumb-content span')].find((s) => s.textContent === 'First\nSecond');
    expect(thumb?.style.whiteSpace).toBe('pre-wrap');
  });

  it('adds a line to text that already has several', () => {
    type('First<div>Second</div>');
    type('First\nSecond<div>Third</div>');
    expect(presented()).toBe('First\nSecond\nThird');
  });
});
