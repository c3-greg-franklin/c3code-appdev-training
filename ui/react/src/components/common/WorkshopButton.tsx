/**
 * The single icon fixed in the bottom-right corner of every screen. It opens the **Workshop** modal, which has a
 * toggle at the top:
 *
 *  - **Follow along** — the workshop steps as a numbered timeline, each prompt with its own copy button
 *    (`config/trainingPrompts.ts`).
 *  - **Capstone** — three projects to choose from; picking one shows step-by-step instructions (five or six steps,
 *    each with a prompt and a check). Steps can be ticked off; the choice, the ticks and the last-used tab are
 *    remembered in the browser (`config/capstoneProjects.ts`).
 */
import React, { useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  Clock,
  GraduationCap,
  Info,
  Map as MapIcon,
  MessageSquareText,
  Sparkles,
  TrendingUp,
  Wrench,
} from "lucide-react";
import {
  TRAINING_PROMPTS,
  type PromptTopic,
  type TrainingPrompt,
} from "@/config/trainingPrompts";
import {
  CAPSTONE_PROJECTS,
  type CapstoneProject,
  type CapstoneStep,
} from "@/config/capstoneProjects";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Modal,
  ModalBody,
  ModalContent,
  ModalFooter,
  ModalFooterActions,
  ModalFooterTertiary,
  ModalHeader,
  ModalSubtitle,
  ModalTitle,
} from "@/components/ui/modal";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { CopyButton, PromptText } from "./promptUi";

type Tab = "follow" | "capstone";

const TAB_KEY = "assetcare.workshop.tab";
const CHOICE_KEY = "assetcare.capstone.project";
const DONE_KEY = "assetcare.capstone.done";

const TOPIC_APPEARANCE: Record<
  PromptTopic,
  "accent" | "info" | "success" | "primary" | "warning" | "secondary"
> = {
  Data: "accent",
  Screens: "info",
  Model: "success",
  Assistant: "primary",
  Security: "warning",
  Operations: "secondary",
};

const PROJECT_ICON: Record<
  CapstoneProject["id"],
  React.ComponentType<{ className?: string }>
> = {
  map: MapIcon,
  planner: Wrench,
  movers: TrendingUp,
};

function readDone(): Record<string, number[]> {
  try {
    return JSON.parse(window.localStorage.getItem(DONE_KEY) ?? "{}") as Record<
      string,
      number[]
    >;
  } catch {
    return {};
  }
}

// ─── Follow along ─────────────────────────────────────────────────────────────

function FollowStep({ item, last }: { item: TrainingPrompt; last: boolean }) {
  return (
    <li className="relative flex gap-4">
      <div className="flex flex-col items-center">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[var(--c3-style-basic-bg-accent-inverse)] text-c3-bold-label-l2 text-[var(--c3-style-basic-fg-inverse)]">
          {item.step}
        </span>
        {!last && (
          <span
            aria-hidden
            className="mt-1 w-px flex-1 bg-[var(--c3-style-basic-border-border)]"
          />
        )}
      </div>
      <div
        className={`flex min-w-0 flex-1 flex-col gap-2 ${last ? "" : "pb-5"}`}
      >
        <div className="flex items-center gap-2 pt-1">
          <span className="text-c3-bold-body-p2 font-semibold text-[var(--c3-style-basic-fg-primary)]">
            {item.title}
          </span>
          <Badge variant="soft" appearance={TOPIC_APPEARANCE[item.topic]}>
            {item.topic}
          </Badge>
          <span className="flex-1" />
          <CopyButton
            text={item.prompt}
            label={`Copy prompt ${item.step}`}
            compact
          />
        </div>
        {item.before && (
          <div className="flex items-start gap-2 rounded-sm bg-[var(--c3-style-basic-bg-accent)] px-3 py-2 text-c3-regular-label-l3 text-[var(--c3-style-basic-fg-accent)]">
            <Info className="mt-0.5 size-3.5 shrink-0" />
            <span>
              <span className="text-c3-bold-label-l3">
                Before you send it:{" "}
              </span>
              {item.before}
            </span>
          </div>
        )}
        {item.settings && item.settings.length > 0 && (
          <dl className="flex flex-col divide-y divide-[var(--c3-style-basic-border-border)] rounded-sm border border-[var(--c3-style-basic-border-border)]">
            {item.settings.map((setting) => (
              <div
                key={setting.label}
                className="flex items-center gap-3 px-3 py-1.5"
              >
                <dt className="w-24 shrink-0 text-c3-bold-label-l3 text-[var(--c3-style-basic-fg-neutral)]">
                  {setting.label}
                </dt>
                <dd
                  className={`min-w-0 flex-1 break-all text-c3-regular-label-l2 ${
                    setting.hint
                      ? "italic text-[var(--c3-style-basic-fg-neutral)]"
                      : "select-all font-mono text-[var(--c3-style-basic-fg-primary)]"
                  }`}
                >
                  {setting.value}
                </dd>
                {!setting.hint && (
                  <CopyButton
                    text={setting.value}
                    label={`Copy ${setting.label}`}
                    compact
                  />
                )}
              </div>
            ))}
          </dl>
        )}
        <PromptText text={item.prompt} />
      </div>
    </li>
  );
}

