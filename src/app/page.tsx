import { AppProvider } from "@/context/AppContext";
import { MusicProvider } from "@/context/MusicContext";
import { AppShell } from "@/components/AppShell";
import { UiProvider } from "@/components/ui/Dialogs";

export default function HomePage() {
  return (
    <UiProvider>
      <AppProvider>
        <MusicProvider>
          <AppShell />
        </MusicProvider>
      </AppProvider>
    </UiProvider>
  );
}
