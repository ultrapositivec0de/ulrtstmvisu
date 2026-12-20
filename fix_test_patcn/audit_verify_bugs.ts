import { JSDOM } from 'jsdom';
import fs from 'node:fs';
import path from 'node:path';

const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>');
(globalThis as any).window = dom.window;
(globalThis as any).document = dom.window.document;
(globalThis as any).Node = dom.window.Node;
(globalThis as any).Element = dom.window.Element;
(globalThis as any).HTMLElement = dom.window.HTMLElement;
(globalThis as any).Text = dom.window.Text;
(globalThis as any).Range = dom.window.Range;
(globalThis as any).Selection = dom.window.Selection;
(globalThis as any).DOMParser = dom.window.DOMParser;

import { htmlToMarkdown } from '../src/lib/editorSync';
import { prepareVisualHtmlFromMarkdown } from '../src/utils/editor/wysiwygDomSerializer';
import { findDomPositionForMarkdownOffset } from '../src/utils/editor/wysiwygOffsetMapper';

async function main() {
  const report: Record<string, any> = {};

  // 1. Reproduce exact editor htmlToMarkdown & prepareVisualHtmlFromMarkdown round-trips
  const mdCases = [
    { name: 'two_paragraphs', md: 'Para 1\n\nPara 2' },
    { name: 'three_newlines_double_blank', md: 'Para 1\n\n\nPara 2' },
    { name: 'four_newlines_triple_blank', md: 'Para 1\n\n\n\nPara 2' },
    { name: 'para_then_trailing_nl', md: 'Para 1\n' },
    { name: 'para_then_double_nl', md: 'Para 1\n\n' },
    { name: 'para_then_space_line', md: 'Para 1\n \nPara 2' },
    { name: 'para_then_nbsp_line', md: 'Para 1\n\u00A0\nPara 2' },
    { name: 'para_then_br_then_list', md: 'Intro<br>- item 1<br>- item 2' },
    { name: 'para_then_nl_then_list', md: 'Intro\n- item 1\n- item 2' },
    { name: 'para_then_blank_then_list', md: 'Intro\n\n- item 1\n- item 2' },
    { name: 'list_2blank_list', md: '- a\n\n\n- b' },
    { name: 'list_3blank_list', md: '- a\n\n\n\n- b' },
    { name: 'multiple_spaces_inline', md: 'Hello   world' },
    { name: 'nbsp_inline', md: 'Hello\u00A0\u00A0world' },
    { name: 'center_div', md: '<div class="text-center">\n\n**bold** text\n\n</div>' },
    { name: 'blockquote_2lines', md: '> line 1\n> line 2\n\nAfter' },
    { name: 'nested_ul', md: '- item 1\n  - nested 1\n- item 2' },
    { name: 'table_then_blank_then_text', md: '| A | B |\n|---|---|\n| 1 | 2 |\n\nAfter' },
    { name: 'table_2blank_table', md: '| A | B |\n|---|---|\n| 1 | 2 |\n\n\n| C | D |\n|---|---|\n| 3 | 4 |' },
    { name: 'bold_across_br', md: '**Line 1<br>Line 2**' },
    { name: 'heading_with_space_after', md: '# Title\n\n\nBody' },
    { name: 'task_list', md: '- [ ] todo\n- [x] done' },
    { name: 'empty_p_between_blocks', md: 'Above\n\n<p><br></p>\n\nBelow' },
  ];

  report.roundTrips = [];
  for (const c of mdCases) {
    const prep1 = await prepareVisualHtmlFromMarkdown(c.md, null, 'New paragraph');
    const html1 = prep1?.rawHtml || '';
    const md2 = htmlToMarkdown(html1);
    const prep2 = await prepareVisualHtmlFromMarkdown(md2, null, 'New paragraph');
    const html2 = prep2?.rawHtml || '';
    const md3 = htmlToMarkdown(html2);
    report.roundTrips.push({
      name: c.name,
      in: c.md,
      html1,
      md2,
      md3,
      changed1: c.md !== md2,
      unstable2: md2 !== md3,
    });
  }

  // 2. Test raw browser contenteditable HTML -> htmlToMarkdown
  const rawHtmlCases = [
    { name: 'p_then_empty_p_br', html: '<p>Paragraph 1</p><p><br></p>' },
    { name: 'p_then_empty_p_space', html: '<p>Paragraph 1</p><p> </p>' },
    { name: 'p_then_empty_p_nbsp', html: '<p>Paragraph 1</p><p>&nbsp;</p>' },
    { name: 'p_with_br_trailing', html: '<p>Paragraph 1<br></p>' },
    { name: 'p_with_two_br_trailing', html: '<p>Paragraph 1<br><br></p>' },
    { name: 'p_with_br_between_lines', html: '<p>Line 1<br>Line 2<br></p>' },
    { name: 'p_with_double_br_between', html: '<p>Line 1<br><br>Line 2</p>' },
    { name: 'p_then_blank_then_p', html: '<p>A</p><p class="editor-blank-line"><br></p><p>B</p>' },
    { name: 'p_then_2blank_then_p', html: '<p>A</p><p class="editor-blank-line"><br></p><p class="editor-blank-line"><br></p><p>B</p>' },
    { name: 'nested_ul_in_li', html: '<ul><li>Parent<ul><li>Child</li></ul></li></ul>' },
    { name: 'ol_with_nested_ol', html: '<ol><li>One<ol><li>Sub</li></ol></li><li>Two</li></ol>' },
    { name: 'ul_with_empty_li_br', html: '<ul><li>Item 1</li><li><br></li></ul>' },
    { name: 'p_with_nbsp_spaces', html: '<p>Word1&nbsp;&nbsp;&nbsp;Word2</p>' },
    { name: 'div_lines', html: '<div>Line 1</div><div>Line 2</div>' },
    { name: 'p_leading_trailing_spaces_bold', html: '<p>Hello<strong> bold </strong>world</p>' },
    { name: 'p_bold_only_nbsp', html: '<p><strong>&nbsp;</strong></p>' },
    { name: 'blockquote_with_p', html: '<blockquote><p>Q1</p><p>Q2</p></blockquote>' },
  ];

  report.rawHtmlToMd = rawHtmlCases.map((c) => ({
    name: c.name,
    html: c.html,
    md: htmlToMarkdown(c.html),
  }));

  // 3. Simulate useWysiwygListToggle.ts exact bug!
  // Line 231-262: When caret is at <p>Paragraph<br><br></p> at startOffset = 2 (on the empty line below Paragraph!)
  function simulateListCaretLine(html: string, startContainerPath: 'block' | 'firstText' | 'br', startOffset: number) {
    const wrapper = document.createElement('div');
    wrapper.innerHTML = html;
    const block = wrapper.firstElementChild as HTMLElement;
    const lines: Node[][] = [[]];
    Array.from(block.childNodes).forEach((child) => {
      if (child.nodeType === Node.ELEMENT_NODE && (child as HTMLElement).tagName.toLowerCase() === 'br') {
        lines[lines.length - 1].push(child);
        lines.push([]);
      } else {
        lines[lines.length - 1].push(child);
      }
    });

    const startContainer =
      startContainerPath === 'block'
        ? block
        : startContainerPath === 'firstText'
        ? block.childNodes[0]
        : block.querySelector('br')!;

    let caretLineIndex = -1;
    for (let i = 0; i < lines.length; i++) {
      for (const node of lines[i]) {
        if (node === startContainer || node.contains(startContainer)) {
          caretLineIndex = i;
          break;
        }
      }
      if (caretLineIndex !== -1) break;
    }

    if (caretLineIndex === -1 && startContainer === block) {
      let count = 0;
      for (let i = 0; i < lines.length; i++) {
        count += lines[i].length;
        if (startOffset <= count) {
          caretLineIndex = i;
          break;
        }
      }
      if (caretLineIndex === -1) caretLineIndex = lines.length - 1;
    }

    return {
      html,
      childNodes: Array.from(block.childNodes).map((n) => n.nodeName === '#text' ? `TEXT(${JSON.stringify(n.nodeValue)})` : n.nodeName),
      linesCount: lines.length,
      lines: lines.map((l) => l.map((n) => n.nodeName === '#text' ? `TEXT(${JSON.stringify(n.nodeValue)})` : n.nodeName)),
      startContainerPath,
      startOffset,
      computedCaretLineIndex: caretLineIndex,
      selectedLineNodes: lines[caretLineIndex]?.map((n) => n.nodeName === '#text' ? `TEXT(${JSON.stringify(n.nodeValue)})` : n.nodeName),
    };
  }

  report.listCaretBugs = [
    simulateListCaretLine('<p>Paragraph<br></p>', 'block', 2), // childNodes = [TEXT("Paragraph"), BR], lines = [[TEXT, BR], []] -> count=2, startOffset=2 <= 2 => Picks LINE 0 ("Paragraph")!!
    simulateListCaretLine('<p>Paragraph<br><br></p>', 'block', 2), // lines = [[TEXT, BR], [BR], []] -> count=2, startOffset=2 <= 2 => Picks LINE 0 ("Paragraph")!!
    simulateListCaretLine('<p>Paragraph<br> <br></p>', 'block', 2), // lines = [[TEXT, BR], [TEXT(" "), BR], []] -> count=2, startOffset=2 <= 2 => STILL picks LINE 0!
    simulateListCaretLine('<p>Paragraph<br> <br></p>', 'block', 3), // With space, caret lands inside/after space -> line 1!
    simulateListCaretLine('<p>Paragraph<br>Line 2</p>', 'block', 2), // lines = [[TEXT("Paragraph"), BR], [TEXT("Line 2")]] -> startOffset=2 is right AFTER <br> (visually start of Line 2), BUT count=2 => startOffset<=count picks LINE 0 ("Paragraph")!!
    simulateListCaretLine('<p>Paragraph<br></p>', 'br', 0), // Caret on BR node -> picks LINE 0!
    simulateListCaretLine('<p>Line 1<br>Line 2<br></p>', 'block', 4), // Right after 2nd BR (empty line below Line 2) -> picks LINE 1 ("Line 2")!
  ];

  // 4. Test findDomPositionForMarkdownOffset on blank lines & formatted text
  const mapDom = document.createElement('div');
  mapDom.innerHTML = '<p>Hello world</p><p><br></p><p>Second line</p>';
  const mdMap = 'Hello world\n\n\nSecond line';
  report.offsetMapper = [
    { off: 0, res: findDomPositionForMarkdownOffset(mapDom, mdMap, 0)?.node?.nodeName, offset: findDomPositionForMarkdownOffset(mapDom, mdMap, 0)?.offset },
    { off: 12, res: findDomPositionForMarkdownOffset(mapDom, mdMap, 12)?.node?.nodeName, offset: findDomPositionForMarkdownOffset(mapDom, mdMap, 12)?.offset },
    { off: 13, res: findDomPositionForMarkdownOffset(mapDom, mdMap, 13)?.node?.nodeName, offset: findDomPositionForMarkdownOffset(mapDom, mdMap, 13)?.offset },
  ];

  // 5. Check localStorage keys NOT mentioned in cacheManagerService.ts
  const cacheOut = JSON.parse(fs.readFileSync('fix_test_patcn/out_cache.json', 'utf8'));
  const cacheMgrCode = fs.readFileSync('src/services/cacheManagerService.ts', 'utf8');
  const unreferencedLsKeys = cacheOut.localStorageKeys.filter((k: any) => {
    return !cacheMgrCode.includes(k.key);
  });

  // 6. Check all Rust cache path logic gaps
  const libRs = fs.readFileSync('src-tauri/src/lib.rs', 'utf8');
  report.cacheGaps = {
    unreferencedLocalStorageKeys: unreferencedLsKeys.map((k: any) => ({ key: k.key, ops: k.ops, file: k.files[0] })),
    rustChecksWindowsAppData: /APPDATA|LOCALAPPDATA/i.test(libRs),
    rustChecksMacLibraryCaches: /Library\/Caches|Library\/WebKit/i.test(libRs),
    rustChecksAppDataDir: /app_data_dir/i.test(libRs),
    rustChecksConfigDir: /app_config_dir/i.test(libRs),
    rustChecksTempDir: /temp_dir/i.test(libRs),
    rustChecksWebkitSubdirsDeeperThan2: /depth\s*<\s*2/.test(libRs),
    rustChecksImageCacheDb: /steem_image_cache_v1|indexeddb/i.test(libRs),
    rustClearsWebViewNative: /clear_all_browsing_data|WebKitWebsiteDataManager|remove_data_of_types/i.test(libRs),
    rustOnlyHardcodedEnv: /HOME|XDG_CACHE_HOME|XDG_DATA_HOME/.test(libRs),
  };

  // 7. Check DOC_READER_ACTION_PLAN.md unchecked items & roadmap_v2 deferred lines
  const docPlanLines = fs.readFileSync('fix_test_patcn/DOC_READER_ACTION_PLAN.md', 'utf8').split(/\r?\n/);
  report.docReaderPlanUnchecked = docPlanLines
    .map((l, i) => ({ line: i + 1, text: l.trim() }))
    .filter((x) => /^[-*]\s*\[\s\]/.test(x.text));

  const deferredDetails: any[] = [];
  for (const f of fs.readdirSync('fix_test_patcn/roadmap_v2')) {
    if (!f.endsWith('.md')) continue;
    const txt = fs.readFileSync(path.join('fix_test_patcn/roadmap_v2', f), 'utf8');
    txt.split(/\r?\n/).forEach((l, i) => {
      if (/(відкладен|пізніше|не реалізован|частково|потрібн|залишилось|TODO|FIXME|TBD|WIP|DEFERRED|postponed|pending|manual|вручну)/i.test(l)) {
        deferredDetails.push({ file: f, line: i + 1, text: l.trim().slice(0, 180) });
      }
    });
  }
  report.roadmapV2DeferredLines = deferredDetails;

  // 8. Check console/debug & onboarding gaps
  const onboardingStore = fs.readFileSync('src/store/onboardingStore.ts', 'utf8');
  const tourOverlay = fs.readFileSync('src/components/onboarding/OnboardingTourOverlay.tsx', 'utf8');
  const guideCatalog = fs.readFileSync('src/components/onboarding/onboardingGuideCatalog.ts', 'utf8');
  report.onboardingChecks = {
    autoStartDisabled: /maybeAutoStartTour:\s*\(\)\s*=>\s*\{\s*return false;/.test(onboardingStore),
    tourStepsCount: (tourOverlay.match(/targetTourId:/g) || []).length,
    tourSwitchesToReader: /setActiveView\('reader'\)/.test(tourOverlay),
    tourOpensSidebarOnMobile: /setIsSidebarOpen|openSidebar/.test(tourOverlay),
    tourOpensFormatMenuOnMobile: /setMobileFormat|openFormat/.test(tourOverlay),
    tourOpensSettingsModal: /openModal|setActiveModal/.test(tourOverlay),
    tourScrollsTargetIntoView: /scrollIntoView/.test(tourOverlay),
    guideExplainsSpecificToolsCount: (guideCatalog.match(/guideItem\w+Title/g) || []).length,
    guideUsesGenericFallbackForAllDataTool: /if \(toolId\) \{/.test(guideCatalog),
    guideCatalogHardcodedReaderMissingInTour: !/reader-profile/.test(guideCatalog),
    guideCatalogChecksIdOnlyForManyItems: (guideCatalog.match(/actionLabel === t\(/g) || []).length,
  };

  fs.writeFileSync('fix_test_patcn/out_verify_bugs.json', JSON.stringify(report, null, 2));

  console.log('=== LIST CARET BUG REPRODUCTION ===');
  report.listCaretBugs.forEach((b: any) => {
    console.log(`  HTML=${b.html} | path=${b.startContainerPath} off=${b.startOffset} => pickedLine=${b.computedCaretLineIndex}/${b.linesCount} nodes=${JSON.stringify(b.selectedLineNodes)}`);
  });
  console.log('\n=== ROUND TRIP ISSUES ===');
  report.roundTrips.filter((r: any) => r.changed1 || r.unstable2).forEach((r: any) => {
    console.log(`  [${r.name}] in=${JSON.stringify(r.in)} -> md2=${JSON.stringify(r.md2)} -> md3=${JSON.stringify(r.md3)} (unstable=${r.unstable2})`);
  });
  console.log('\n=== RAW HTML -> MD ===');
  report.rawHtmlToMd.forEach((r: any) => {
    console.log(`  [${r.name}] ${r.html} -> ${JSON.stringify(r.md)}`);
  });
  console.log('\n=== CACHE GAPS ===');
  console.log(report.cacheGaps);
  console.log('Unreferenced localStorage keys count:', report.cacheGaps.unreferencedLocalStorageKeys.length);
  console.log('\n=== ONBOARDING CHECKS ===');
  console.log(report.onboardingChecks);
  console.log('\n=== DOC READER UNCHECKED ===', report.docReaderPlanUnchecked.length);
  console.log('=== ROADMAP V2 DEFERRED LINES ===', report.roadmapV2DeferredLines.length);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
