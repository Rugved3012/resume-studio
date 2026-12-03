import { capitalize, wordCount } from '../../lib/text';
import { diagnoseBullet, isQuantified, startsWithActionVerb, weakOpener } from './ats';
import { ACTION_VERBS, FILLER_PHRASES, type VerbTone } from './lexicon';
import type { RewriteRequest, RewriteResult, RewriteSuggestion, RewriteTone } from './types';

const IRREGULAR_PAST: Record<string, string> = {
  build: 'built', building: 'built', lead: 'led', leading: 'led', run: 'ran', running: 'ran', write: 'wrote', writing: 'wrote',
  make: 'made', making: 'made', set: 'set', setting: 'set', teach: 'taught', teaching: 'taught', sell: 'sold', selling: 'sold',
  bring: 'brought', bringing: 'brought', send: 'sent', sending: 'sent', drive: 'drove', driving: 'drove', grow: 'grew', growing: 'grew',
  win: 'won', winning: 'won', cut: 'cut', cutting: 'cut', hold: 'held', holding: 'held', think: 'thought', thinking: 'thought',
  give: 'gave', giving: 'gave', take: 'took', taking: 'took', oversee: 'oversaw', overseeing: 'oversaw', begin: 'began', beginning: 'began',
  ship: 'shipped', shipping: 'shipped', plan: 'planned', planning: 'planned',
};

const IRREGULAR_GERUND: Record<string, string> = {
  led: 'leading', built: 'building', drove: 'driving', grew: 'growing', won: 'winning', cut: 'cutting', ran: 'running', wrote: 'writing',
  made: 'making', taught: 'teaching', oversaw: 'overseeing', shipped: 'shipping', planned: 'planning', held: 'holding', set: 'setting',
  'art-directed': 'art-directing', sold: 'selling', brought: 'bringing', sent: 'sending',
};

const TOPIC_HINTS: Array<[VerbTone, RegExp]> = [
  ['technical', /\b(api|apis|system|platform|pipeline|service|services|code|infrastructure|database|backend|frontend|app|feature|architecture|cloud|deploy|kubernetes|model|algorithm|sdk|integration|automation|script|tool)/i],
  ['growth', /\b(revenue|sales|arr|mrr|users|customers|growth|conversion|pipeline|market|signups|subscribers|traffic|engagement|retention|deals)/i],
  ['efficiency', /\b(cost|costs|time|latency|process|processes|errors|incidents|manual|spend|budget|waste|turnaround|cycle)/i],
  ['leadership', /\b(team|teams|engineers|hires|people|staff|cross-functional|stakeholders|direct reports|squad|org|organization|mentor)/i],
  ['analysis', /\b(data|analysis|report|reports|forecast|model|insights|dashboard|metrics|research|audit)/i],
  ['communication', /\b(presentation|clients|executives|partners|vendors|training|documentation|workshops)/i],
  ['creative', /\b(brand|design|campaign|visual|identity|content|creative|illustration|packaging|layout)/i],
];

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return Math.abs(h);
}

function toPast(word: string): string {
  const lower = word.toLowerCase();
  if (IRREGULAR_PAST[lower]) return IRREGULAR_PAST[lower];
  if (lower.endsWith('ing')) {
    const stem = lower.slice(0, -3);
    // "planning" → "planned" keeps the doubled consonant; "managing" → "manag" + "ed" → "managed".
    return `${stem}ed`;
  }
  if (lower.endsWith('ed')) return lower;
  if (lower.endsWith('e')) return `${lower}d`;
  if (/[^aeiou]y$/.test(lower)) return `${lower.slice(0, -1)}ied`;
  return `${lower}ed`;
}

export function toGerund(pastVerb: string): string {
  const lower = pastVerb.toLowerCase();
  if (IRREGULAR_GERUND[lower]) return IRREGULAR_GERUND[lower];
  if (lower.endsWith('ied')) return `${lower.slice(0, -3)}ying`;
  if (lower.endsWith('ed')) return `${lower.slice(0, -2)}ing`;
  return `${lower}ing`;
}

