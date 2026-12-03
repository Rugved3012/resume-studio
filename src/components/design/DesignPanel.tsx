import { Check, Crown, RotateCcw, ShieldCheck, Wand2 } from 'lucide-react';
import { PREMIUM_TEMPLATES, useIsPro } from '@/store/authStore';
import { useStudioStore } from '@/store/studioStore';
import { TEMPLATE_LIST, getTemplate } from '@/templates';
import type { TemplateDefinition } from '@/templates/types';
import { contrastRatio, ensureContrast, wcagLevel } from '@/lib/color';
import { FONTS } from '@/lib/units';
import { DEFAULT_THEME } from '@/data/factories';
import { cn } from '@/lib/cn';
import type { DateFormat, FontFamilyId, PaperSize, Resume } from '@/types/resume';
import { Badge, Button, Select, Slider } from '@/components/ui/primitives';

const ACCENTS = ['#1d4ed8', '#0f766e', '#1e3a5f', '#7c2d12', '#9d174d', '#6d28d9', '#dc2626', '#111827', '#b45309', '#15803d'];

const FONT_OPTIONS = (Object.keys(FONTS) as FontFamilyId[]).map((id) => ({ value: id, label: FONTS[id].label }));

function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: Array<{ value: T; label: string }>; onChange: (v: T) => void; label: string }) {
  return (
    <div>
      <div className="field-label">{label}</div>
      <div className="grid rounded-lg bg-zinc-100 p-0.5 dark:bg-zinc-800" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }} role="radiogroup" aria-label={label}>
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={value === o.value}
            onClick={() => onChange(o.value)}
            className={cn(
              'rounded-md px-2 py-1 text-xs font-medium transition',
              value === o.value ? 'bg-white text-zinc-900 shadow-sm dark:bg-zinc-950 dark:text-zinc-100' : 'text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200',
            )}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Schematic thumbnail communicating each template's structure at a glance. */
function TemplateThumb({ t, accent }: { t: TemplateDefinition; accent: string }) {
  const line = (w: string, extra = '') => <div className={cn('h-[3px] rounded-full bg-zinc-300', extra)} style={{ width: w }} />;
  const head = (w: string) => <div className="h-[4px] rounded-full" style={{ width: w, background: accent }} />;
  switch (t.id) {
    case 'executive-classic':
      return (
        <div className="flex h-full flex-col items-center gap-1 p-2">
          <div className="h-[6px] w-1/2 rounded-full bg-zinc-700" />
          {line('70%')}
          <div className="mt-1 h-px w-full" style={{ background: accent }} />
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex w-full flex-col gap-0.5">
              {head('30%')}
              {line('100%')}
              {line('90%')}
            </div>
          ))}
        </div>
      );
    case 'modern-tech':
      return (
        <div className="flex h-full flex-col gap-[3px] p-2">
          <div className="mx-auto h-[6px] w-1/2 rounded-full bg-zinc-800" />
          {line('80%', 'mx-auto')}
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="mt-0.5 flex flex-col gap-[2px]">
              <div className="h-[3px] w-1/3 rounded-full" style={{ background: accent }} />
              <div className="h-px w-full bg-zinc-400" />
              {line('100%')}
              {line('95%')}
            </div>
          ))}
        </div>
      );
    case 'minimalist-swiss':
      return (
        <div className="flex h-full flex-col gap-1.5 p-2">
          <div className="h-[9px] w-3/4 rounded-sm bg-zinc-900" />
          {[0, 1, 2].map((i) => (
            <div key={i} className="grid grid-cols-[28%_1fr] gap-1.5">
              <div className="h-[3px] rounded-full" style={{ background: accent }} />
              <div className="flex flex-col gap-0.5">
                {line('100%')}
                {line('85%')}
                {line('70%')}
              </div>
            </div>
          ))}
        </div>
      );
    case 'creative-editorial':
      return (
        <div className="grid h-full grid-cols-[32%_1fr]">
          <div className="flex flex-col gap-1 p-1.5" style={{ background: `${accent}1f` }}>
            {head('70%')}
            {line('90%')}
            {line('80%')}
            <div className="mt-1" />
            {head('60%')}
            {line('85%')}
          </div>
          <div className="flex flex-col gap-1 p-1.5">
            <div className="h-[8px] w-3/4 rounded-sm bg-zinc-800" />
            <div className="h-[3px] w-1/3 rounded-full" style={{ background: accent }} />
            {[0, 1].map((i) => (
              <div key={i} className="mt-0.5 flex flex-col gap-0.5">
                {line('50%', 'bg-zinc-500')}
                {line('100%')}
                {line('90%')}
              </div>
            ))}
          </div>
        </div>
      );
    case 'academic-cv':
      return (
        <div className="flex h-full flex-col gap-1 p-2">
          <div className="h-[6px] w-1/2 rounded-full bg-zinc-800" />
          <div className="h-[2px] w-full" style={{ borderTop: `2px double ${accent}` }} />
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex flex-col gap-0.5">
              {head('35%')}
              <div className="grid grid-cols-[20%_1fr] gap-1">
                {line('100%')}
                {line('100%')}
              </div>
              <div className="grid grid-cols-[20%_1fr] gap-1">
                <span />
                {line('80%')}
              </div>
            </div>
          ))}
        </div>
      );
  }
}

