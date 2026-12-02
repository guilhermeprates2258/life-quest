/* Every screen of the daily loop shares the bottom tab bar. Onboarding (/jornada) and plan building (/plano) stay
   outside, as focused flows without navigation. */
import { requireUser } from "@/auth/session";
import { TabBar } from "@/components/TabBar";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  await requireUser();
  return (
    <>
      {children}
      <TabBar />
    </>
  );
}
