import { Calculator as CalculatorIcon, ClockCounterClockwise } from '@phosphor-icons/react';
import { useMemo, useState } from 'react';

import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { PageHeader } from '@/components/ui/PageHeader';
import { SegmentedControl, type SegmentOption } from '@/components/ui/SegmentedControl';
import { cn } from '@/lib/utils/cn';
import { evaluateExpression, formatResult, type AngleMode } from './expression';

type Mode = 'ilmiah' | 'bmi';

const MODE_OPTIONS: SegmentOption<Mode>[] = [
  { value: 'ilmiah', label: 'Ilmiah' },
  { value: 'bmi', label: 'BMI' },
];

interface Key {
  label: string;
  insert?: string;
  ariaLabel?: string;
  tone?: 'accent' | 'function' | 'operator' | 'clear';
}

const FUNCTION_KEYS: Key[] = [
  { label: 'sin', insert: 'sin(', ariaLabel: 'sin (sinus)' },
  { label: 'cos', insert: 'cos(', ariaLabel: 'cos (cosinus)' },
  { label: 'tan', insert: 'tan(', ariaLabel: 'tan (tangen)' },
  { label: 'asin', insert: 'asin(', ariaLabel: 'asin (sinus invers)' },
  { label: 'acos', insert: 'acos(', ariaLabel: 'acos (cosinus invers)' },
  { label: 'atan', insert: 'atan(', ariaLabel: 'atan (tangen invers)' },
  { label: '√', insert: 'sqrt(', ariaLabel: '√ akar' },
  { label: '∛', insert: 'cbrt(', ariaLabel: '∛ akar pangkat tiga' },
  { label: 'log', insert: 'log(', ariaLabel: 'log (logaritma basis sepuluh)' },
  { label: 'ln', insert: 'ln(', ariaLabel: 'ln (logaritma natural)' },
  { label: 'abs', insert: 'abs(', ariaLabel: 'abs (nilai mutlak)' },
  { label: 'exp', insert: 'exp(', ariaLabel: 'exp (eksponen)' },
  { label: 'π', insert: 'π', ariaLabel: 'π pi' },
  { label: 'e', insert: 'e', ariaLabel: 'e (bilangan e)' },
  { label: 'x!', insert: '!', ariaLabel: 'x! faktorial' },
  { label: '%', insert: '%', ariaLabel: '% persen' },
];

const PAD_KEYS: Key[] = [
  { label: '(', insert: '(', ariaLabel: '( kurung buka', tone: 'function' },
  { label: ')', insert: ')', ariaLabel: ') kurung tutup', tone: 'function' },
  { label: '^', insert: '^', ariaLabel: '^ pangkat', tone: 'operator' },
  { label: '⌫', ariaLabel: '⌫ hapus satu', tone: 'clear' },
  { label: '7', insert: '7' },
  { label: '8', insert: '8' },
  { label: '9', insert: '9' },
  { label: '÷', insert: '/', ariaLabel: '÷ bagi', tone: 'operator' },
  { label: '4', insert: '4' },
  { label: '5', insert: '5' },
  { label: '6', insert: '6' },
  { label: '×', insert: '*', ariaLabel: '× kali', tone: 'operator' },
  { label: '1', insert: '1' },
  { label: '2', insert: '2' },
  { label: '3', insert: '3' },
  { label: '−', insert: '-', ariaLabel: '− kurang', tone: 'operator' },
  { label: '0', insert: '0' },
  { label: '.', insert: '.', ariaLabel: '. titik desimal' },
  { label: 'C', ariaLabel: 'C bersihkan', tone: 'clear' },
  { label: '+', insert: '+', ariaLabel: '+ tambah', tone: 'operator' },
];

function scientificButtonClass(tone: Key['tone']) {
  return cn(
    'rounded-control border font-semibold transition-all duration-100 active:scale-[0.96]',
    tone === 'function'
      ? 'min-h-10 border-line/80 bg-surface-subtle text-[13px] text-ink-muted hover:border-line-strong hover:text-ink'
      : tone === 'operator'
        ? 'min-h-12 border-accent/20 bg-accent-soft/75 text-base text-accent hover:bg-accent-soft'
        : tone === 'clear'
          ? 'min-h-12 border-danger/25 bg-danger-soft/70 text-sm text-danger hover:bg-danger-soft'
          : tone === 'accent'
            ? 'min-h-12 border-accent bg-accent text-sm text-paper shadow-sm hover:bg-accent-hover'
            : 'min-h-12 border-line bg-surface text-base text-ink shadow-xs hover:bg-surface-subtle',
  );
}