export function DesignPanel({ resume }: { resume: Resume }) {
  const setTemplate = useStudioStore((s) => s.setTemplate);
  const pro = useIsPro();
  const updateTheme = useStudioStore((s) => s.updateTheme);
  const t = resume.theme;
  const ratio = contrastRatio(t.accentColor, '#ffffff');
  const level = wcagLevel(ratio);
  const current = getTemplate(resume.templateId);

  return (
    <div className="space-y-6">
      <section>
        <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-zinc-500">Template</h3>
        <div className="grid grid-cols-2 gap-2">
          {TEMPLATE_LIST.map((tpl) => {
            const selected = tpl.id === resume.templateId;
            return (
              <button
                key={tpl.id}
                type="button"
                onClick={() => setTemplate(tpl.id, tpl.themeDefaults)}
                className={cn(
                  'group relative overflow-hidden rounded-lg border text-left transition',
                  selected ? 'border-brand-500 ring-2 ring-brand-500/25' : 'border-zinc-200 hover:border-zinc-300 dark:border-zinc-800 dark:hover:border-zinc-700',
                )}
                aria-pressed={selected}
              >
                <div className="aspect-[8.5/7] border-b border-zinc-100 bg-white dark:border-zinc-800">
                  <TemplateThumb t={tpl} accent={selected ? t.accentColor : (tpl.themeDefaults.accentColor ?? '#1d4ed8')} />
                </div>
                <div className="p-2">
                  <div className="flex items-center justify-between gap-1">
                    <span className="truncate text-xs font-semibold text-zinc-900 dark:text-zinc-100">{tpl.name}</span>
                    {!pro && PREMIUM_TEMPLATES.has(tpl.id) && (
                      <span className="ml-auto inline-flex shrink-0 items-center gap-0.5 rounded bg-amber-400/15 px-1 text-[9.5px] font-semibold text-amber-600 dark:text-amber-400" title="Preview free; export needs Pro">
                        <Crown className="h-2.5 w-2.5" /> PRO
                      </span>
                    )}
                    {selected && <Check className="h-3.5 w-3.5 shrink-0 text-brand-600" />}
                  </div>
                  <div className="truncate text-[10.5px] text-zinc-500">{tpl.tagline}</div>
                </div>
              </button>
            );
          })}
        </div>
        <div className="mt-2 flex items-start gap-2 rounded-lg bg-zinc-50 p-2.5 text-[11px] text-zinc-600 dark:bg-zinc-900 dark:text-zinc-400">
          <ShieldCheck className={cn('mt-0.5 h-3.5 w-3.5 shrink-0', current.atsFriendly === 'excellent' ? 'text-emerald-500' : 'text-amber-500')} />
          <span>
            <strong className="text-zinc-800 dark:text-zinc-200">ATS: {current.atsFriendly === 'excellent' ? 'Excellent' : 'Good'}.</strong> {current.atsNote}
          </span>
        </div>
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">Typography</h3>
          <Button size="xs" variant="ghost" icon={<RotateCcw className="h-3 w-3" />} onClick={() => updateTheme({ ...DEFAULT_THEME, paperSize: t.paperSize, ...current.themeDefaults })}>
            Reset
          </Button>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Select label="Headings" value={t.headingFont} options={FONT_OPTIONS} onValueChange={(v) => updateTheme({ headingFont: v })} />
          <Select label="Body" value={t.bodyFont} options={FONT_OPTIONS} onValueChange={(v) => updateTheme({ bodyFont: v })} />
        </div>
        <Slider label="Font size" value={t.fontSize} min={8} max={12} step={0.25} onChange={(v) => updateTheme({ fontSize: v })} format={(v) => `${v.toFixed(2)} pt`} />
        <Slider label="Line height" value={t.lineHeight} min={1.05} max={1.7} step={0.01} onChange={(v) => updateTheme({ lineHeight: v })} format={(v) => v.toFixed(2)} />
      </section>

      <section className="space-y-2">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">Accent color</h3>
        <div className="flex flex-wrap items-center gap-1.5">
          {ACCENTS.map((c) => (
            <button
              key={c}
              type="button"
              aria-label={`Accent ${c}`}
              onClick={() => updateTheme({ accentColor: c })}
              className={cn('h-6 w-6 rounded-full ring-offset-2 transition dark:ring-offset-zinc-950', t.accentColor.toLowerCase() === c && 'ring-2 ring-zinc-900 dark:ring-zinc-100')}
              style={{ background: c }}
            />
          ))}
          <label className="relative ml-1 flex h-6 cursor-pointer items-center gap-1 rounded-md border border-zinc-200 px-1.5 text-[11px] text-zinc-600 dark:border-zinc-800 dark:text-zinc-300">
            <span className="h-3.5 w-3.5 rounded-sm" style={{ background: t.accentColor }} />
            <span className="font-mono">{t.accentColor}</span>
            <input type="color" value={t.accentColor} onChange={(e) => updateTheme({ accentColor: e.target.value })} className="absolute inset-0 cursor-pointer opacity-0" aria-label="Custom accent color" />
          </label>
        </div>
        <div className="flex items-center justify-between rounded-lg border border-zinc-200 px-2.5 py-2 dark:border-zinc-800">
          <div className="text-[11px] text-zinc-600 dark:text-zinc-400">
            Contrast on white: <span className="font-mono font-semibold">{ratio.toFixed(2)}:1</span>{' '}
            <Badge tone={level === 'AAA' || level === 'AA' ? 'good' : level === 'AA Large' ? 'warn' : 'bad'}>WCAG {level}</Badge>
          </div>
          {ratio < 4.5 && (
            <Button size="xs" variant="subtle" icon={<Wand2 className="h-3 w-3" />} onClick={() => updateTheme({ accentColor: ensureContrast(t.accentColor) })}>
              Fix
            </Button>
          )}
        </div>
        {ratio < 4.5 && <p className="text-[11px] text-zinc-500">Text set in the accent color is automatically darkened to stay readable; decorative rules keep your exact color.</p>}
      </section>

      <section className="space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">Layout & spacing</h3>
        <Segmented<PaperSize> label="Paper" value={t.paperSize} options={[{ value: 'Letter', label: 'US Letter' }, { value: 'A4', label: 'A4' }]} onChange={(v) => updateTheme({ paperSize: v })} />
        <Slider label="Side margins" value={t.marginX} min={8} max={30} step={0.5} onChange={(v) => updateTheme({ marginX: v })} format={(v) => `${v} mm`} />
        <Slider label="Top / bottom margins" value={t.marginY} min={8} max={30} step={0.5} onChange={(v) => updateTheme({ marginY: v })} format={(v) => `${v} mm`} />
        <Slider label="Section spacing" value={t.sectionSpacing} min={3} max={24} step={0.5} onChange={(v) => updateTheme({ sectionSpacing: v })} format={(v) => `${v} pt`} />
        <Slider label="Entry spacing" value={t.itemSpacing} min={1} max={16} step={0.5} onChange={(v) => updateTheme({ itemSpacing: v })} format={(v) => `${v} pt`} />
      </section>

      <section>
        <Segmented<DateFormat>
          label="Date format"
          value={t.dateFormat}
          options={[
            { value: 'MM/YYYY', label: '03/2024' },
            { value: 'Month YYYY', label: 'Mar 2024' },
            { value: 'YYYY', label: '2024' },
          ]}
          onChange={(v) => updateTheme({ dateFormat: v })}
        />
      </section>
    </div>
  );
}
