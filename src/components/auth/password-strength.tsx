"use client";

import { Check, Circle } from "lucide-react";
import { evaluatePasswordStrength } from "@/lib/auth/password-policy";
import { cn } from "@/lib/utils";

export interface PasswordStrengthLabels {
  strengthLabel: string;
  weak: string;
  fair: string;
  good: string;
  strong: string;
  ruleMinLength: string;
  ruleUpperLower: string;
  ruleNumber: string;
  ruleSymbol: string;
  ruleNotCommon: string;
}

export function PasswordStrengthMeter({
  password,
  labels,
}: {
  password: string;
  labels: PasswordStrengthLabels;
}) {
  const { score, checks } = evaluatePasswordStrength(password);

  const levelText =
    score <= 1
      ? labels.weak
      : score === 2
        ? labels.fair
        : score === 3
          ? labels.good
          : labels.strong;

  const barColors = ["bg-danger", "bg-warning", "bg-accent", "bg-success"];

  const rules = [
    { ok: checks.minLength, text: labels.ruleMinLength },
    { ok: checks.hasLower && checks.hasUpper, text: labels.ruleUpperLower },
    { ok: checks.hasNumber, text: labels.ruleNumber },
    { ok: checks.hasSymbol, text: labels.ruleSymbol },
    { ok: checks.notCommon, text: labels.ruleNotCommon },
  ];

  return (
    <div className="space-y-2 rounded-xl border border-border bg-surface-muted/50 p-3">
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-foreground-secondary">{labels.strengthLabel}</span>
        {password.length > 0 ? (
          <span
            className={cn(
              "font-semibold",
              score <= 1 && "text-danger",
              score === 2 && "text-warning",
              score === 3 && "text-accent",
              score === 4 && "text-success",
            )}
          >
            {levelText}
          </span>
        ) : null}
      </div>

      <div className="grid grid-cols-4 gap-1.5" aria-hidden="true">
        {[0, 1, 2, 3].map((idx) => (
          <div
            key={idx}
            className={cn(
              "h-1.5 rounded-full transition-colors",
              password.length > 0 && idx < score
                ? barColors[Math.max(0, score - 1)]
                : "bg-border-strong",
            )}
          />
        ))}
      </div>

      <ul className="grid grid-cols-1 gap-1 pt-1 text-xs sm:grid-cols-2">
        {rules.map((rule) => (
          <li
            key={rule.text}
            className={cn(
              "flex items-center gap-1.5",
              rule.ok ? "text-success font-medium" : "text-foreground-muted",
            )}
          >
            {rule.ok ? (
              <Check className="size-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <Circle className="size-3 shrink-0 opacity-60" aria-hidden="true" />
            )}
            <span>{rule.text}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
