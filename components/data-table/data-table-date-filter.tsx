"use client";

import type { DateRange } from "react-day-picker";

import { type Column, type RowData, Subscribe } from "@tanstack/react-table";
import {
  endOfMonth,
  format,
  isSameDay,
  isValid,
  parse,
  startOfDay,
  startOfMonth,
  startOfWeek,
  subDays,
  subMonths,
  subWeeks,
  endOfWeek,
} from "date-fns";
import * as React from "react";

import type { DataTableFeatures } from "@/lib/data-table-features";

import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { useDirection } from "@/components/ui/direction";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { CalendarIcon, Check, ChevronDown, XCircle } from "lucide-react";

/*
 * A date range filter laid out after johnpolacek/date-range-picker-for-shadcn
 * (MIT): From and To fields, two months, a preset list on the right, and
 * nothing applies until Update. Closing any other way drops the change.
 */

type Range = { from: Date; to: Date };

const PRESETS: { id: string; label: string; range: (today: Date) => Range }[] = [
  { id: "today", label: "Today", range: (t) => ({ from: t, to: t }) },
  { id: "yesterday", label: "Yesterday", range: (t) => ({ from: subDays(t, 1), to: subDays(t, 1) }) },
  { id: "last7", label: "Last 7 days", range: (t) => ({ from: subDays(t, 6), to: t }) },
  { id: "last14", label: "Last 14 days", range: (t) => ({ from: subDays(t, 13), to: t }) },
  { id: "last30", label: "Last 30 days", range: (t) => ({ from: subDays(t, 29), to: t }) },
  { id: "thisWeek", label: "This week", range: (t) => ({ from: startOfWeek(t), to: t }) },
  {
    id: "lastWeek",
    label: "Last week",
    range: (t) => ({ from: startOfWeek(subWeeks(t, 1)), to: endOfWeek(subWeeks(t, 1)) }),
  },
  { id: "thisMonth", label: "This month", range: (t) => ({ from: startOfMonth(t), to: t }) },
  {
    id: "lastMonth",
    label: "Last month",
    range: (t) => ({ from: startOfMonth(subMonths(t, 1)), to: endOfMonth(subMonths(t, 1)) }),
  },
];

const WIDE = "(min-width: 960px)";

