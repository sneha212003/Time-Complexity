// script.js - C++ Time Complexity Analyzer

const editor    = document.getElementById('editor');
const lineNums  = document.getElementById('lineNums');
const annotated = document.getElementById('annotated');
const breakdownBody = document.getElementById('breakdownBody');
const overallTime   = document.getElementById('overallTime');
const overallTimeSub= document.getElementById('overallTimeSub');
const overallSpace  = document.getElementById('overallSpace');
const overallSpaceSub=document.getElementById('overallSpaceSub');
const outputBox = document.getElementById('outputBox');
const statusDot = document.getElementById('statusDot');
const statusText= document.getElementById('statusText');
const outputDot = document.getElementById('outputDot');

let analysisData = [];
let simInterval  = null;
let isSimulating = false;

const EXAMPLE = `#include <iostream>
using namespace std;

// Function to find element (O(n))
int linearSearch(int arr[], int n, int key) {
    for (int i = 0; i < n; i++) {
        if (arr[i] == key)
            return i;
    }
    return -1;
}

// Binary search - O(log n)
int binarySearch(int arr[], int n, int key) {
    int lo = 0, hi = n - 1;
    while (lo <= hi) {
        int mid = (lo + hi) / 2;
        if (arr[mid] == key) return mid;
        else if (arr[mid] < key) lo = mid + 1;
        else hi = mid - 1;
    }
    return -1;
}

int main() {
    int n = 5;
    int arr[5] = {1, 2, 3, 4, 5};

    // O(n^2) - nested loops
    for (int i = 0; i < n; i++) {
        for (int j = 0; j < n; j++) {
            cout << i * j << " ";
        }
        cout << endl;
    }

    // O(n) single loop
    for (int i = 0; i < n; i++) {
        cout << arr[i] << " ";
    }

    int result = binarySearch(arr, n, 3);
    cout << "Found at: " << result << endl;

    return 0;
}`;

const C_ORDER = ['O(1)','O(log n)','O(n)','O(n log n)','O(n²)','O(n³)','O(2ⁿ)'];
const rank = c => { const i = C_ORDER.indexOf(c); return i >= 0 ? i : 3; };
const maxC = (a,b) => rank(a) >= rank(b) ? a : b;

function badgeClass(c) {
  if (c==='O(1)')       return 'b-o1';
  if (c==='O(log n)')   return 'b-olog';
  if (c==='O(n)')       return 'b-on';
  if (c==='O(n log n)') return 'b-onl';
  if (c==='O(n²)')      return 'b-on2';
  if (c==='O(n³)')      return 'b-on2';
  return 'b-onk';
}

function syntaxHL(raw) {
  const KW = ['int','float','double','char','bool','void','return','for','while','do','if','else','break','continue','switch','case','class','struct','public','private','protected','new','delete','using','namespace','auto','const','long','short','unsigned','signed','true','false','nullptr','main','include'];
  const TY = ['vector','map','set','queue','stack','pair','array','list','deque','unordered_map','unordered_set','priority_queue','string','endl'];
  const FN = ['cout','cin','printf','scanf','push_back','pop_back','size','sort','find','begin','end','length','substr','swap','min','max','abs','sqrt','pow','lower_bound','upper_bound','binary_search','linearSearch','binarySearch'];

  let s = raw.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');

  const cmtIdx = s.indexOf('//');
  if (cmtIdx >= 0) {
    return s.slice(0,cmtIdx) + `<span class="sc">${s.slice(cmtIdx)}</span>`;
  }

  s = s.replace(/"([^"]*?)"/g, '<span class="ss">"$1"</span>');
  s = s.replace(/\b(\d+\.?\d*)\b/g, '<span class="sn">$1</span>');
  const fnRe = new RegExp('\\b('+FN.join('|')+')\\b','g');
  s = s.replace(fnRe, '<span class="sf">$1</span>');
  const tyRe = new RegExp('\\b('+TY.join('|')+')\\b','g');
  s = s.replace(tyRe, '<span class="st">$1</span>');
  const kwRe = new RegExp('\\b('+KW.join('|')+')\\b','g');
  s = s.replace(kwRe, '<span class="sk">$1</span>');

  return s;
}

