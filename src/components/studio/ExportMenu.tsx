import { useState } from 'react';
import { Braces, ChevronDown, Download, FileText, FileType2 } from 'lucide-react';
import { requestPdfExport } from '@/export/print';
import { exportResumeJson } from '@/export/json';
import type { Resume } from '@/types/resume';
import { Menu } from '@/components/ui/Menu';
import { Button } from '@/components/ui/primitives';
import { toast } from '@/components/ui/Toast';

export function ExportMenu({ resume }: { resume: Resume }) {
  const [busy, setBusy] = useState(false);

  const docx = async () => {
    setBusy(true);
    try {
      // The docx library is large; load it only when the user actually exports.
      const { exportDocx } = await import('@/export/docx');
      await exportDocx(resume);
      toast.success('DOCX downloaded', 'Uses an ATS-optimized single-column layout of your content.');
    } catch (e) {
      toast.error('DOCX export failed', (e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Menu
      width={260}
      trigger={({ toggle }) => (
        <Button variant="primary" size="sm" icon={<Download className="h-3.5 w-3.5" />} loading={busy} onClick={toggle}>
          <span className="hidden sm:inline">Export</span>
          <ChevronDown className="h-3 w-3 opacity-70" />
        </Button>
      )}
      items={[
        { heading: 'Download' },
        {
          key: 'pdf',
          label: (
            <span>
              PDF <span className="text-zinc-400">— vector, selectable text</span>
            </span>
          ),
          icon: <FileText className="h-3.5 w-3.5" />,
          hint: 'Ctrl P',
          onSelect: () => {
            requestPdfExport();
            toast.info('Choose “Save as PDF”', 'In the print dialog pick “Save as PDF” as destination. Margins are preset to none.');
          },
        },
        { key: 'docx', label: 'Word (.docx)', icon: <FileType2 className="h-3.5 w-3.5" />, onSelect: () => void docx() },
        { key: 'json', label: 'JSON backup (this resume)', icon: <Braces className="h-3.5 w-3.5" />, onSelect: () => exportResumeJson(resume) },
      ]}
    />
  );
}
