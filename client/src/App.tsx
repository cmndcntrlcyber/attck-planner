import { Toaster } from "sonner";
import PlannerTab from "./components/attack/PlannerTab";

export default function App() {
  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border px-6 py-4">
        <h1 className="text-2xl font-bold">ATT&CK Planner</h1>
        <p className="text-sm text-muted-foreground">
          MITRE ATT&CK technique planning and kill chain builder
        </p>
      </header>
      <main className="p-6">
        <PlannerTab />
      </main>
      <Toaster richColors position="bottom-right" />
    </div>
  );
}
