import type { Finding, Snapshot } from '../state/report.ts';
import { failureBlock } from './failures.ts';
import { problems } from './incidents.ts';
import { oddsExplanation } from './survival.ts';
import { accounting, clean, evidence, forecast } from './summary.ts';

const heading = 'Nightjar morning report';
const columns = ['Test', 'Before', 'After', 'Clean-run odds', 'Root cause (hypothesis)', 'Verification', 'Decision', 'SonarQube gate', 'PR'];
const caveat = 'Forecast counts verified proposals as well as merged fixes. A proposal has not changed the base branch. Infrastructure cases are excluded.';
const odds = `Rates show failures / observations. ${oddsExplanation}`;

function prUrl(row: Finding) {
  const url = clean(row.pr ?? '');
  if (/^https:\/\/github\.com\/[\w-]+\/[\w.-]+\/pull\/[1-9]\d*$/.test(url)) return url;
}

function escape(text: string) {
  return clean(text).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;').replaceAll("'", '&#39;');
}

// Code spans prevent autolinks, formatting, inline HTML and forged headings. Escape GFM cell separators too.
function code(text: string) {
  const value = clean(text).replaceAll('`', '\\u0060').replaceAll('|', '\\u007c')
    .replaceAll('<', '\\u003c').replaceAll('>', '\\u003e');
  return '`' + value + '`';
}

const style = `:root{color-scheme:light dark;font:16px/1.6 system-ui,sans-serif}
body{max-width:90rem;margin:3rem auto;padding:0 4vw;overflow-wrap:anywhere}
h1,h2{line-height:1.2}h2{margin-top:2rem}h2+p{font-size:1.15rem}
div{overflow:auto}table{border-collapse:collapse;min-width:70rem}
th,td{padding:.65rem;vertical-align:top;border-bottom:1px solid #8896;text-align:left}
th{background:#5892}td:first-child{min-width:12rem}li{margin-bottom:.35rem}`;

function format(html: boolean) {
  const text = html ? escape : code;
  const link = (label: string, url?: string) => {
    if (!url) return text(label);
    return html ? `<a href="${url}">${escape(label)}</a>` : `[${code(label)}](${url})`;
  };
  const paragraph = (value: string) => html ? `<p>${escape(value)}</p>` : value;
  const section = (title: string) => html ? `<h2>${title}</h2>` : `## ${title}`;
  const list = (lines: string[]) => {
    const entries = lines.length ? lines : ['None recorded.'];
    return html ? `<ul>${entries.map(line => `<li>${line}</li>`).join('\n')}</ul>` : entries.map(line => `- ${line}`).join('\n');
  };
  const row = (values: string[], tag = 'td') => html
    ? `<tr>${values.map(value => `<${tag}>${value}</${tag}>`).join('')}</tr>` : `| ${values.join(' | ')} |`;
  return { text, link, paragraph, section, list, row };
}

function page(snapshot: Snapshot, intro: string, html: boolean): string {
  const { text, link, paragraph, section, list, row } = format(html);
  const table = snapshot.findings.map(finding => {
    const pr = prUrl(finding);
    const gate = link(finding.gate ?? 'unknown', pr && `${pr}/checks`);
    return row([...evidence(finding).map(text), gate, pr ? link('Review', pr) : '—']);
  });
  const pending = snapshot.findings.filter(finding => finding.status !== 'merged');
  const groups = Map.groupBy(pending, finding => prUrl(finding) ?? finding);
  const needs = Array.from(groups.values(), members => {
    const finding = members[0]!;
    const action = members.every(row => row.status === 'ready-for-human') ? 'Review PR' : 'Investigate';
    const subject = members.length > 1 ? `${members.length} tests` : finding.testId;
    return `${action}: ${link(subject, prUrl(finding))} — ${text(finding.decisionReason ?? finding.status)}`;
  });
  const findings = [row(columns, 'th'), html ? '</thead><tbody>' : row(columns.map(() => '---')), ...table].join('\n');
  const body = [
    html ? `<h1>${heading}</h1>` : `# ${heading}`, text(snapshot.nightId), paragraph(intro),
    section('Flake forecast'), paragraph(forecast(snapshot.findings)), paragraph(caveat),
    section('Needs you'), list(needs), section('Test evidence'),
    html ? `<div><table><thead>${findings}</tbody></table></div>` : findings, paragraph(odds),
    section('Shift ledger'), list(accounting(snapshot).map(text)),
    section('What went wrong'), list(problems(snapshot).map(text)),
    link('Verification details and tracebacks', 'verification-failures.md'),
  ].join('\n\n');
  if (!html) return body + '\n';
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
<title>${heading}</title><style>${style}</style></head><body>${body}</body></html>\n`;
}

export function pages(snapshot: Snapshot, intro: string) {
  const inconclusive = snapshot.events.filter(event => event.agent === 'verifier' && event.event === 'note'
    && String(event.data.message).startsWith('inconclusive: '));
  const failures = ['# Verification failures', code(snapshot.nightId),
    ...inconclusive.map(event => code(String(event.data.message))),
    ...(snapshot.diagnostics.length ? snapshot.diagnostics.map(failureBlock) : ['None recorded.'])].join('\n\n') + '\n';
  return { markdown: page(snapshot, intro, false), html: page(snapshot, intro, true), failures };
}
