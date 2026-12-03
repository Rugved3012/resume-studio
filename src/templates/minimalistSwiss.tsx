import type { ReactNode } from 'react';
import { BulletRow, ContactLink, RichText, buildSectionBlocks, contactItems, pt, visibleSections } from './shared';
import type { RenderContext, TemplateDefinition } from './types';

const LABEL_COL = '24%';

function Grid({ ctx, label, children, topPad = 0 }: { ctx: RenderContext; label?: ReactNode; children: ReactNode; topPad?: number }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: `${LABEL_COL} 1fr`, columnGap: pt(14), paddingTop: pt(topPad) }}>
      <div
        style={{
          fontFamily: ctx.headingFont,
          fontSize: pt(ctx.fs * 0.82),
          fontWeight: 700,
          textTransform: 'uppercase',
          letterSpacing: '0.14em',
          color: ctx.accentText,
          paddingTop: pt(1.5),
        }}
      >
        {label}
      </div>
      <div style={{ minWidth: 0 }}>{children}</div>
    </div>
  );
}

/**
 * Minimalist Swiss — asymmetric two-track grid: section labels hang in a narrow left track,
 * content runs in the wide right track. Oversized geometric name, generous whitespace.
 * The grid is a visual device only; DOM order stays label → content for linear parsing.
 */
export const minimalistSwiss: TemplateDefinition = {
  id: 'minimalist-swiss',
  name: 'Minimalist Swiss',
  tagline: 'Asymmetric grid · geometric sans',
  description: 'International Typographic Style: hanging section labels, bold whitespace and a commanding name.',
  atsNote: 'Labels and content share one reading order (label then entry); parses as a single column.',
  atsFriendly: 'good',
  themeDefaults: {
    headingFont: 'inter',
    bodyFont: 'inter',
    fontSize: 9.5,
    lineHeight: 1.42,
    accentColor: '#dc2626',
    sectionSpacing: 14,
    itemSpacing: 8,
    marginX: 17,
    marginY: 16,
  },
  pageStyle: (ctx) => ({ fontFamily: ctx.bodyFont, fontSize: pt(ctx.fs), lineHeight: ctx.lh, color: '#171717' }),
  build: (ctx) => {
    const p = ctx.resume.personal;
    const contacts = contactItems(p);
    const header = (
      <header style={{ display: 'grid', gridTemplateColumns: `1fr auto`, columnGap: pt(18), alignItems: 'end', paddingBottom: pt(6) }}>
        <div>
          <h1
            style={{
              fontFamily: ctx.headingFont,
              fontSize: pt(ctx.fs * 3.1),
              fontWeight: 800,
              letterSpacing: '-0.035em',
              lineHeight: 0.95,
              margin: 0,
            }}
          >
            {p.fullName || 'Your Name'}
            <span style={{ color: ctx.accent }}>.</span>
          </h1>
          {p.headline && <div style={{ marginTop: pt(5), fontSize: pt(ctx.fs * 1.1), fontWeight: 500, color: '#404040' }}>{p.headline}</div>}
        </div>
        <div style={{ textAlign: 'right', fontSize: pt(ctx.fs * 0.9), lineHeight: 1.45, color: '#404040' }}>
          {contacts.map((c, i) => (
            <div key={i}>
              <ContactLink item={c} />
            </div>
          ))}
        </div>
      </header>
    );

    const main = visibleSections(ctx.resume).flatMap((section) =>
      buildSectionBlocks(section, ctx, {
        inlineHeading: true,
        heading: () => null,
        wrap: (node, s, isFirst) => (
          <Grid ctx={ctx} label={isFirst ? s.title : undefined} topPad={isFirst ? ctx.sectionGap : 0}>
            {isFirst ? <div style={{ borderTop: `1.25pt solid #171717`, paddingTop: pt(4) }}>{node}</div> : node}
          </Grid>
        ),
        summary: (html) => <RichText html={html} style={{ fontSize: pt(ctx.fs * 1.04) }} />,
        entry: (e, _s, idx) => (
          <div style={{ paddingTop: idx === 0 ? 0 : pt(ctx.itemGap) }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'baseline' }}>
              <div style={{ fontWeight: 700 }}>
                {e.title}
                {e.subtitle && <span style={{ fontWeight: 400, color: '#525252' }}>{e.title ? ` — ${e.subtitle}` : e.subtitle}</span>}
              </div>
              <div style={{ flexShrink: 0, fontVariantNumeric: 'tabular-nums', color: '#525252', fontSize: pt(ctx.fs * 0.92) }}>{e.date}</div>
            </div>
            {(e.location || e.extra || e.link) && (
              <div style={{ color: '#737373', fontSize: pt(ctx.fs * 0.9) }}>{[e.location, e.extra, e.link].filter(Boolean).join('  ·  ')}</div>
            )}
          </div>
        ),
        bullet: (b) => (
          <BulletRow html={b.html} marker="—" indent={14} style={{ paddingTop: pt(1.25) }} markerStyle={{ color: ctx.accent }} />
        ),
        body: (html) => <RichText html={html} style={{ paddingTop: pt(1), color: '#404040' }} />,
        skills: (s) =>
          s.items
            .filter((g) => g.skills.length)
            .map((g, i) => (
              <div key={g.id} style={{ display: 'grid', gridTemplateColumns: '30% 1fr', columnGap: pt(8), paddingTop: i === 0 ? 0 : pt(2) }}>
                <div style={{ fontWeight: 600 }}>{g.name}</div>
                <div style={{ color: '#404040' }}>{g.skills.join(' / ')}</div>
              </div>
            )),
      }),
    );

    return { header, main };
  },
};