function FollowAlong({ onGoToCapstone }: { onGoToCapstone: () => void }) {
  return (
    <>
      <ol className="flex flex-col">
        {TRAINING_PROMPTS.map((item, i) => (
          <FollowStep
            key={item.step}
            item={item}
            last={i === TRAINING_PROMPTS.length - 1}
          />
        ))}
      </ol>
      <div className="flex flex-wrap items-center gap-3 rounded-sm bg-[var(--c3-style-basic-bg-secondary)] px-3 py-2 text-c3-regular-label-l3 text-[var(--c3-style-basic-fg-neutral)]">
        <span className="flex-1">
          Then connect GitHub and open a pull request, and deploy, from the C3
          Code menus.
        </span>
        <Button
          size="sm"
          variant="ghost"
          appearance="accent"
          trailingIcon={<ArrowRight className="size-4" />}
          onClick={onGoToCapstone}
        >
          Finished? Pick a capstone
        </Button>
      </div>
    </>
  );
}

// ─── Capstone ─────────────────────────────────────────────────────────────────

function ProjectCard({
  project,
  doneCount,
  onPick,
}: {
  project: CapstoneProject;
  doneCount: number;
  onPick: () => void;
}) {
  const Icon = PROJECT_ICON[project.id];
  const total = project.steps.length;
  return (
    <button
      type="button"
      onClick={onPick}
      className="group flex w-full items-start gap-4 rounded-sm border border-[var(--c3-style-basic-border-border)] bg-[var(--c3-style-basic-bg-primary)] p-4 text-left shadow-sm transition-colors hover:border-[var(--c3-style-basic-border-accent)] hover:bg-[var(--c3-style-basic-bg-secondary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--c3-style-shadow-ring-accent)]"
    >
      <span className="flex size-11 shrink-0 items-center justify-center rounded-sm bg-[var(--c3-style-basic-bg-accent)] text-[var(--c3-style-basic-fg-accent)]">
        <Icon className="size-6" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1.5">
        <span className="flex items-center gap-2">
          <span className="text-c3-bold-body-p1 font-semibold text-[var(--c3-style-basic-fg-primary)]">
            {project.title}
          </span>
          <span className="text-c3-regular-body-p2 text-[var(--c3-style-basic-fg-neutral)]">
            {project.tagline}
          </span>
        </span>
        <span className="text-c3-regular-body-p2 text-[var(--c3-style-basic-fg-secondary)]">
          {project.outcome}
        </span>
        <span className="flex flex-wrap items-center gap-1.5 pt-1">
          <Badge variant="soft" appearance="secondary" leadingIcon={<Clock />}>
            {project.duration}
          </Badge>
          <Badge variant="soft" appearance="secondary">
            {total} steps
          </Badge>
          {project.skills.map((s) => (
            <Badge key={s} variant="outline" appearance="secondary">
              {s}
            </Badge>
          ))}
          {doneCount > 0 && (
            <Badge
              variant="soft"
              appearance={doneCount === total ? "success" : "info"}
            >
              {doneCount === total
                ? "Completed"
                : `${doneCount} of ${total} done`}
            </Badge>
          )}
        </span>
      </span>
      <ArrowRight className="mt-3 size-5 shrink-0 text-[var(--c3-style-basic-fg-neutral)] transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--c3-style-basic-fg-accent)]" />
    </button>
  );
}

