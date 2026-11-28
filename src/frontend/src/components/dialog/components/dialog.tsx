import { cn } from "cn";
import type { ComponentProps } from "react";

import {
  Dialog,
  DialogClose,
  DialogContent as ShadcnDialogContent,
  DialogDescription as ShadcnDialogDescription,
  DialogFooter as ShadcnDialogFooter,
  DialogHeader as ShadcnDialogHeader,
  DialogOverlay,
  DialogPortal,
  DialogTitle as ShadcnDialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

type DialogContentProps = ComponentProps<typeof ShadcnDialogContent> & {
  /**
   * `surface`: one lifted card inside a thin grey rim, for free-form content.
   * `shell`: the Notra dualtone card. Header and footer sit on the grey shell,
   * `DialogBody` is the lifted card between them.
   */
  variant?: "surface" | "shell";
};

const SURFACE_CLASS =
  "karte rounded-2xl border border-table-card-border bg-table-card text-foreground shadow-[0_0_0_5px_var(--shell),0_0_0_6px_var(--shell-border),0_24px_48px_-16px_rgb(0_0_0/0.35)] ring-0";

const SHELL_CLASS =
  "karte flex max-h-[90vh] flex-col gap-0 overflow-hidden rounded-2xl border border-shell-border bg-shell p-0.5 text-foreground shadow-[0_24px_48px_-16px_rgb(0_0_0/0.35)] ring-0";

function DialogContent({ variant = "surface", className, ...props }: DialogContentProps) {
  return (
    <ShadcnDialogContent
      className={cn(variant === "shell" ? SHELL_CLASS : SURFACE_CLASS, className)}
      data-dialog-variant={variant}
      {...props}
    />
  );
}

function DialogHeader({ className, ...props }: ComponentProps<typeof ShadcnDialogHeader>) {
  return (
    <ShadcnDialogHeader
      className={cn(
        "gap-1 in-data-[dialog-variant=shell]:shrink-0 in-data-[dialog-variant=shell]:px-3.5 in-data-[dialog-variant=shell]:pt-3 in-data-[dialog-variant=shell]:pr-12 in-data-[dialog-variant=shell]:pb-2.5",
        className,
      )}
      {...props}
    />
  );
}

/** The lifted card of a `shell` dialog. Scrolls when the content is taller than the dialog. */
function DialogBody({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "min-h-0 flex-1 overflow-y-auto rounded-[14px] border border-table-card-border bg-table-card p-4 shadow-table-card",
        className,
      )}
      data-slot="dialog-body"
      {...props}
    />
  );
}

function DialogFooter({ className, ...props }: ComponentProps<typeof ShadcnDialogFooter>) {
  return (
    <ShadcnDialogFooter
      className={cn(
        "in-data-[dialog-variant=shell]:mx-0 in-data-[dialog-variant=shell]:mb-0 in-data-[dialog-variant=shell]:shrink-0 in-data-[dialog-variant=shell]:rounded-none in-data-[dialog-variant=shell]:border-t-0 in-data-[dialog-variant=shell]:bg-transparent in-data-[dialog-variant=shell]:px-3 in-data-[dialog-variant=shell]:py-2.5",
        className,
      )}
      {...props}
    />
  );
}

function DialogTitle({ className, ...props }: ComponentProps<typeof ShadcnDialogTitle>) {
  return (
    <ShadcnDialogTitle
      className={cn("text-lg leading-tight font-medium tracking-tight", className)}
      {...props}
    />
  );
}

function DialogDescription({ className, ...props }: ComponentProps<typeof ShadcnDialogDescription>) {
  return <ShadcnDialogDescription className={cn("text-pretty", className)} {...props} />;
}

export type { DialogContentProps };
export {
  Dialog,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
};
