import {format, plugins} from 'pretty-format';

const {normalizeSnapshotClassPrefixes} = require('./componentClassPrefix');

it('preserves text whitespace in DOM snapshots outside the component library', () => {
  const article = document.createElement('article');
  article.innerHTML =
    '<span class="docx-viewer-0-r">Basic </span><span> </span>';
  const snapshot = format(article, {plugins: [plugins.DOMElement]});
  expect(normalizeSnapshotClassPrefixes(snapshot)).toBe(snapshot);
});

it('normalizes the component prefix in library snapshots', () => {
  expect(normalizeSnapshotClassPrefixes('<div class="prismui-Panel">')).toBe(
    '<div class="__PRISMUI_COMPONENT_CLASS_PREFIX__Panel">'
  );
});
