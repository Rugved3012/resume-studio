import { Plus, Trash2 } from 'lucide-react';
import { useStudioStore } from '@/store/studioStore';
import { uid } from '@/lib/id';
import type { PersonalInfo } from '@/types/resume';
import { Button, IconButton, TextInput } from '@/components/ui/primitives';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function PersonalInfoEditor({ personal }: { personal: PersonalInfo }) {
  const update = useStudioStore((s) => s.updatePersonal);
  const emailInvalid = personal.email.trim() !== '' && !EMAIL_RE.test(personal.email.trim());

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <TextInput label="Full name" value={personal.fullName} onValueChange={(v) => update({ fullName: v })} placeholder="Avery Chen" autoComplete="name" />
        <TextInput label="Headline" value={personal.headline} onValueChange={(v) => update({ headline: v })} placeholder="Senior Software Engineer" />
        <TextInput
          label="Email"
          type="email"
          value={personal.email}
          onValueChange={(v) => update({ email: v })}
          placeholder="you@example.com"
          autoComplete="email"
          hint={emailInvalid ? <span className="text-amber-600">This doesn’t look like a valid email.</span> : undefined}
        />
        <TextInput label="Phone" type="tel" value={personal.phone} onValueChange={(v) => update({ phone: v })} placeholder="+1 (555) 010-0000" autoComplete="tel" />
        <TextInput label="Location" value={personal.location} onValueChange={(v) => update({ location: v })} placeholder="City, State" />
        <TextInput label="Website" value={personal.website} onValueChange={(v) => update({ website: v })} placeholder="yourname.dev" />
        <TextInput label="LinkedIn" value={personal.linkedin} onValueChange={(v) => update({ linkedin: v })} placeholder="linkedin.com/in/you" />
        <TextInput label="GitHub" value={personal.github} onValueChange={(v) => update({ github: v })} placeholder="github.com/you" />
      </div>

      <div>
        <div className="field-label">Additional links</div>
        <div className="space-y-1.5">
          {personal.links.map((l) => (
            <div key={l.id} className="flex items-center gap-1.5">
              <input
                className="input-base w-28"
                value={l.label}
                placeholder="Label"
                aria-label="Link label"
                onChange={(e) => update({ links: personal.links.map((x) => (x.id === l.id ? { ...x, label: e.target.value } : x)) })}
              />
              <input
                className="input-base flex-1"
                value={l.url}
                placeholder="https://…"
                aria-label="Link URL"
                onChange={(e) => update({ links: personal.links.map((x) => (x.id === l.id ? { ...x, url: e.target.value } : x)) })}
              />
              <IconButton label="Remove link" onClick={() => update({ links: personal.links.filter((x) => x.id !== l.id) })} className="hover:text-red-600">
                <Trash2 className="h-3.5 w-3.5" />
              </IconButton>
            </div>
          ))}
        </div>
        <Button size="xs" variant="ghost" className="mt-1" icon={<Plus className="h-3 w-3" />} onClick={() => update({ links: [...personal.links, { id: uid('lnk'), label: '', url: '' }] })}>
          Add link
        </Button>
      </div>
    </div>
  );
}
