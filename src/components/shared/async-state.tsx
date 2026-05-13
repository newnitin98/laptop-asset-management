import { AlertCircle, Inbox, Loader2 } from "lucide-react";

export function LoadingState({ message = "Loading..." }: { message?: string }) {
  return (
    <div className="flex min-h-[160px] items-center justify-center gap-3 rounded-md border border-dashed text-muted-foreground">
      <Loader2 className="h-4 w-4 animate-spin" />
      <span>{message}</span>
    </div>
  );
}

export function ErrorState({
  message,
  action
}: {
  message: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex min-h-[160px] flex-col items-center justify-center gap-3 rounded-md border border-dashed border-red-200 bg-red-50/60 px-4 text-center text-red-700">
      <AlertCircle className="h-5 w-5" />
      <p className="max-w-xl text-sm">{message}</p>
      {action}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex min-h-[160px] flex-col items-center justify-center gap-3 rounded-md border border-dashed px-4 text-center">
      <Inbox className="h-5 w-5 text-muted-foreground" />
      <div className="space-y-1">
        <p className="font-medium">{title}</p>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
      {action}
    </div>
  );
}