function lowerFirst(s: string): string {
  if (!s) return s;
  const first = s.split(/\s+/)[0];
  if (first.length > 1 && (first === first.toUpperCase() || /[A-Z]/.test(first.slice(1)))) return s; // acronym / ProperCase
  return s.charAt(0).toLowerCase() + s.slice(1);
}

function cleanBullet(raw: string): string {
  let t = raw.replace(/\s+/g, ' ').trim().replace(/^[•\-–*]\s*/, '').replace(/[.;]\s*$/, '');
  t = t.replace(/^(I|We)\s+/i, '');
  for (const [re, rep] of FILLER_PHRASES) t = t.replace(re, rep);
  const opener = weakOpener(t);
  if (opener) t = t.slice(opener.length).trim();
  return t.replace(/\s{2,}/g, ' ').trim();
}

interface Parsed {
  verb: string | null;
  object: string;
  metric: string | null;
}

function parse(text: string): Parsed {
  const cleaned = cleanBullet(text);
  const metricMatch = /((?:\$|£|€)\s?\d[\d,.]*\s?(?:k|m|mm|b|bn|million|billion)?|\d[\d,.]*\s?(?:%|percent|x|×)|\d[\d,.]*\+?\s(?:users|customers|clients|engineers|people|hours|days|weeks|requests|transactions|accounts|stores|countries|markets))/i.exec(
    cleaned,
  );
  const [first, ...rest] = cleaned.split(' ');
  if (!first) return { verb: null, object: '', metric: null };
  if (startsWithActionVerb(cleaned) && !/ing$/i.test(first)) {
    return { verb: capitalize(first.toLowerCase()), object: rest.join(' '), metric: metricMatch?.[0] ?? null };
  }
  if (/ing$/i.test(first) && first.length > 4) {
    return { verb: capitalize(toPast(first)), object: rest.join(' '), metric: metricMatch?.[0] ?? null };
  }
  if (/^(manage|develop|create|design|build|lead|run|write|implement|analyze|plan|coordinate|maintain|support|improve|launch|own|drive|deliver)s?$/i.test(first)) {
    return { verb: capitalize(toPast(first.replace(/s$/i, ''))), object: rest.join(' '), metric: metricMatch?.[0] ?? null };
  }
  return { verb: null, object: lowerFirst(cleaned), metric: metricMatch?.[0] ?? null };
}

function topicTone(text: string): VerbTone {
  for (const [tone, re] of TOPIC_HINTS) if (re.test(text)) return tone;
  return 'technical';
}

function pickVerb(tone: VerbTone, seed: string, avoid: string | null, offset = 0): string {
  const list = ACTION_VERBS[tone].filter((v) => v.toLowerCase() !== avoid?.toLowerCase());
  return list[(hash(seed) + offset) % list.length];
}

