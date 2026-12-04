import { Check, Circle } from "lucide-react";

import { cn } from "../lib/utils";
import type { PasswordRuleResult } from "../lib/password-policy";

/**
 * Two surfaces render this list: the dark glass signup panel and the standard
 * themed reset-password card. The tone picks the palette so both stay native to
 * the screen they sit on instead of one of them hand-rolling its own copy.
 */
export type PasswordRequirementsTone = "dark" | "default";

const TONE = {
  dark: {
    satisfiedIcon: "bg-cd-green/15 text-cd-green-light",
    pendingIcon: "bg-white/5 text-white/32",
    satisfiedText: "text-white/76",
    pendingText: "text-white/48",
  },
  default: {
    satisfiedIcon: "bg-primary/10 text-primary",
    pendingIcon: "bg-muted text-muted-foreground",
    satisfiedText: "text-foreground",
    pendingText: "text-muted-foreground",
  },
} as const satisfies Record<PasswordRequirementsTone, Record<string, string>>;

interface PasswordRequirementsProps {
  results: PasswordRuleResult[];
  tone?: PasswordRequirementsTone;
  className?: string;
}

export function PasswordRequirements({
  results,
  tone = "default",
  className,
}: PasswordRequirementsProps) {
  const palette = TONE[tone];

  return (
    <ul className={cn("space-y-1.5", className)}>
      {results.map(({ rule, satisfied }) => (
        <li key={rule.id} className="flex items-center gap-2.5">
          <span
            aria-hidden="true"
            className={cn(
              "flex h-5 w-5 shrink-0 items-center justify-center rounded-full transition-colors",
              satisfied ? palette.satisfiedIcon : palette.pendingIcon
            )}
          >
            {satisfied ? (
              <Check className="h-3 w-3" strokeWidth={3} />
            ) : (
              <Circle className="h-2 w-2 fill-current" strokeWidth={0} />
            )}
          </span>
          <span
            className={cn(
              "text-sm leading-5 transition-colors",
              satisfied ? palette.satisfiedText : palette.pendingText
            )}
          >
            {rule.label}
            <span className="sr-only">{satisfied ? " (met)" : " (not met yet)"}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}