function CapstoneStepRow({
  index,
  step,
  last,
  done,
  onToggle,
}: {
  index: number;
  step: CapstoneStep;
  last: boolean;
  done: boolean;
  onToggle: () => void;
}) {
  return (
    <li className="relative flex gap-4">
      <div className="flex flex-col items-center">
        <button
          type="button"
          onClick={onToggle}
          aria-pressed={done}
          aria-label={
            done
              ? `Mark step ${index + 1} as not done`
              : `Mark step ${index + 1} as done`
          }
          className={
            done
              ? "flex size-8 shrink-0 items-center justify-center rounded-full bg-[var(--c3-style-basic-bg-success-inverse)] text-[var(--c3-style-basic-fg-inverse)]"
              : "flex size-8 shrink-0 items-center justify-center rounded-full bg-[var(--c3-style-basic-bg-accent-inverse)] text-c3-bold-label-l2 text-[var(--c3-style-basic-fg-inverse)]"
          }
        >
          {done ? <Check className="size-4" /> : index + 1}
        </button>
        {!last && (
          <span
            aria-hidden
            className="mt-1 w-px flex-1 bg-[var(--c3-style-basic-border-border)]"
          />
        )}
      </div>
      <div
        className={`flex min-w-0 flex-1 flex-col gap-2 ${last ? "" : "pb-6"} ${done ? "opacity-70" : ""}`}
      >
        <div className="flex items-center gap-2 pt-1">
          <span className="text-c3-bold-body-p2 font-semibold text-[var(--c3-style-basic-fg-primary)]">
            Step {index + 1}: {step.title}
          </span>
          <span className="flex-1" />
          <CopyButton
            text={step.prompt}
            label={`Copy prompt for step ${index + 1}`}
            compact
          />
        </div>
        <p className="text-c3-regular-body-p2 text-[var(--c3-style-basic-fg-secondary)]">
          {step.what}
        </p>
        <PromptText text={step.prompt} />
        <div className="flex items-start gap-2 text-c3-regular-label-l3 text-[var(--c3-style-basic-fg-neutral)]">
          <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-[var(--c3-style-basic-fg-success)]" />
          <span>
            <span className="text-c3-bold-label-l3">Check: </span>
            {step.check}
          </span>
        </div>
      </div>
    </li>
  );
}

function Capstone({
  project,
  done,
  onChoose,
  onToggleDone,
}: {
  project: CapstoneProject | null;
  done: Record<string, number[]>;
  onChoose: (id: CapstoneProject["id"] | null) => void;
  onToggleDone: (projectId: string, index: number) => void;
}) {
  if (!project) {
    return (
      <>
        <p className="text-c3-regular-body-p2 text-[var(--c3-style-basic-fg-secondary)]">
          Each project adds one real feature to AssetCare and takes about half
          an hour. Every step has a prompt to copy into C3 Code and a way to
          check it worked. The prompts are a starting point: change them, push
          back on what C3 Code suggests, and make the feature yours.
        </p>
        <div className="flex flex-col gap-3">
          {CAPSTONE_PROJECTS.map((p) => (
            <ProjectCard
              key={p.id}
              project={p}
              doneCount={(done[p.id] ?? []).length}
              onPick={() => onChoose(p.id)}
            />
          ))}
        </div>
      </>
    );
  }
  const doneHere = done[project.id] ?? [];
  return (
    <>
      <div className="rounded-sm bg-[var(--c3-style-basic-bg-secondary)] px-3 py-2 text-c3-regular-body-p2 text-[var(--c3-style-basic-fg-secondary)]">
        <span className="text-c3-bold-label-l2 text-[var(--c3-style-basic-fg-primary)]">
          You will build:{" "}
        </span>
        {project.outcome} Click a step number to tick it off as you go.
      </div>
      <ol className="flex flex-col pt-1">
        {project.steps.map((step, i) => (
          <CapstoneStepRow
            key={step.title}
            index={i}
            step={step}
            last={i === project.steps.length - 1}
            done={doneHere.includes(i)}
            onToggle={() => onToggleDone(project.id, i)}
          />
        ))}
      </ol>
      <div className="flex flex-wrap items-center gap-2 rounded-sm border border-dashed border-[var(--c3-style-basic-border-border)] p-3">
        <span className="inline-flex items-center gap-1 text-c3-bold-label-l3 text-[var(--c3-style-basic-fg-neutral)]">
          <Sparkles className="size-3.5" /> Finished early? Take it further:
        </span>
        {project.stretch.map((s) => (
          <Badge key={s} variant="outline" appearance="secondary">
            {s}
          </Badge>
        ))}
      </div>
    </>
  );
}

// ─── The modal ────────────────────────────────────────────────────────────────

