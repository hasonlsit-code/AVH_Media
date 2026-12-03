import { AppProvider } from "@/context/AppContext";
import { AppShell } from "@/components/AppShell";
import { UiProvider } from "@/components/ui/Dialogs";

export default function HomePage() {
  return (
    <UiProvider>
      <AppProvider>
        <AppShell />
      </AppProvider>
    </UiProvider>
  );
}
