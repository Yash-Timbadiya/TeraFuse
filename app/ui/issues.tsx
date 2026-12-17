"use client";

import { CircleAlert } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import type { AccountIssue } from "@/lib/types";
import { useHub } from "../client/hub-context";
import { linkTo } from "../client/place";

/** One notice per account that could not be read, with a way to reconnect an expired one. */
export function Issues({ issues }: { issues: AccountIssue[] }) {
  const { accounts } = useHub();
  return issues.map((issue) => (
    <Alert key={issue.accountId} variant="destructive">
      <CircleAlert />
      <AlertTitle>{accounts.find((account) => account.id === issue.accountId)?.label ?? "An account"} was left out</AlertTitle>
      <AlertDescription>
        <p>
          {issue.message}{" "}
          {issue.expired && (
            <a className="font-medium underline underline-offset-4" {...linkTo({ connect: true })}>
              Reconnect
            </a>
          )}
        </p>
      </AlertDescription>
    </Alert>
  ));
}