export function WorkshopButton() {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<Tab>("follow");
  const [chosenId, setChosenId] = useState<CapstoneProject["id"] | null>(null);
  const [done, setDone] = useState<Record<string, number[]>>({});

  // Restore the last tab, the chosen project and the ticks when the modal opens.
  useEffect(() => {
    if (!open) return;
    setDone(readDone());
    const savedTab = window.localStorage.getItem(TAB_KEY);
    if (savedTab === "follow" || savedTab === "capstone") setTab(savedTab);
    const remembered = window.localStorage.getItem(CHOICE_KEY) as
      CapstoneProject["id"] | null;
    if (remembered && CAPSTONE_PROJECTS.some((p) => p.id === remembered))
      setChosenId(remembered);
  }, [open]);

  const switchTab = (next: Tab) => {
    setTab(next);
    window.localStorage.setItem(TAB_KEY, next);
  };

  const choose = (id: CapstoneProject["id"] | null) => {
    setChosenId(id);
    if (id) window.localStorage.setItem(CHOICE_KEY, id);
    else window.localStorage.removeItem(CHOICE_KEY);
  };

  const toggleDone = (projectId: string, index: number) => {
    const current = new Set(done[projectId] ?? []);
    if (current.has(index)) current.delete(index);
    else current.add(index);
    const next = {
      ...done,
      [projectId]: Array.from(current).sort((a, b) => a - b),
    };
    setDone(next);
    window.localStorage.setItem(DONE_KEY, JSON.stringify(next));
  };

  const project =
    tab === "capstone"
      ? (CAPSTONE_PROJECTS.find((p) => p.id === chosenId) ?? null)
      : null;
  const doneHere = project ? (done[project.id] ?? []) : [];

  const HeaderIcon = project
    ? PROJECT_ICON[project.id]
    : tab === "capstone"
      ? GraduationCap
      : MessageSquareText;
  const title = project
    ? project.title
    : tab === "capstone"
      ? "Capstone project"
      : "Follow along";
  const subtitle = project
    ? `${project.duration} · ${project.steps.length} steps · ${doneHere.length} done`
    : tab === "capstone"
      ? "Pick one project and build it end to end. Each comes with step-by-step instructions."
      : `${TRAINING_PROMPTS.length} steps. Copy each prompt into C3 Code in order; every step builds on the one before.`;

  return (
    <Modal open={open} onOpenChange={setOpen}>
      <div className="fixed bottom-4 right-4 z-40">
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="solid"
              appearance="accent"
              size="icon-md"
              aria-label="Workshop"
              onClick={() => setOpen(true)}
            >
              <BookOpen className="size-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="top">
            Workshop: prompts and capstone
          </TooltipContent>
        </Tooltip>
      </div>
      <ModalContent width={760}>
        <ModalHeader>
          <div className="flex flex-col gap-3">
            <Tabs
              value={tab}
              onValueChange={(v) => switchTab(v as Tab)}
              variant="boxed"
              size="md"
            >
              <TabsList aria-label="Workshop section">
                <TabsTrigger value="follow">
                  <span className="inline-flex items-center gap-1.5">
                    <MessageSquareText className="size-4" /> Follow along
                  </span>
                </TabsTrigger>
                <TabsTrigger value="capstone">
                  <span className="inline-flex items-center gap-1.5">
                    <GraduationCap className="size-4" /> Capstone
                  </span>
                </TabsTrigger>
              </TabsList>
            </Tabs>
            <div className="flex items-center gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[var(--c3-style-basic-bg-accent)] text-[var(--c3-style-basic-fg-accent)]">
                <HeaderIcon className="size-5" />
              </span>
              <div className="flex flex-col">
                <ModalTitle>{title}</ModalTitle>
                <ModalSubtitle>{subtitle}</ModalSubtitle>
              </div>
            </div>
          </div>
        </ModalHeader>
        <ModalBody>
          <div className="flex max-h-[60vh] flex-col gap-4 overflow-y-auto pr-2">
            {tab === "follow" ? (
              <FollowAlong onGoToCapstone={() => switchTab("capstone")} />
            ) : (
              <Capstone
                project={project}
                done={done}
                onChoose={choose}
                onToggleDone={toggleDone}
              />
            )}
          </div>
        </ModalBody>
        <ModalFooter>
          {project && (
            <ModalFooterTertiary>
              <Button
                variant="ghost"
                appearance="secondary"
                leadingIcon={<ArrowLeft className="size-4" />}
                onClick={() => choose(null)}
              >
                Choose another project
              </Button>
            </ModalFooterTertiary>
          )}
          <ModalFooterActions>
            <Button
              variant="outline"
              appearance="secondary"
              onClick={() => setOpen(false)}
            >
              Close
            </Button>
          </ModalFooterActions>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}
