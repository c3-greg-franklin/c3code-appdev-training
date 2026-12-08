/**
 * "Promote to champion" button for one row of the Model page's version history, with a confirm dialog that compares
 * the version's hold-out metrics against the current champion before calling {@link api.promoteModel}
 * (`AssetRiskService.promote`). Promoting makes the version's route CHAMPION and retires every other route; it does
 * not rescore assets, so the dialog says so.
 */
import React, { useState } from 'react';
import { Crown } from 'lucide-react';
import { api, errorMessage } from '@/api/assetCareApi';
import type { AssetRiskModelVersion } from '@/api/types';
import { Button } from '@/components/ui/button';
import {
  Modal,
  ModalBody,
  ModalContent,
  ModalFooter,
  ModalFooterActions,
  ModalHeader,
  ModalSubtitle,
  ModalTitle,
} from '@/components/ui/modal';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ErrorMessage } from '@/components/common/ErrorMessage';
import { formatNumber, formatPercent } from '@/lib/format';

interface PromoteModelButtonProps {
  /** The version to promote. */
  version: AssetRiskModelVersion;
  /** The current CHAMPION, compared against in the dialog; null when no version is champion yet. */
  champion: AssetRiskModelVersion | null;
  /** Called with the promoted version card once the server confirms. */
  onPromoted: (promoted: AssetRiskModelVersion) => void;
}

interface MetricRow {
  label: string;
  current?: number;
  next?: number;
  /** 'ratio' for AUC (shown to 3 decimals), 'percent' for precision / recall (difference in percentage points). */
  kind: 'ratio' | 'percent';
}

function formatValue(value: number | undefined, kind: MetricRow['kind']): string {
  return kind === 'ratio' ? formatNumber(value, 3) : formatPercent(value, 1);
}

function formatChange(current: number | undefined, next: number | undefined, kind: MetricRow['kind']): string {
  if (current == null || next == null) return '—';
  const diff = next - current;
  const sign = diff > 0 ? '+' : diff < 0 ? '−' : '±';
  const size = Math.abs(diff);
  return kind === 'ratio' ? `${sign}${size.toFixed(3)}` : `${sign}${(size * 100).toFixed(1)} pts`;
}

function changeClass(current: number | undefined, next: number | undefined): string {
  if (current == null || next == null || next === current) return 'text-[var(--c3-style-basic-fg-neutral)]';
  return next > current ? 'text-[var(--c3-style-basic-fg-success)]' : 'text-[var(--c3-style-basic-fg-danger)]';
}

export function PromoteModelButton({ version, champion, onPromoted }: PromoteModelButtonProps) {
  const [open, setOpen] = useState(false);
  const [promoting, setPromoting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const rows: MetricRow[] = [
    { label: 'AUC (hold-out)', current: champion?.auc, next: version.auc, kind: 'ratio' },
    { label: 'Precision @ High', current: champion?.precisionAtHigh, next: version.precisionAtHigh, kind: 'percent' },
    { label: 'Recall @ High', current: champion?.recallAtHigh, next: version.recallAtHigh, kind: 'percent' },
  ];

  const promote = async () => {
    setPromoting(true);
    setError(null);
    try {
      const promoted = await api.promoteModel(version.id);
      setOpen(false);
      onPromoted(promoted);
    } catch (err: unknown) {
      setError(errorMessage(err));
    } finally {
      setPromoting(false);
    }
  };

  return (
    <Modal
      open={open}
      onOpenChange={(next) => {
        if (promoting) return;
        setOpen(next);
        setError(null);
      }}
    >
      <Button
        size="sm"
        variant="outline"
        appearance="accent"
        leadingIcon={<Crown className="size-4" />}
        onClick={() => setOpen(true)}
      >
        Promote to champion
      </Button>
      <ModalContent width={560}>
        <ModalHeader>
          <ModalTitle>Promote {version.id} to champion?</ModalTitle>
          <ModalSubtitle>
            {champion
              ? `${version.id} replaces ${champion.id} as the model that scores assets.`
              : `${version.id} becomes the model that scores assets.`}
          </ModalSubtitle>
        </ModalHeader>
        <ModalBody>
          <div className="flex flex-col gap-3 text-c3-regular-body-p2">
            <Table size="sm">
              <TableHeader>
                <TableRow>
                  <TableHead>Hold-out metric</TableHead>
                  <TableHead>{champion ? `${champion.id} (current)` : 'Current'}</TableHead>
                  <TableHead>{version.id}</TableHead>
                  <TableHead>Change</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row) => (
                  <TableRow key={row.label}>
                    <TableCell>{row.label}</TableCell>
                    <TableCell>{champion ? formatValue(row.current, row.kind) : '—'}</TableCell>
                    <TableCell>{formatValue(row.next, row.kind)}</TableCell>
                    <TableCell className={changeClass(row.current, row.next)}>
                      {formatChange(row.current, row.next, row.kind)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <p>
              {champion ? <>{champion.id} is retired; other candidate versions stay available. </> : null}
              Existing risk scores stay as they are until the next scoring run (daily at 06:00 UTC, or{' '}
              <strong>Score now</strong>).
            </p>
            {error && <ErrorMessage title="Promotion failed" message={error} />}
          </div>
        </ModalBody>
        <ModalFooter>
          <ModalFooterActions className="gap-2">
            <Button variant="outline" appearance="secondary" disabled={promoting} onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="solid"
              appearance="accent"
              leadingIcon={<Crown className="size-4" />}
              loading={promoting}
              onClick={promote}
            >
              Promote
            </Button>
          </ModalFooterActions>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}
