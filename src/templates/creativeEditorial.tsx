import { tint } from '@/lib/color';
import type { Block } from './types';
import { BulletRow, ContactLink, RichText, buildSectionBlocks, contactItems, pt, visibleSections } from './shared';
import type { RenderContext, TemplateDefinition } from './types';

const SIDE_TYPES = ['skills', 'certifications', 'awards'] as const;

function sideHeading(ctx: RenderContext, title: string, first: boolean) {
  return (
    <h3
      style={{
        fontFamily: ctx.bodyFont,
        fontSize: pt(ctx.fs * 0.82),
        textTransform: 'uppercase',
        letterSpacing: '0.16em',
        fontWeight: 700,
        color: ctx.accentText,
        margin: 0,
        paddingTop: pt(first ? 0 : ctx.sectionGap),
        paddingBottom: pt(4),
      }}
    >
      {title}
    </h3>
  );
}

/**
 * Creative Editorial — a tinted accent sidebar carrying contact, skills and credentials,
 * beside a main column with a display-serif masthead and italic section heads.
 */
export const creativeEditorial: TemplateDefinition = {
  id: 'creative-editorial',
  name: 'Creative Editorial',
  tagline: 'Accent sidebar · refined balance',
  description: 'Magazine-inspired layout with a subtle tinted sidebar. Best for design, marketing and brand roles.',
  atsNote: 'Two columns: most modern ATS read it correctly, but a few legacy parsers may interleave columns. Use Modern Tech for strict ATS portals.',
  atsFriendly: 'good',
  themeDefaults: {
    headingFont: 'playfair-display',
    bodyFont: 'inter',
    fontSize: 9.4,
    lineHeight: 1.42,
    accentColor: '#9d174d',
    sectionSpacing: 12,
    itemSpacing: 8,
    marginX: 14,
    marginY: 15,
  },
  sidebar: {
    position: 'left',
    ratio: 0.3,
    gutterPt: 18,
    headerPlacement: 'main',
    background: (ctx) => tint(ctx.accent, 0.93),
    sectionTypes: [...SIDE_TYPES],
  },
  pageStyle: (ctx) => ({ fontFamily: ctx.bodyFont, fontSize: pt(ctx.fs), lineHeight: ctx.lh, color: '#1f1f1f' }),
  build: (ctx) => {
    const p = ctx.resume.personal;
    const header = (
      <header style={{ paddingBottom: pt(4) }}>
        <h1
          style={{
            fontFamily: ctx.headingFont,
            fontSize: pt(ctx.fs * 3),
            fontWeight: 600,
            lineHeight: 1,
            margin: 0,
            letterSpacing: '-0.01em',
            color: '#141414',
          }}
        >
          {p.fullName || 'Your Name'}
        </h1>
        {p.headline && (
          <div
            style={{
              marginTop: pt(6),
              fontSize: pt(ctx.fs * 0.9),
              textTransform: 'uppercase',
              letterSpacing: '0.2em',
              fontWeight: 600,
              color: ctx.accentText,
            }}
          >
            {p.headline}
          </div>
        )}
        <div style={{ marginTop: pt(8), height: pt(2), width: pt(42), background: ctx.accent }} />
      </header>
    );

    const sections = visibleSections(ctx.resume);
    const sideSections = sections.filter((s) => (SIDE_TYPES as readonly string[]).includes(s.type));
    const mainSections = sections.filter((s) => !(SIDE_TYPES as readonly string[]).includes(s.type));

    const contacts = contactItems(p);
    const side: Block[] = [];
    if (contacts.length) {
      side.push({
        key: 'personal:contact',
        sectionId: 'personal',
        node: (
          <div>
            {sideHeading(ctx, 'Contact', true)}
            {contacts.map((c, i) => (
              <div key={i} style={{ fontSize: pt(ctx.fs * 0.92), paddingTop: pt(1.5), wordBreak: 'break-word' }}>
                <ContactLink item={c} />
              </div>
            ))}
          </div>
        ),
      });
    }

    sideSections.forEach((section) => {
      side.push(
        ...buildSectionBlocks(section, ctx, {
          heading: (s) => sideHeading(ctx, s.title, side.length === 0),
          summary: (html) => <RichText html={html} />,
          entry: (e, _s, idx) => (
            <div style={{ paddingTop: idx === 0 ? 0 : pt(ctx.itemGap * 0.75), fontSize: pt(ctx.fs * 0.92) }}>
              <div style={{ fontWeight: 600 }}>{e.title}</div>
              {e.subtitle && <div style={{ color: '#4a4a4a' }}>{e.subtitle}</div>}
              {(e.date || e.extra) && <div style={{ color: '#6b6b6b' }}>{[e.date, e.extra].filter(Boolean).join(' · ')}</div>}
            </div>
          ),
          bullet: (b) => <BulletRow html={b.html} indent={9} />,
          body: (html) => <RichText html={html} style={{ fontSize: pt(ctx.fs * 0.9), color: '#4a4a4a' }} />,
          skills: (s) =>
            s.items
              .filter((g) => g.skills.length)
              .map((g, i) => (
                <div key={g.id} style={{ paddingTop: i === 0 ? 0 : pt(6), fontSize: pt(ctx.fs * 0.92) }}>
                  {g.name && <div style={{ fontWeight: 600, paddingBottom: pt(1.5) }}>{g.name}</div>}
                  <div style={{ color: '#333' }}>{g.skills.join(' · ')}</div>
                </div>
              )),
        }),
      );
    });

    const main = mainSections.flatMap((section, sIdx) =>
      buildSectionBlocks(section, ctx, {
        heading: (s) => (
          <h2
            style={{
              fontFamily: ctx.headingFont,
              fontStyle: 'italic',
              fontWeight: 600,
              fontSize: pt(ctx.fs * 1.45),
              margin: 0,
              color: '#141414',
              paddingTop: pt(sIdx === 0 ? ctx.sectionGap * 0.6 : ctx.sectionGap),
              paddingBottom: pt(4),
              display: 'flex',
              alignItems: 'center',
              gap: pt(8),
            }}
          >
            <span>{s.title}</span>
            <span style={{ flex: 1, height: '0.6pt', background: tint(ctx.accent, 0.55) }} />
          </h2>
        ),
        summary: (html) => <RichText html={html} style={{ fontSize: pt(ctx.fs * 1.02), color: '#2b2b2b' }} />,
        entry: (e, _s, idx) => (
          <div style={{ paddingTop: idx === 0 ? 0 : pt(ctx.itemGap) }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 10 }}>
              <div style={{ fontWeight: 700, fontSize: pt(ctx.fs * 1.04) }}>{e.title || e.subtitle}</div>
              <div style={{ flexShrink: 0, fontSize: pt(ctx.fs * 0.88), color: ctx.accentText, fontWeight: 600, letterSpacing: '0.04em' }}>{e.date}</div>
            </div>
            {((e.title && e.subtitle) || e.location || e.extra || e.link) && (
              <div style={{ color: '#555', fontSize: pt(ctx.fs * 0.94) }}>
                {[e.title ? e.subtitle : '', e.location, e.extra, e.link].filter(Boolean).join(' · ')}
              </div>
            )}
          </div>
        ),
        bullet: (b) => (
          <BulletRow html={b.html} marker="■" indent={11} style={{ paddingTop: pt(1.25) }} markerStyle={{ color: ctx.accent, fontSize: '0.55em', lineHeight: 2.6 }} />
        ),
        body: (html) => <RichText html={html} style={{ paddingTop: pt(1), color: '#3a3a3a' }} />,
        skills: (s) => s.items.filter((g) => g.skills.length).map((g) => <div key={g.id}>{g.skills.join(' · ')}</div>),
      }),
    );

    return { header, main, side };
  },
};