function ScientificCalculator() {
  const [expression, setExpression] = useState('');
  const [angleMode, setAngleMode] = useState<AngleMode>('deg');
  const [history, setHistory] = useState<string[]>([]);

  const preview = useMemo(() => {
    if (!expression.trim()) return null;
    try {
      return formatResult(evaluateExpression(expression, angleMode));
    } catch {
      return null;
    }
  }, [expression, angleMode]);

  const insert = (text: string) => setExpression((current) => current + text);
  const backspace = () => setExpression((current) => current.slice(0, -1));

  const evaluate = () => {
    if (!expression.trim()) return;
    try {
      const result = formatResult(evaluateExpression(expression, angleMode));
      setHistory((current) => [`${expression} = ${result}`, ...current].slice(0, 5));
      setExpression(result);
    } catch {
      setHistory((current) => [`${expression} (tidak valid)`, ...current].slice(0, 5));
    }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-card border border-line bg-paper p-4">
        <div className="flex items-center justify-between gap-3">
          <span className="text-[12px] font-semibold uppercase tracking-[0.06em] text-ink-muted">
            Sudut
          </span>
          <div className="flex overflow-hidden rounded-control border border-line bg-surface-subtle p-0.5">
            {(['deg', 'rad'] as AngleMode[]).map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={angleMode === option}
                onClick={() => setAngleMode(option)}
                className={cn(
                  'min-h-8 rounded-[9px] px-3 text-[12px] font-semibold transition-colors',
                  angleMode === option ? 'bg-accent text-paper shadow-xs' : 'text-ink-muted hover:text-ink',
                )}
              >
                {option === 'deg' ? 'Derajat' : 'Radian'}
              </button>
            ))}
          </div>
        </div>

        <input
          aria-label="Rumus"
          inputMode="text"
          value={expression}
          onChange={(event) => setExpression(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') evaluate();
          }}
          placeholder="contoh: 2 + 3 × sin(30)"
          className="mt-3 w-full bg-transparent text-right text-2xl font-bold tracking-tight tabular-nums outline-none placeholder:text-ink-muted/50"
        />
        <p className="mt-1 min-h-7 text-right text-lg font-semibold text-accent tabular-nums">
          {preview === null ? '' : `= ${preview}`}
        </p>
      </div>

      <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-8">
        {FUNCTION_KEYS.map((key) => (
          <button
            key={key.label}
            type="button"
            aria-label={key.ariaLabel}
            onClick={() => key.insert && insert(key.insert)}
            className={scientificButtonClass('function')}
          >
            {key.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-4 gap-2">
        {PAD_KEYS.map((key) => (
          <button
            key={key.label}
            type="button"
            aria-label={key.ariaLabel ?? key.label}
            onClick={() => {
              if (key.label === '⌫') backspace();
              else if (key.label === 'C') setExpression('');
              else if (key.insert) insert(key.insert);
            }}
            className={scientificButtonClass(key.tone)}
          >
            {key.label}
          </button>
        ))}
        <button
          type="button"
          aria-label="hitung"
          onClick={evaluate}
          className={cn(scientificButtonClass('accent'), 'col-span-4')}
        >
          Hitung
        </button>
      </div>

      {history.length > 0 ? (
        <div className="rounded-card border border-line bg-surface-subtle/60 p-4">
          <div className="mb-2 flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-[0.06em] text-ink-muted">
              <ClockCounterClockwise size={14} aria-hidden="true" />
              Riwayat
            </span>
            <button
              type="button"
              onClick={() => setHistory([])}
              className="text-[12px] font-semibold text-accent hover:underline"
            >
              Bersihkan
            </button>
          </div>
          <ul className="space-y-1">
            {history.map((item, index) => {
              const parts = item.split(' = ');
              const resultPart = parts.length === 2 ? parts[1] : null;
              return (
                <li key={`${item}-${index}`} className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    disabled={!resultPart}
                    onClick={() => resultPart && setExpression(resultPart)}
                    className="w-full truncate rounded-lg px-2 py-1 text-left text-sm tabular-nums text-ink-muted transition-colors hover:bg-surface hover:text-ink disabled:cursor-default disabled:hover:bg-transparent"
                  >
                    {item}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

function bmiCategory(bmi: number): { label: string; tone: string } {
  if (bmi < 18.5) return { label: 'Kurang berat', tone: 'text-sky-600 dark:text-sky-400' };
  if (bmi < 23) return { label: 'Normal', tone: 'text-emerald-600 dark:text-emerald-400' };
  if (bmi < 25) return { label: 'Berlebih', tone: 'text-amber-600 dark:text-amber-400' };
  if (bmi < 30) return { label: 'Obesitas I', tone: 'text-orange-600 dark:text-orange-400' };
  return { label: 'Obesitas II', tone: 'text-danger' };
}

function BmiCalculator() {
  const [height, setHeight] = useState('');
  const [weight, setWeight] = useState('');

  const result = useMemo(() => {
    const h = Number(height) / 100;
    const w = Number(weight);
    if (!(h > 0) || !(w > 0) || !Number.isFinite(h) || !Number.isFinite(w)) return null;

    const bmi = w / (h * h);
    const healthyMin = 18.5 * h * h;
    const healthyMax = 22.9 * h * h;
    return { bmi, healthyMin, healthyMax };
  }, [height, weight]);

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          label="Tinggi (cm)"
          inputMode="decimal"
          value={height}
          onChange={(event) => setHeight(event.target.value)}
        />
        <Input
          label="Berat (kg)"
          inputMode="decimal"
          value={weight}
          onChange={(event) => setWeight(event.target.value)}
        />
      </div>

      <div className="rounded-card border border-line bg-paper p-5">
        <p className="text-[12px] font-semibold uppercase tracking-[0.06em] text-ink-muted">
          Indeks massa tubuh
        </p>
        <p className="mt-1.5 text-4xl font-bold tracking-tight tabular-nums">
          {result === null ? '--' : result.bmi.toFixed(1)}
        </p>
        {result ? (
          <>
            <p className={cn('mt-1 text-sm font-bold', bmiCategory(result.bmi).tone)}>
              {bmiCategory(result.bmi).label}
            </p>
            <p className="mt-2 text-[13px] leading-relaxed text-ink-muted">
              Berat sehat untuk tinggi ini sekitar{' '}
              <strong className="font-semibold text-ink">{result.healthyMin.toFixed(1)}</strong>{' '}
              sampai{' '}
              <strong className="font-semibold text-ink">{result.healthyMax.toFixed(1)} kg</strong>.
            </p>
          </>
        ) : (
          <p className="mt-1 text-sm text-ink-muted">Isi tinggi dan berat badan.</p>
        )}
      </div>

      <p className="text-[12px] leading-relaxed text-ink-muted">
        Kategori memakai ambang Asia (normal 18,5 sampai 22,9). Hasil bersifat panduan umum, bukan
        nasihat medis.
      </p>
    </div>
  );
}

export default function CalculatorPage() {
  const [mode, setMode] = useState<Mode>('ilmiah');

  return (
    <div>
      <PageHeader
        eyebrow="Kalkulator"
        title="Kalkulator"
        description="Hitung rumus ilmiah lengkap atau cek indeks massa tubuh."
        action={
          <span className="flex size-11 items-center justify-center rounded-2xl bg-accent-soft text-accent">
            <CalculatorIcon size={24} weight="duotone" aria-hidden="true" />
          </span>
        }
      />

      <div className="mb-5 max-w-md">
        <SegmentedControl
          label="Jenis kalkulator"
          value={mode}
          options={MODE_OPTIONS}
          onChange={setMode}
        />
      </div>

      <Card className="max-w-2xl p-4 md:p-6">
        {mode === 'ilmiah' ? <ScientificCalculator /> : <BmiCalculator />}
      </Card>

      <p className="mt-4 text-[12px] text-ink-muted">
        Gunakan tombol atau ketik langsung, lalu tekan Enter atau Hitung.
      </p>
    </div>
  );
}