function subscribeWide(onChange: () => void) {
  const query = window.matchMedia(WIDE);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

/** Two months and the preset column need about 700px; narrower windows get one month and a preset menu. */
function useWide() {
  return React.useSyncExternalStore(
    subscribeWide,
    () => window.matchMedia(WIDE).matches,
    () => true,
  );
}

interface DataTableDateFilterProps<TData extends RowData> {
  column: Column<DataTableFeatures, TData>;
  title?: string;
}

export function DataTableDateFilter<TData extends RowData>({
  column,
  ...props
}: DataTableDateFilterProps<TData>) {
  return (
    <Subscribe
      source={column.table.atoms.columnFilters}
      selector={() => column.getFilterValue()}
    >
      {(filterValue) => (
        <DateRangeFilter column={column} value={toRange(filterValue)} {...props} />
      )}
    </Subscribe>
  );
}

function DateRangeFilter<TData extends RowData>({
  column,
  title = column.columnDef.meta?.label ?? column.id,
  value,
}: DataTableDateFilterProps<TData> & { value: Range | undefined }) {
  const dir = useDirection();
  const wide = useWide();
  const [open, setOpen] = React.useState(false);
  const [draft, setDraft] = React.useState<DateRange | undefined>(value);
  const [month, setMonth] = React.useState<Date>(() => new Date());
  const today = startOfDay(new Date());

  function showRange(range: DateRange | undefined) {
    const end = range?.to ?? range?.from ?? today;
    // With two months the end sits in the right-hand one.
    setMonth(startOfMonth(wide ? subMonths(end, 1) : end));
  }

  function onOpenChange(next: boolean) {
    if (next) {
      setDraft(value);
      showRange(value);
    }
    setOpen(next);
  }

  function apply() {
    const from = draft?.from ?? draft?.to;
    const to = draft?.to ?? draft?.from;
    if (!from || !to) column.setFilterValue(undefined);
    else if (isSameDay(from, to)) column.setFilterValue(from.getTime());
    else column.setFilterValue([from.getTime(), to.getTime()]);
    setOpen(false);
  }

  function clear(event?: React.MouseEvent) {
    event?.stopPropagation();
    column.setFilterValue(undefined);
    setOpen(false);
  }

  function choosePreset(id: string) {
    const preset = PRESETS.find((item) => item.id === id);
    if (!preset) return;
    const range = preset.range(today);
    setDraft(range);
    showRange(range);
  }

  function setEnd(which: "from" | "to", day: Date | undefined) {
    if (!day) return;
    let from = which === "from" ? day : (draft?.from ?? day);
    let to = which === "to" ? day : (draft?.to ?? day);
    if (from > to) [from, to] = which === "from" ? [from, from] : [to, to];
    setDraft({ from, to });
    showRange({ from, to });
  }

  const activePreset = PRESETS.find((preset) => {
    const range = preset.range(today);
    return draft?.from && draft.to && isSameDay(draft.from, range.from) && isSameDay(draft.to, range.to);
  })?.id;

  const changed = !sameRange(draft, value);

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger asChild>
        <Button variant="outline" className="max-w-full shrink">
          {value ? (
            <span
              role="button"
              tabIndex={-1}
              aria-label={`Clear ${title} filter`}
              className="rounded-sm opacity-70 transition-opacity hover:opacity-100"
              onClick={clear}
            >
              <XCircle />
            </span>
          ) : (
            <CalendarIcon />
          )}
          <span className="flex min-w-0 items-center gap-2">
            <bdi className="truncate">{title}</bdi>
            {value && (
              <>
                <Separator orientation="vertical" className="mx-0.5 data-vertical:h-4 data-vertical:self-center" />
                <bdi className="truncate tabular-nums">{describe(value)}</bdi>
              </>
            )}
          </span>
          <ChevronDown
            aria-hidden
            className={cn("text-muted-foreground transition-transform duration-150", open && "rotate-180")}
          />
        </Button>
      </PopoverTrigger>

      <PopoverContent aria-label={`${title} filter`} dir={dir} align="start" className="w-auto max-w-[calc(100vw-1rem)] p-0">
        <div className="flex">
          <div className="flex min-w-0 flex-col">
            <div className="flex items-end gap-2 px-3 pt-3">
              <DateField label="From" value={draft?.from} max={draft?.to ?? today} onChange={(day) => setEnd("from", day)} />
              <span aria-hidden className="pb-2 text-muted-foreground">
                –
              </span>
              <DateField label="To" value={draft?.to} min={draft?.from} max={today} onChange={(day) => setEnd("to", day)} />
            </div>

            {!wide && (
              <div className="px-3 pt-3">
                <Select value={activePreset ?? ""} onValueChange={choosePreset}>
                  <SelectTrigger className="w-full" aria-label="Preset range">
                    <SelectValue placeholder="Pick a preset…" />
                  </SelectTrigger>
                  <SelectContent>
                    {PRESETS.map((preset) => (
                      <SelectItem key={preset.id} value={preset.id}>
                        {preset.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <Calendar
              mode="range"
              numberOfMonths={wide ? 2 : 1}
              month={month}
              onMonthChange={setMonth}
              selected={draft}
              onSelect={setDraft}
              disabled={{ after: today }}
              endMonth={today}
            />
          </div>

          {wide && (
            <div className="flex w-40 flex-col gap-0.5 border-s p-2" role="group" aria-label="Preset ranges">
              {PRESETS.map((preset) => {
                const active = preset.id === activePreset;
                return (
                  <Button
                    key={preset.id}
                    variant="ghost"
                    size="sm"
                    aria-pressed={active}
                    className={cn("justify-start font-normal", active && "bg-accent font-medium text-accent-foreground")}
                    onClick={() => choosePreset(preset.id)}
                  >
                    <Check aria-hidden className={cn("size-3.5", !active && "invisible")} />
                    {preset.label}
                  </Button>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 border-t p-3">
          {value && (
            <Button variant="ghost" size="sm" onClick={() => clear()}>
              Clear
            </Button>
          )}
          <div className="ms-auto flex gap-2">
            <Button variant="ghost" size="sm" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button size="sm" disabled={!changed} onClick={apply}>
              Update
            </Button>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}

function DateField({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  value: Date | undefined;
  min?: Date;
  max?: Date;
  onChange: (day: Date | undefined) => void;
}) {
  const id = React.useId();
  return (
    <div className="grid min-w-0 flex-1 gap-1.5">
      <Label htmlFor={id} className="text-xs text-muted-foreground">
        {label}
      </Label>
      <Input
        id={id}
        type="date"
        className="h-8 w-full min-w-0 tabular-nums dark:scheme-dark"
        value={value ? format(value, "yyyy-MM-dd") : ""}
        min={min ? format(min, "yyyy-MM-dd") : undefined}
        max={max ? format(max, "yyyy-MM-dd") : undefined}
        onChange={(event) => {
          const day = parse(event.target.value, "yyyy-MM-dd", new Date());
          if (isValid(day)) onChange(day);
        }}
      />
    </div>
  );
}

/** The filter holds one day, or the first and last day of a range, in milliseconds. */
function toRange(value: unknown): Range | undefined {
  const days = (Array.isArray(value) ? value : [value])
    .map(Number)
    .filter((day) => Number.isFinite(day) && day > 0)
    .map((day) => new Date(day));
  if (days.length === 0) return undefined;
  return { from: days[0], to: days[1] ?? days[0] };
}

function sameRange(a: DateRange | undefined, b: Range | undefined) {
  const aFrom = a?.from ?? a?.to;
  const aTo = a?.to ?? a?.from;
  if (!aFrom || !aTo) return !b;
  return Boolean(b) && isSameDay(aFrom, b!.from) && isSameDay(aTo, b!.to);
}

function describe(range: Range) {
  const short = { month: "short" } as const;
  if (isSameDay(range.from, range.to)) return formatDate(range.from, short);
  const sameYear = range.from.getFullYear() === range.to.getFullYear();
  return `${formatDate(range.from, sameYear ? { ...short, year: undefined } : short)} – ${formatDate(range.to, short)}`;
}