function stripMetric(object: string, metric: string | null): string {
  if (!metric) return object;
  return object
    .replace(new RegExp(`[,;]?\\s*(by|of|to|reaching|resulting in|achieving)?\\s*${metric.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'i'), '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function trimWords(s: string, max: number): string {
  const words = s.split(' ');
  return words.length <= max ? s : words.slice(0, max).join(' ').replace(/[,;:]$/, '');
}

function finalize(s: string): string {
  return capitalize(s.replace(/\s+,/g, ',').replace(/\s{2,}/g, ' ').replace(/,\s*,/g, ',').trim());
}

const TONE_TO_VERB_TONE: Record<RewriteTone, (text: string) => VerbTone> = {
  leadership: () => 'leadership',
  technical: () => 'technical',
  concise: (t) => topicTone(t),
  metrics: (t) => {
    const tt = topicTone(t);
    return tt === 'efficiency' || tt === 'growth' ? tt : 'growth';
  },
};

/**
 * Deterministic, offline bullet rewriter implementing the XYZ formula
 * ("Accomplished [X] as measured by [Y], by doing [Z]"). Never invents numbers: when the
 * original has no metric, it inserts clearly bracketed placeholders for the user to fill.
 */
export function rewriteBulletHeuristic(req: RewriteRequest): RewriteResult {
  const original = req.bullet.trim();
  const diagnosis = diagnoseBullet(original);
  if (!original) return { suggestions: [], source: 'heuristic', diagnosis: ['Bullet is empty.'] };

  const parsed = parse(original);
  const verbTone = TONE_TO_VERB_TONE[req.tone](original);
  const object = stripMetric(parsed.object, parsed.metric) || parsed.object || 'the initiative';
  const keepVerb = parsed.verb && !/^(Managed|Supported|Worked|Helped|Handled|Did|Made|Used|Utilized)$/i.test(parsed.verb) ? parsed.verb : null;
  const metric = parsed.metric;
  const hasMetric = !!metric || isQuantified(original);
  const seed = `${original}|${req.tone}`;
  const v1 = keepVerb && req.tone === 'concise' ? keepVerb : pickVerb(verbTone, seed, null, 0);
  const v2 = pickVerb(verbTone, seed, v1, 3);
  const resultVerb = pickVerb(verbTone === 'efficiency' ? 'efficiency' : 'growth', seed, null, 1);

  const metricPhrase = metric ?? '[X%]';
  const out: RewriteSuggestion[] = [];

  switch (req.tone) {
    case 'leadership':
      out.push({
        tone: 'leadership',
        text: finalize(`${v1} ${object}, aligning [N] cross-functional stakeholders and delivering ${hasMetric ? metricPhrase : '[measurable outcome]'}`),
        rationale: 'Frames you as the owner and shows scope of influence.',
        hasPlaceholders: true,
      });
      out.push({
        tone: 'leadership',
        text: finalize(`${v2} a team of [N] on ${lowerFirst(object)}, ${hasMetric ? `achieving ${metricPhrase}` : 'improving [key metric] by [X%]'}`),
        rationale: 'Highlights team size and the result the team achieved under your direction.',
        hasPlaceholders: true,
      });
      break;
    case 'technical':
      out.push({
        tone: 'technical',
        text: finalize(`${v1} ${object} using [technologies], ${hasMetric ? `delivering ${metricPhrase}` : 'improving [performance metric] by [X%]'}`),
        rationale: 'Names the stack (keyword coverage) and ties engineering work to a measurable effect.',
        hasPlaceholders: true,
      });
      out.push({
        tone: 'technical',
        text: finalize(`${v2} ${object}, reducing [latency/cost/errors] from [A] to [B]`),
        rationale: 'Before/after framing is the most persuasive form of technical impact.',
        hasPlaceholders: true,
      });
      break;
    case 'concise': {
      const base = trimWords(`${v1} ${object}`, hasMetric ? 14 : 16);
      const text = metric && !base.includes(metric) ? `${base}, ${metric}` : base;
      out.push({ tone: 'concise', text: finalize(text), rationale: 'Removes filler and leads with the verb; under 20 words.', hasPlaceholders: false });
      out.push({
        tone: 'concise',
        text: finalize(trimWords(`${v2} ${object}`, 12) + (hasMetric ? '' : ' ([result])')),
        rationale: 'Shortest viable version — add the result in brackets if you have one.',
        hasPlaceholders: !hasMetric,
      });
      break;
    }
    case 'metrics':
      out.push({
        tone: 'metrics',
        text: finalize(`${resultVerb} ${hasMetric ? `[outcome] by ${metricPhrase}` : '[key metric] by [X%]'} by ${toGerund(v1)} ${object}`),
        rationale: 'Leads with the number so it is seen in a 6-second scan.',
        hasPlaceholders: true,
      });
      out.push({
        tone: 'metrics',
        text: finalize(`${v2} ${object}, saving [N hours/$] per [period] and lifting [metric] [X%]`),
        rationale: 'Stacks two quantified effects to show compounding impact.',
        hasPlaceholders: true,
      });
      break;
  }

  // Always include the canonical XYZ form.
  out.push({
    tone: req.tone,
    text: finalize(`${resultVerb} [X: outcome] as measured by ${hasMetric ? metricPhrase : '[Y: metric]'}, by ${toGerund(v1)} ${object}`),
    rationale: 'Google XYZ formula: Accomplished [X] as measured by [Y], by doing [Z].',
    hasPlaceholders: true,
  });

  const unique = out.filter((s, i) => out.findIndex((o) => o.text === s.text) === i && wordCount(s.text) >= 4);
  return { suggestions: unique, source: 'heuristic', diagnosis };
}
