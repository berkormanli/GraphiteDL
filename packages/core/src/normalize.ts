export function normalizeGraphiteSource(source: string): string {
  const lines: string[] = [];
  
  for (const rawLine of source.split('\n')) {
    const line = rawLine.trim();
    
    if (line === '' || line.startsWith('//') || line.startsWith('/*')) {
      lines.push(rawLine);
      continue;
    }
    
    if (line.startsWith('flowchart') || line.startsWith('sequence') || 
        line.startsWith('erd') || line.startsWith('class') ||
        line.startsWith('state') || line.startsWith('c4') ||
        line.startsWith('gantt') || line.startsWith('mindmap') ||
        line.startsWith('net') || line.startsWith('timeline') ||
        line.startsWith('gitgraph')) {
      lines.push(rawLine);
      continue;
    }
    
    const normalized = normalizeLine(line);
    if (normalized) {
      lines.push(...normalized.split('\n').map(l => l.trim()));
    }
  }
  
  return lines.join('\n');
}

function normalizeLine(line: string): string {
  if (line.includes('->') || line.includes('-->') || line.includes('<->') || line.includes('<--')) {
    return normalizeEdgeLine(line);
  }
  
  if (line.includes('direction') || line.includes('title')) {
    return '';
  }
  
  if (line.startsWith('style ') && line.includes(' fill ')) {
    return '';
  }
  
  const nodeResult = normalizeNodeDef(line);
  if (nodeResult) {
    return nodeResult;
  }
  
  return line;
}

function normalizeEdgeLine(line: string): string {
  const arrowMatches = line.match(/((?:->|-->|<->|<--)+)/g);
  if (!arrowMatches) return line;
  
  const arrow = arrowMatches[0].trim();
  const parts = line.split(/(?:->|-->|<->|<--)+/).filter(p => p.trim());
  
  if (parts.length < 2) return line;
  
  const results: string[] = [];
  
  for (let i = 0; i < parts.length - 1; i++) {
    const fromRaw = parts[i].trim();
    const toRaw = parts[i + 1].trim();
    
    const from = extractNodeId(fromRaw);
    const to = extractNodeId(toRaw);
    
    results.push(`${from} ${arrow} ${to}`);
    
    const fromLabel = extractLabel(fromRaw);
    if (fromLabel) {
      results.push(`${from} "${fromLabel}"`);
    }
    
    const toLabel = extractLabel(toRaw);
    if (toLabel) {
      results.push(`${to} "${toLabel}"`);
    }
  }
  
  return results.join('\n');
}

function normalizeNodeDef(line: string): string {
  const match = line.match(/^([a-zA-Z_][a-zA-Z0-9_]*)\s*\{(.+)\}$/);
  if (!match) return '';
  
  const id = match[1];
  const props = match[2];
  
  let label = '';
  let shape = '';
  
  const labelMatch = props.match(/label\s+"([^"]+)"/);
  if (labelMatch) label = labelMatch[1];
  
  const shapeMatch = props.match(/shape\s+"([^"]+)"/);
  if (shapeMatch) {
    const shapeVal = shapeMatch[1].toLowerCase();
    if (shapeVal === 'diamond') shape = '{}';
    else if (shapeVal === 'parallelogram') shape = '[()]';
    else if (shapeVal === 'rectangle' || shapeVal === 'box') shape = '[]';
    else if (shapeVal === 'stadium' || shapeVal === 'pill') shape = '[[]]';
    else if (shapeVal === 'cylinder' || shapeVal === 'database') shape = '[( )]';
    else if (shapeVal === 'circle' || shapeVal === 'rounded') shape = '(())';
  }
  
  if (label || shape) {
    let result = id;
    if (label) result += ` "${label}"`;
    if (shape) result += shape;
    return result;
  }
  
  return '';
}

function extractNodeId(segment: string): string {
  segment = segment.trim();
  
  const bracketParenMatch = segment.match(/^(.+?)\[\("([^"]+)"\)\]$/);
  if (bracketParenMatch) {
    return bracketParenMatch[1].trim();
  }
  
  const patterns = [
    /^(.+?)\[\[(.*?)\]\]$/,
    /^(.+?)\[\((.*?)\)\]$/,
    /^(.+?)\(\((.*?)\)\)$/,
    /^(.+?)\[(.*?)\]$/,
    /^(.+?)\((.*?)\)$/,
    /^(.+?)\{(.*?)\}$/,
  ];
  
  for (const regex of patterns) {
    const match = segment.match(regex);
    if (match) {
      return match[1].trim();
    }
  }
  
  const stringMatch = segment.match(/^(.+?)\s+"([^"]+)"$/);
  if (stringMatch) {
    return stringMatch[1].trim();
  }
  
  return segment;
}

function extractLabel(segment: string): string {
  segment = segment.trim();
  
  const bracketParenMatch = segment.match(/^(.+?)\[\("([^"]+)"\)\]$/);
  if (bracketParenMatch) {
    return bracketParenMatch[2];
  }
  
  const patterns = [
    { regex: /^(.+?)\[\[(.*?)\]\]$/, labelIdx: 2 },
    { regex: /^(.+?)\[\((.*?)\)\]$/, labelIdx: 2 },
    { regex: /^(.+?)\(\((.*?)\)\)$/, labelIdx: 2 },
    { regex: /^(.+?)\[(.*?)\]$/, labelIdx: 2 },
    { regex: /^(.+?)\((.*?)\)$/, labelIdx: 2 },
    { regex: /^(.+?)\{(.*?)\}$/, labelIdx: 2 },
  ];
  
  for (const { regex, labelIdx } of patterns) {
    const match = segment.match(regex);
    if (match && match[labelIdx]) {
      return match[labelIdx];
    }
  }
  
  const stringMatch = segment.match(/^(.+?)\s+"([^"]+)"$/);
  if (stringMatch) {
    return stringMatch[2];
  }
  
  return '';
}
