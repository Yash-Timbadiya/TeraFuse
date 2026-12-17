import { toast } from "sonner";

/** Copies text and says so; says how to copy by hand when the browser refuses. */
export async function copyText(text: string, done: string, description?: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(done, { description });
  } catch {
    toast.error("The browser did not allow copying. Select the text and copy it by hand.");
  }
}
