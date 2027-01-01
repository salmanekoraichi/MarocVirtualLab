import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { AtomShellDiagram, ElectronShellSummary } from '../components/AtomShellDiagram';
import { FreeLabShowcase } from '../components/FreeLabShowcase';
import { FreeSandbox } from '../components/FreeSandbox';
import { InspectorSheet, settlePanel, settleSheet } from '../components/InspectorSheet';
import { ToolsMenu } from '../components/ToolsMenu';
import { ELEMENT_CATEGORY_INFO } from '../data/elementCategoryInfo';
import {
  ELEMENT_CATEGORY_LABELS,
  ELEMENTS_BY_SYMBOL,
  ElementCategory,
  getElectronShells,
  PERIODIC_ELEMENTS,
} from '../data/periodicTableData';

const shellsOf = (symbol: string) => getElectronShells(ELEMENTS_BY_SYMBOL.get(symbol)!);
const outerOf = (category: ElementCategory) =>
  PERIODIC_ELEMENTS.filter((el) => el.category === category).map((el) => getElectronShells(el)[el.period - 1]);

describe('Electron shells', () => {
  it('places exactly Z electrons on as many shells as the period, for every element', () => {
    for (const el of PERIODIC_ELEMENTS) {
      const shells = getElectronShells(el);
      expect(shells.reduce((a, b) => a + b, 0), el.symbol).toBe(el.z);
      expect(shells.length, el.symbol).toBe(el.period);
    }
  });

  it('gives the expected distribution for reference atoms', () => {
    expect(shellsOf('H')).toEqual([1]);
    expect(shellsOf('Na')).toEqual([2, 8, 1]);
    expect(shellsOf('Fe')).toEqual([2, 8, 14, 2]);
    expect(shellsOf('Au')).toEqual([2, 8, 18, 32, 18, 1]);
    expect(shellsOf('U')).toEqual([2, 8, 18, 32, 21, 9, 2]);
  });

  it('draws one dot per electron and names the outer shell', () => {
    const chlorine = ELEMENTS_BY_SYMBOL.get('Cl')!;
    const svg = renderToStaticMarkup(createElement(AtomShellDiagram, { element: chlorine, lang: 'fr' }));
    expect(svg.match(/data-electron/g)).toHaveLength(17);
    const text = renderToStaticMarkup(createElement(ElectronShellSummary, { element: chlorine, lang: 'fr' }));
    expect(text).toContain('Couche externe M : 7 électrons');
  });
});

describe('Element family cards', () => {
  it('has complete FR and AR information for every family', () => {
    for (const category of Object.keys(ELEMENT_CATEGORY_LABELS) as ElementCategory[]) {
      for (const field of Object.values(ELEMENT_CATEGORY_INFO[category])) {
        expect(field.fr.length, category).toBeGreaterThan(4);
        expect(field.ar.length, category).toBeGreaterThan(4);
      }
    }
  });

  it('states outer-shell counts that match the atoms shown in the table', () => {
    expect(new Set(outerOf('alkali'))).toEqual(new Set([1]));
    expect(new Set(outerOf('alkaline-earth'))).toEqual(new Set([2]));
    expect(new Set(outerOf('transition'))).toEqual(new Set([1, 2]));
    expect(new Set(outerOf('post-transition'))).toEqual(new Set([3, 4]));
    expect(new Set(outerOf('metalloid'))).toEqual(new Set([3, 4, 5]));
    expect(new Set(outerOf('nonmetal'))).toEqual(new Set([1, 4, 5, 6]));
    expect(new Set(outerOf('halogen'))).toEqual(new Set([7]));
    expect(new Set(outerOf('noble-gas'))).toEqual(new Set([2, 8]));
    expect(new Set(outerOf('actinide'))).toEqual(new Set([2]));
  });
});