function analyzeCode(lines) {
  const result = [];
  const loopStack = [];
  let braceBalance = 0;
  const openBracesOnStack = [];

  const isForLoop    = l => /^\s*for\s*\(/.test(l);
  const isWhileLoop  = l => /^\s*while\s*\(/.test(l) && !/^\s*\/\//.test(l);
  const isDoLoop     = l => /^\s*do\s*\{?\s*$/.test(l);
  const isSort       = l => /\bsort\s*\(/.test(l);
  const isBinSearch  = l => /\b(binary_search|lower_bound|upper_bound)\b/.test(l);
  const isHalving    = l => /(\w+)\s*(\/=\s*2|>>=\s*1|\s*=\s*\(?\s*\w+\s*\+\s*\w+\s*\)?\s*\/\s*2)/.test(l);
  const isCout       = l => /\bcout\s*<</.test(l);
  const isRecursive  = (l, fn) => fn && new RegExp('\\b'+fn+'\\s*\\(').test(l);
  const opens  = l => (l.match(/\{/g)||[]).length;
  const closes = l => (l.match(/\}/g)||[]).length;

  const funcNames = new Set();
  for (const l of lines) {
    const m = l.match(/^\s*(?:(?:int|void|bool|float|double|long|auto|string)\s+)+(\w+)\s*\([^)]*\)\s*\{?\s*$/);
    if (m && !['if','for','while','switch'].includes(m[1])) funcNames.add(m[1]);
  }
  const funcArr = [...funcNames];

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const t   = raw.trim();
    let individual = 'O(1)';
    let note = '';

    const op = opens(t);
    const cl = closes(t);

    let clTmp = cl;
    while (clTmp > 0 && loopStack.length > 0) {
      const top = loopStack[loopStack.length-1];
      if (braceBalance + op - cl < top.depth) {
        loopStack.pop();
      }
      clTmp--;
    }

    braceBalance += op - cl;

    if (t === '' || t === '{' || t === '}') {
      individual = 'O(1)'; note = 'structural';
    } else if (/^#/.test(t)) {
      individual = 'O(1)'; note = 'preprocessor directive';
    } else if (/^using\s+namespace/.test(t)) {
      individual = 'O(1)'; note = 'namespace declaration';
    } else if (isForLoop(t)) {
      if (isHalving(t)) {
        individual = 'O(log n)'; note = 'for-loop with halving step → O(log n)';
        loopStack.push({comp:'O(log n)', depth: braceBalance});
      } else {
        const vm = t.match(/for\s*\(.*?;\s*\w+\s*<\s*(\w+)/);
        const varName = vm ? vm[1] : 'n';
        individual = 'O(n)'; note = `for-loop iterating over ${varName} → O(n)`;
        loopStack.push({comp:'O(n)', depth: braceBalance});
      }
    } else if (isWhileLoop(t)) {
      if (isHalving(t) || /\blo\b.*\bhi\b/.test(t)) {
        individual = 'O(log n)'; note = 'while-loop with halving → O(log n)';
        loopStack.push({comp:'O(log n)', depth: braceBalance});
      } else {
        individual = 'O(n)'; note = 'while-loop → O(n)';
        loopStack.push({comp:'O(n)', depth: braceBalance});
      }
    } else if (isDoLoop(t)) {
      individual = 'O(n)'; note = 'do-while loop → O(n)';
      loopStack.push({comp:'O(n)', depth: braceBalance});
    } else if (isSort(t)) {
      individual = 'O(n log n)'; note = 'std::sort (introsort) → O(n log n)';
    } else if (isBinSearch(t)) {
      individual = 'O(log n)'; note = 'binary search → O(log n)';
    } else if (funcArr.some(fn => isRecursive(t, fn) && !t.includes('int '+fn) && !t.includes('void '+fn))) {
      individual = 'O(n)'; note = 'recursive function call → O(n) typical';
    } else if (/^\s*(int|float|double|char|bool|long|auto|string|void)\s+\w+\s*\(/.test(t)) {
      individual = 'O(1)'; note = 'function definition header';
    } else if (/^\s*(int|float|double|char|bool|long|short|auto|string)\s+\w/.test(t)) {
      individual = 'O(1)'; note = 'variable declaration';
    } else if (/^\s*return\b/.test(t)) {
      individual = 'O(1)'; note = 'return statement';
    } else if (isCout(t) || /\bcin\s*>>/.test(t)) {
      individual = 'O(1)'; note = 'I/O operation → O(1) per call';
    } else if (/^\s*(if|else|break|continue|case|default)\b/.test(t)) {
      individual = 'O(1)'; note = 'control flow → O(1)';
    } else {
      individual = 'O(1)'; note = 'assignment / arithmetic → O(1)';
    }

    let compounded = individual;
    let calcStr = '';

    const isLoopHeader = isForLoop(t) || isWhileLoop(t) || isDoLoop(t);
    const activeLoops = isLoopHeader
      ? loopStack.slice(0, -1)
      : loopStack.slice();

    if (activeLoops.length > 0 && !isLoopHeader) {
      const parts = [individual, ...activeLoops.map(l => l.comp)];
      if (activeLoops.length === 1) {
        const lc = activeLoops[0].comp;
        if (individual === 'O(1)') { compounded = lc; }
        else if (individual === 'O(n)' && lc === 'O(n)') { compounded = 'O(n²)'; }
        else if (individual === 'O(n log n)' && lc === 'O(n)') { compounded = 'O(n² log n)'; }
        else { compounded = maxC(individual, lc); }
        calcStr = `${individual} × ${lc} = ${compounded}`;
        note += ` (inside 1 loop)`;
      } else if (activeLoops.length === 2) {
        compounded = 'O(n²)';
        calcStr = parts.join(' × ') + ' = O(n²)';
        note += ' (inside 2 nested loops)';
      } else {
        compounded = 'O(n³)';
        calcStr = parts.join(' × ') + ' = O(n³)';
        note += ' (inside 3+ nested loops)';
      }
    } else if (isLoopHeader && activeLoops.length > 0) {
      if (activeLoops.length === 1) {
        compounded = individual === 'O(log n)' ? 'O(n log n)' : 'O(n²)';
        calcStr = `${activeLoops[0].comp} × ${individual} = ${compounded}`;
      } else {
        compounded = 'O(n³)';
        calcStr = `nested ${activeLoops.length+1} loops = O(n³)`;
      }
    } else {
      compounded = individual;
      calcStr = `${individual} — no enclosing loop`;
    }

    result.push({ line:i+1, raw, trimmed:t, individual, compounded, calcStr, note });
  }
  return result;
}

function simulateOutput(lines) {
  let vars = {};
  let n = 5;

  for (const l of lines) {
    const m = l.match(/(?:int|long|auto)\s+(\w+)\s*=\s*(\d+)/);
    if (m) vars[m[1]] = parseInt(m[2]);
  }
  if (vars['n']) n = Math.min(vars['n'], 8);
  else if (vars['N']) n = Math.min(vars['N'], 8);
  else n = 5;

  const code = lines.join('\n');
  const hasDoubleFor = /for\s*\([^)]*\)\s*\{[^}]*for\s*\([^)]*\)\s*\{/.test(code);
  const hasSingleFor = /for\s*\([^)]*\)\s*\{[^}]*cout/.test(code);
  const coutLines = lines.filter(l => /cout\s*<</.test(l) && !/\/\//.test(l.split('cout')[0]));
  const hasEndl = code.includes('endl');
  let out = '';

  if (hasDoubleFor) {
    out += `// Simulated output for nested loops (n=${n}):\n`;
    for (let i = 0; i < n; i++) {
      let row = '';
      for (let j = 0; j < n; j++) {
        row += (i * j) + ' ';
      }
      out += row.trim() + '\n';
    }
  } else if (hasSingleFor) {
    out += `// Simulated single-loop output (n=${n}):\n`;
    for (let i = 0; i < n; i++) out += i + '\n';
  }

  for (const cl of coutLines) {
    const strMatch = cl.match(/cout\s*<<\s*"([^"]*?)"/g);
    if (strMatch) {
      for (const sm of strMatch) {
        const s = sm.match(/"([^"]*?)"/);
        if (s) out += s[1];
      }
      if (/endl/.test(cl) || /\\n/.test(cl)) out += '\n';
    } else {
      const varM = cl.match(/cout\s*<<\s*(\w+)/);
      if (varM && vars[varM[1]] !== undefined) {
        out += vars[varM[1]] + ' ';
        if (/endl/.test(cl)) out += '\n';
      }
    }
  }

  if (!out) out = '// No cout statements detected or output not simulatable.\n// Add cout << statements to see simulated output.';

  const lineCount = lines.filter(l => /for|while/.test(l)).length;
  if (lineCount > 0) {
    out += `\n// Time Complexity: ${overallTime.textContent}`;
    out += `\n// Space Complexity: ${overallSpace.textContent}`;
  }

  return out.trim();
}

function setStatus(text, active) {
  statusText.textContent = text;
  statusDot.className = 'status-dot' + (active ? ' active' : '');
}

function runAnalysis() {
  const code = editor.value;
  if (!code.trim()) { setStatus('No code to analyze', false); return; }
  const lines = code.split('\n');
  analysisData = analyzeCode(lines);
  setStatus('Analysis complete', true);

  let html = '';
  for (const d of analysisData) {
    const hl = syntaxHL(d.raw) || '&nbsp;';
    html += `<div class="code-line" id="aline-${d.line}">
      <span class="ln">${d.line}</span>
      <span class="code-text">${hl}</span>
      <span class="badge ${badgeClass(d.compounded)}">${d.compounded}</span>
    </div>`;
  }
  annotated.innerHTML = html;

  let tbl = `<table class="bt">
    <thead><tr>
      <th>Line</th><th>Code Snippet</th>
      <th>Individual</th><th>Compounded</th>
      <th>Calculation</th><th>Notes</th>
    </tr></thead><tbody>`;
  for (const d of analysisData) {
    if (!d.trimmed || d.trimmed==='{' || d.trimmed==='}') continue;
    tbl += `<tr>
      <td class="td-ln">${d.line}</td>
      <td class="td-code" title="${d.raw.replace(/"/g,"'")}">${d.raw.replace(/</g,'&lt;').replace(/>/g,'&gt;').trim()}</td>
      <td><span class="badge ${badgeClass(d.individual)}">${d.individual}</span></td>
      <td><span class="badge ${badgeClass(d.compounded)}">${d.compounded}</span></td>
      <td class="td-calc">${d.calcStr}</td>
      <td class="td-note">${d.note}</td>
    </tr>`;
  }
  tbl += '</tbody></table>';
  breakdownBody.innerHTML = tbl;

  let worst = 'O(1)';
  for (const d of analysisData) if (rank(d.compounded) > rank(worst)) worst = d.compounded;
  overallTime.textContent = worst;
  const tc = {
    'O(1)':'var(--green)','O(log n)':'var(--blue)','O(n)':'var(--yellow)',
    'O(n log n)':'var(--orange)','O(n²)':'var(--red)','O(n³)':'var(--red)'
  };
  overallTime.style.color = tc[worst] || 'var(--purple)';
  overallTimeSub.textContent = `Worst case: ${worst} — dominated by innermost loop`;

  const codeStr = lines.join('\n');
  let spaceVal = 'O(1)', spaceSub = 'stack variables only';
  if (/\bvector\s*</.test(codeStr) || /\bnew\b/.test(codeStr) || /\bmalloc\b/.test(codeStr)) {
    spaceVal = 'O(n)'; spaceSub = 'dynamic memory allocation detected';
  } else if (analysisData.some(d => /recursive/.test(d.note))) {
    spaceVal = 'O(n)'; spaceSub = 'recursive call stack space';
  }
  overallSpace.textContent = spaceVal;
  overallSpace.style.color = spaceVal === 'O(1)' ? 'var(--green)' : 'var(--yellow)';
  overallSpaceSub.textContent = spaceSub;

  const simOut = simulateOutput(lines);
  outputBox.textContent = simOut;
  outputBox.className = 'output-content';
  outputDot.style.background = 'var(--green)';
  outputDot.style.animation = 'blink 1.5s infinite';
}

function highlightEditorLine(lineNum) {
  const lines = editor.value.split('\n');
  let pos = 0;
  for (let i = 0; i < lineNum-1; i++) pos += lines[i].length + 1;
  const len = (lines[lineNum-1] || '').length;
  editor.focus();
  editor.setSelectionRange(pos, pos + len);

  document.querySelectorAll('#lineNums span').forEach((el,i) => {
    el.classList.toggle('exec-ln', i === lineNum-1);
  });
}

function runSimulation() {
  if (!analysisData.length) { runAnalysis(); }
  if (!analysisData.length) return;
  isSimulating = true;
  document.getElementById('btnSimulate').style.display = 'none';
  document.getElementById('btnStop').style.display = 'inline-flex';
  setStatus('Simulating...', true);
  let idx = 0;
  const delay = parseInt(document.getElementById('speed').value);
  document.querySelectorAll('.code-line').forEach(el => el.classList.remove('executing'));

  simInterval = setInterval(() => {
    if (idx >= analysisData.length || !isSimulating) { stopSimulation(); return; }
    document.querySelectorAll('.code-line').forEach(el => el.classList.remove('executing'));
    const d = analysisData[idx];
    const aEl = document.getElementById('aline-'+d.line);
    if (aEl) { aEl.classList.add('executing'); aEl.scrollIntoView({block:'nearest',behavior:'smooth'}); }
    highlightEditorLine(d.line);
    idx++;
  }, delay);
}

function stopSimulation() {
  clearInterval(simInterval);
  isSimulating = false;
  document.getElementById('btnSimulate').style.display = 'inline-flex';
  document.getElementById('btnStop').style.display = 'none';
  document.querySelectorAll('.code-line').forEach(el => el.classList.remove('executing'));
  document.querySelectorAll('#lineNums span').forEach(el => el.classList.remove('exec-ln'));
  setStatus('Ready', false);
}

function updateLineNums() {
  const lines = editor.value.split('\n');
  lineNums.innerHTML = lines.map((_,i)=>`<span>${i+1}</span>`).join('');
}

editor.addEventListener('input', updateLineNums);
editor.addEventListener('scroll', () => { lineNums.scrollTop = editor.scrollTop; });
editor.addEventListener('keydown', e => {
  if (e.key === 'Tab') {
    e.preventDefault();
    const s = editor.selectionStart, en = editor.selectionEnd;
    editor.value = editor.value.substring(0,s) + '    ' + editor.value.substring(en);
    editor.selectionStart = editor.selectionEnd = s + 4;
    updateLineNums();
  }
});

document.getElementById('btnAnalyze').addEventListener('click', runAnalysis);
document.getElementById('btnSimulate').addEventListener('click', runSimulation);
document.getElementById('btnStop').addEventListener('click', stopSimulation);
document.getElementById('btnExample').addEventListener('click', () => {
  editor.value = EXAMPLE;
  updateLineNums();
  runAnalysis();
});
document.getElementById('btnClear').addEventListener('click', () => {
  stopSimulation();
  editor.value = '';
  annotated.innerHTML = '<div class="placeholder">Click "Analyze Code" to see per-line complexity</div>';
  breakdownBody.innerHTML = '<div class="placeholder">Run analysis to see line-by-line breakdown with calculations</div>';
  overallTime.textContent = '—'; overallTime.style.color = 'var(--text3)';
  overallTimeSub.textContent = 'Run analysis first';
  overallSpace.textContent = '—'; overallSpace.style.color = 'var(--text3)';
  overallSpaceSub.textContent = 'Run analysis first';
  outputBox.textContent = 'Run analysis to see simulated output of your code...';
  outputBox.className = 'output-content empty';
  outputDot.style.background = 'var(--text3)';
  outputDot.style.animation = 'none';
  analysisData = [];
  lineNums.innerHTML = '<span>1</span>';
  setStatus('Ready', false);
});

document.getElementById('breakdownToggle').addEventListener('click', () => {
  const body = document.getElementById('breakdownBody');
  const chev = document.getElementById('breakdownChevron');
  if (body.style.display === 'none') {
    body.style.display = ''; chev.classList.add('open');
  } else {
    body.style.display = 'none'; chev.classList.remove('open');
  }
});

editor.addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); runAnalysis(); }
});

updateLineNums();