describe('ToolsMenu', () => {
  const noop = () => {};
  const render = (lang: 'fr' | 'ar', onBackToCourses?: () => void) =>
    renderToStaticMarkup(
      createElement(ToolsMenu, {
        lang,
        completedCount: 3,
        totalCount: 144,
        soundOn: true,
        onClose: noop,
        coursesLabel: 'Mes cours (2BAC)',
        onBackToCourses,
        onOpenFreeLab: noop,
        onOpenPeriodic: noop,
        onOpenFlashcards: noop,
        onOpenFormulaire: noop,
        onOpenAnnales: noop,
        onOpenProgress: noop,
        onToggleSound: noop,
        onShare: noop,
      })
    );

  it('lists every revision tool in FR and AR', () => {
    for (const lang of ['fr', 'ar'] as const) {
      const html = render(lang);
      for (const id of ['freelab', 'periodic', 'flashcards', 'formulaire', 'annales', 'progress']) {
        expect(html).toContain(`data-tool="${id}"`);
      }
    }
    expect(render('fr')).toContain('3 / 144 TP réussis');
    expect(render('ar')).toContain('dir="rtl"');
  });

  it('offers the way back to the courses only when away from them', () => {
    expect(render('fr', noop)).toContain('Mes cours (2BAC)');
    expect(render('fr')).not.toContain('Mes cours (2BAC)');
  });
});

describe('InspectorSheet', () => {
  it('closes when dragged to the bottom and stays within its limits otherwise', () => {
    expect(settleSheet(0.1).open).toBe(false);
    expect(settleSheet(0.2)).toEqual({ open: true, ratio: 0.25 });
    expect(settleSheet(0.6)).toEqual({ open: true, ratio: 0.6 });
    expect(settleSheet(0.99)).toEqual({ open: true, ratio: 0.85 });
    // The chemistry bench keeps its controls above the sheet
    expect(settleSheet(0.99, 0.72)).toEqual({ open: true, ratio: 0.72 });
  });

  it('side panel narrows to a limit, then closes', () => {
    expect(settlePanel(400, 1400)).toEqual({ open: true, width: 400 });
    expect(settlePanel(230, 1400)).toEqual({ open: true, width: 280 });
    expect(settlePanel(150, 1400)).toEqual({ open: false, width: null });
    expect(settlePanel(2000, 1400)).toEqual({ open: true, width: 640 });
    expect(settlePanel(2000, 800)).toEqual({ open: true, width: 480 });
  });

  it('a side panel can have its own limits', () => {
    const limits = { min: 210, max: 460, close: 130, share: 0.34, storageKey: 'test' };
    expect(settlePanel(150, 1342, limits)).toEqual({ open: true, width: 210 });
    expect(settlePanel(100, 1342, limits)).toEqual({ open: false, width: null });
    // Both sides at their widest still leave about a third for the 3D
    expect(settlePanel(900, 1000, limits)).toEqual({ open: true, width: 340 });
  });

  it('always shows the tabs, and hides the content on phones only while closed', () => {
    const render = (open: boolean) =>
      renderToStaticMarkup(
        createElement(
          InspectorSheet,
          { lang: 'fr', open, onOpenChange: () => {}, tabs: 'TABS', children: 'CONTENT' }
        )
      );
    expect(render(false)).toContain('TABS');
    expect(render(false)).toContain('hidden md:block');
    expect(render(true)).not.toContain('hidden md:block');
  });
});

describe('Free labs', () => {
  const noop = () => {};

  it('opens each bench in FR and AR', () => {
    for (const lang of ['fr', 'ar'] as const) {
      for (const discipline of ['electricity', 'optics', 'chemistry'] as const) {
        const html = renderToStaticMarkup(
          createElement(FreeSandbox, { lang, discipline, onDisciplineChange: noop })
        );
        expect(html).toContain(lang === 'ar' ? 'المختبر الحر' : 'Laboratoire libre');
        expect(html.length).toBeGreaterThan(5000);
      }
    }
  });

  it('puts the subjects of the class first and says when they are taught', () => {
    const order = (html: string) => [...html.matchAll(/data-free-lab="(\w+)"/g)].map((m) => m[1]);
    const home = renderToStaticMarkup(createElement(FreeLabShowcase, { lang: 'fr', onOpen: noop }));
    expect(order(home)).toEqual(['electricity', 'optics', 'chemistry']);
    expect(home).not.toContain('Au programme');

    const class3ac = renderToStaticMarkup(
      createElement(FreeLabShowcase, {
        lang: 'fr',
        onOpen: noop,
        programme: { electricity: 'S2', chemistry: 'S1 + S2' },
      })
    );
    expect(order(class3ac)).toEqual(['electricity', 'chemistry', 'optics']);
    expect(class3ac.match(/Au programme/g)).toHaveLength(2);
  });
});
